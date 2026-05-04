import { Hono } from "hono";
import { LocalFacilitator } from "@local-x402/facilitator";
import { parseEip155ChainId, type CAIP2NetworkId, type PaymentPayload, type PaymentRequirement } from "@local-x402/shared";

export interface FacilitatorApi {
  verify(requirement: PaymentRequirement, payment: PaymentPayload): Promise<unknown>;
  settle(requirement: PaymentRequirement, payment: PaymentPayload): Promise<unknown>;
}

export interface CreateFacilitatorAppOptions {
  facilitator?: FacilitatorApi;
  supportedNetworks?: CAIP2NetworkId[];
  /** Local API request-body cap. This is a demo guard, not a production reverse-proxy substitute. */
  maxBodyBytes?: number;
}

interface FacilitatorRequestBody {
  requirement?: PaymentRequirement;
  payment?: PaymentPayload;
}

type BodyStatus = 400 | 413 | 415;
type ParseBodyResult = { ok: true; body: FacilitatorRequestBody } | { ok: false; status: BodyStatus; reason: string };

interface MinimalHonoRequest {
  text(): Promise<string>;
  header(name: string): string | undefined;
  raw?: Request;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function unexpectedField(record: Record<string, unknown>, allowed: Set<string>): string | undefined {
  return Object.keys(record).find((key) => !allowed.has(key));
}

const FACILITATOR_REQUEST_FIELDS = new Set(["requirement", "payment"]);

function normalizeMaxBodyBytes(value: number | undefined): number {
  const maxBodyBytes = value ?? 16_384;
  if (!Number.isSafeInteger(maxBodyBytes) || maxBodyBytes < 1 || maxBodyBytes > 1_048_576) {
    throw new Error("maxBodyBytes must be a safe integer between 1 and 1048576");
  }
  return maxBodyBytes;
}

function normalizeSupportedNetworks(value: CAIP2NetworkId[] | undefined): CAIP2NetworkId[] {
  const networks = value ?? ["eip155:31337"];
  if (!Array.isArray(networks) || networks.length === 0 || networks.length > 32) {
    throw new Error("supportedNetworks must contain between 1 and 32 eip155 network ids");
  }
  const normalized: CAIP2NetworkId[] = [];
  const seen = new Set<string>();
  for (const network of networks) {
    if (typeof network !== "string") throw new Error("supportedNetworks entries must be eip155 network ids");
    parseEip155ChainId(network);
    if (!seen.has(network)) {
      seen.add(network);
      normalized.push(network);
    }
  }
  return normalized;
}

function isJsonContentType(value: string | undefined): boolean {
  if (value === undefined) return false;
  const mediaType = value.split(";", 1)[0]?.trim().toLowerCase();
  return mediaType === "application/json" || Boolean(mediaType?.startsWith("application/") && mediaType.endsWith("+json"));
}

type ContentLengthResult = { ok: true; value?: number } | { ok: false; reason: string };

function parseContentLength(c: { req: { header(name: string): string | undefined } }): ContentLengthResult {
  const value = c.req.header("Content-Length") ?? c.req.header("content-length");
  if (value === undefined) return { ok: true };
  if (!/^(0|[1-9][0-9]*)$/.test(value)) return { ok: false, reason: "invalid Content-Length" };

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 0) return { ok: false, reason: "invalid Content-Length" };
  return { ok: true, value: parsed };
}

function hasTransferEncoding(c: { req: { header(name: string): string | undefined } }): boolean {
  const value = c.req.header("Transfer-Encoding") ?? c.req.header("transfer-encoding");
  return typeof value === "string" && value.trim().length > 0;
}

async function readBoundedUtf8Body(req: MinimalHonoRequest, maxBodyBytes: number): Promise<{ ok: true; text: string } | { ok: false; reason: string }> {
  const rawBody = req.raw?.body;
  if (!rawBody) {
    const text = await req.text();
    if (Buffer.byteLength(text, "utf8") > maxBodyBytes) return { ok: false, reason: "request body too large" };
    return { ok: true, text };
  }

  const reader = rawBody.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let total = 0;
  let text = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBodyBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, reason: "request body too large" };
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return { ok: true, text };
  } catch {
    return { ok: false, reason: "invalid UTF-8 request body" };
  } finally {
    reader.releaseLock();
  }
}

async function parseRequestBody(c: { req: MinimalHonoRequest }, maxBodyBytes: number): Promise<ParseBodyResult> {
  if (!isJsonContentType(c.req.header("Content-Type") ?? c.req.header("content-type"))) {
    return { ok: false, status: 415, reason: "unsupported content type" };
  }

  if (hasTransferEncoding(c)) {
    return { ok: false, status: 400, reason: "unsupported transfer encoding" };
  }

  const contentLength = parseContentLength(c);
  if (contentLength.ok === false) return { ok: false, status: 400, reason: contentLength.reason };
  if (contentLength.value !== undefined && contentLength.value > maxBodyBytes) {
    return { ok: false, status: 413, reason: "request body too large" };
  }

  const rawBody = await readBoundedUtf8Body(c.req, maxBodyBytes);
  if (rawBody.ok === false) return { ok: false, status: rawBody.reason.includes("too large") ? 413 : 400, reason: rawBody.reason };

  try {
    const body = JSON.parse(rawBody.text) as unknown;
    if (!isRecord(body) || !isRecord(body.requirement) || !isRecord(body.payment)) {
      return { ok: false, status: 400, reason: "invalid request body" };
    }
    const extraField = unexpectedField(body, FACILITATOR_REQUEST_FIELDS);
    if (extraField) return { ok: false, status: 400, reason: `request body contains unexpected field: ${extraField}` };
    return { ok: true, body: body as FacilitatorRequestBody };
  } catch {
    return { ok: false, status: 400, reason: "invalid JSON body" };
  }
}

export function createFacilitatorApp(options: CreateFacilitatorAppOptions = {}) {
  const app = new Hono();
  const facilitator = options.facilitator ?? new LocalFacilitator();
  const supportedNetworks = normalizeSupportedNetworks(options.supportedNetworks);
  const maxBodyBytes = normalizeMaxBodyBytes(options.maxBodyBytes);

  app.use("*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
    c.header("X-Content-Type-Options", "nosniff");
  });

  app.get("/health", (c) => c.json({ ok: true, service: "local-x402-facilitator-api" }));

  app.get("/supported", (c) =>
    c.json({
      x402Version: 2,
      schemes: ["exact"],
      networks: supportedNetworks,
      modes: ["local-memory"],
      endpoints: ["POST /verify", "POST /settle"],
      maxBodyBytes,
      contentTypes: ["application/json", "application/*+json"]
    })
  );

  app.post("/verify", async (c) => {
    const parsed = await parseRequestBody(c, maxBodyBytes);
    if (parsed.ok === false) return c.json({ valid: false, reason: parsed.reason }, parsed.status);
    try {
      const result = await facilitator.verify(parsed.body.requirement!, parsed.body.payment!);
      return c.json(result);
    } catch (error) {
      return c.json({ valid: false, reason: asErrorMessage(error) }, 500);
    }
  });

  app.post("/settle", async (c) => {
    const parsed = await parseRequestBody(c, maxBodyBytes);
    if (parsed.ok === false) return c.json({ success: false, error: parsed.reason }, parsed.status);
    try {
      const result = await facilitator.settle(parsed.body.requirement!, parsed.body.payment!);
      return c.json(result);
    } catch (error) {
      return c.json({ success: false, error: asErrorMessage(error) }, 500);
    }
  });

  return app;
}
