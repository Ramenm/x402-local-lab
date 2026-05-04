import { TextDecoder } from "node:util";

export const DEFAULT_MAX_BASE64_JSON_BYTES = 16_384;
export const MAX_BASE64_JSON_BYTES = 1_048_576;
export const STRICT_BASE64_RE = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

const UTF8_DECODER = new TextDecoder("utf-8", { fatal: true });

export interface DecodeBase64JsonOptions {
  /** Maximum decoded byte size accepted before UTF-8 or JSON parsing. */
  maxBytes?: number;
}

function normalizeMaxBytes(maxBytes: number | undefined): number {
  const limit = maxBytes ?? DEFAULT_MAX_BASE64_JSON_BYTES;
  if (!Number.isSafeInteger(limit) || limit <= 0 || limit > MAX_BASE64_JSON_BYTES) {
    throw new Error("maxBytes must be a positive safe integer no larger than 1048576");
  }
  return limit;
}

function maxBase64Length(maxBytes: number): number {
  return Math.ceil(maxBytes / 3) * 4;
}

export function encodeBase64Json(value: unknown): string {
  let json: string | undefined;
  try {
    json = JSON.stringify(value);
  } catch {
    throw new Error("value is not JSON-serializable");
  }
  if (json === undefined) throw new Error("value is not JSON-serializable");
  return Buffer.from(json, "utf8").toString("base64");
}

export function isCanonicalBase64(value: unknown, options: DecodeBase64JsonOptions = {}): value is string {
  if (typeof value !== "string") return false;
  const maxBytes = normalizeMaxBytes(options.maxBytes);
  if (value.length === 0 || value.length % 4 !== 0) return false;
  if (value.length > maxBase64Length(maxBytes)) return false;
  if (!STRICT_BASE64_RE.test(value)) return false;
  const bytes = Buffer.from(value, "base64");
  if (bytes.length > maxBytes) return false;
  return bytes.toString("base64") === value;
}

export function decodeBase64Json<T>(value: unknown, options: DecodeBase64JsonOptions = {}): T {
  const maxBytes = normalizeMaxBytes(options.maxBytes);
  if (!isCanonicalBase64(value, { maxBytes })) throw new Error("invalid canonical base64");

  const bytes = Buffer.from(value, "base64");
  if (bytes.length > maxBytes) throw new Error("base64 JSON payload exceeds maxBytes");

  let json: string;
  try {
    json = UTF8_DECODER.decode(bytes);
  } catch {
    throw new Error("invalid base64 JSON payload");
  }

  try {
    return JSON.parse(json) as T;
  } catch {
    throw new Error("invalid base64 JSON payload");
  }
}
