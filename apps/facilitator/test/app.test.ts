import { describe, expect, it } from "vitest";
import { createFacilitatorApp } from "../src/app";

const jsonHeaders = { "Content-Type": "application/json" };
const validShapeBody = JSON.stringify({ requirement: { any: "object" }, payment: { any: "object" } });

describe("facilitator HTTP app", () => {
  it("exposes health and supported metadata", async () => {
    const app = createFacilitatorApp();

    const health = await app.request("/health");
    expect(health.status).toBe(200);

    const supported = await app.request("/supported");
    expect(supported.status).toBe(200);
    const body = await supported.json();
    expect(body.x402Version).toBe(2);
    expect(body.endpoints).toContain("POST /verify");
    expect(body.maxBodyBytes).toBe(16_384);
    expect(body.contentTypes).toContain("application/json");
    expect(supported.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(supported.headers.get("Cache-Control")).toBe("no-store");
  });

  it("validates and deduplicates supported network metadata", async () => {
    const app = createFacilitatorApp({ supportedNetworks: ["eip155:31337", "eip155:31337", "eip155:8453"] });
    const supported = await app.request("/supported");
    const body = await supported.json();
    expect(body.networks).toEqual(["eip155:31337", "eip155:8453"]);

    expect(() => createFacilitatorApp({ supportedNetworks: [] })).toThrow("supportedNetworks");
    expect(() => createFacilitatorApp({ supportedNetworks: ["foo:31337" as `eip155:${number}`] })).toThrow("Invalid eip155 network");
  });

  it("returns structured errors if the injected facilitator throws", async () => {
    const app = createFacilitatorApp({
      facilitator: {
        async verify() {
          throw new Error("verify boom");
        },
        async settle() {
          throw new Error("settle boom");
        }
      }
    });

    const verify = await app.request("/verify", { method: "POST", body: validShapeBody, headers: jsonHeaders });
    expect(verify.status).toBe(500);
    expect(await verify.json()).toEqual({ valid: false, reason: "verify boom" });

    const settle = await app.request("/settle", { method: "POST", body: validShapeBody, headers: jsonHeaders });
    expect(settle.status).toBe(500);
    expect(await settle.json()).toEqual({ success: false, error: "settle boom" });
  });

  it("rejects malformed verify and settle bodies", async () => {
    const app = createFacilitatorApp();

    const verify = await app.request("/verify", { method: "POST", body: "not-json", headers: jsonHeaders });
    expect(verify.status).toBe(400);

    const settle = await app.request("/settle", {
      method: "POST",
      body: JSON.stringify({}),
      headers: jsonHeaders
    });
    expect(settle.status).toBe(400);

    const extra = await app.request("/verify", {
      method: "POST",
      body: JSON.stringify({ requirement: {}, payment: {}, callbackUrl: "https://evil.example" }),
      headers: jsonHeaders
    });
    expect(extra.status).toBe(400);
    expect(await extra.json()).toEqual({ valid: false, reason: "request body contains unexpected field: callbackUrl" });
  });

  it("rejects non-JSON content types before body parsing", async () => {
    const app = createFacilitatorApp();
    const res = await app.request("/verify", {
      method: "POST",
      body: validShapeBody,
      headers: { "Content-Type": "text/plain" }
    });
    expect(res.status).toBe(415);
    expect(await res.json()).toEqual({ valid: false, reason: "unsupported content type" });
  });

  it("accepts JSON suffix content types for local facilitator clients", async () => {
    const app = createFacilitatorApp({
      facilitator: {
        async verify() {
          return { valid: true, payer: "0x1111111111111111111111111111111111111111" };
        },
        async settle() {
          return { success: true };
        }
      }
    });
    const res = await app.request("/verify", {
      method: "POST",
      body: validShapeBody,
      headers: { "Content-Type": "application/vnd.local-x402+json; charset=utf-8" }
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ valid: true, payer: "0x1111111111111111111111111111111111111111" });
  });

  it("rejects declared JSON bodies above the local safety limit", async () => {
    const app = createFacilitatorApp({ maxBodyBytes: 16 });
    const res = await app.request("/verify", {
      method: "POST",
      body: JSON.stringify({ requirement: {}, payment: {} }),
      headers: { ...jsonHeaders, "Content-Length": "1000" }
    });
    expect(res.status).toBe(413);
  });

  it("rejects actual JSON bodies above the local safety limit even without a declared length", async () => {
    const app = createFacilitatorApp({ maxBodyBytes: 16 });
    const res = await app.request("/settle", {
      method: "POST",
      body: JSON.stringify({ requirement: { oversized: "x".repeat(100) }, payment: {} }),
      headers: jsonHeaders
    });
    expect(res.status).toBe(413);
  });

  it("rejects invalid Content-Length values", async () => {
    const app = createFacilitatorApp({ maxBodyBytes: 16_384 });
    const res = await app.request("/verify", {
      method: "POST",
      body: JSON.stringify({ requirement: {}, payment: {} }),
      headers: { ...jsonHeaders, "Content-Length": "1e3" }
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ valid: false, reason: "invalid Content-Length" });
  });

  it("rejects Transfer-Encoding on local facilitator JSON endpoints", async () => {
    const app = createFacilitatorApp({ maxBodyBytes: 16_384 });
    const res = await app.request("/verify", {
      method: "POST",
      body: JSON.stringify({ requirement: {}, payment: {} }),
      headers: { ...jsonHeaders, "Transfer-Encoding": "chunked", "Content-Length": "2" }
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ valid: false, reason: "unsupported transfer encoding" });
  });

  it("rejects malformed UTF-8 request bodies", async () => {
    const app = createFacilitatorApp();
    const res = await app.request("/verify", {
      method: "POST",
      body: new Uint8Array([0xff, 0xfe, 0xfd]),
      headers: jsonHeaders
    });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ valid: false, reason: "invalid UTF-8 request body" });
  });

  it("rejects invalid maxBodyBytes configuration", () => {
    expect(() => createFacilitatorApp({ maxBodyBytes: 0 })).toThrow("maxBodyBytes");
    expect(() => createFacilitatorApp({ maxBodyBytes: Number.NaN })).toThrow("maxBodyBytes");
    expect(() => createFacilitatorApp({ maxBodyBytes: 1_048_577 })).toThrow("maxBodyBytes");
  });
});
