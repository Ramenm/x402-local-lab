import { describe, expect, it } from "vitest";
import { decodeBase64Json, encodeBase64Json, isCanonicalBase64 } from "../src/base64";

interface Sample {
  hello: string;
  amount: string;
}

describe("base64 json helpers", () => {
  it("round-trips json payloads", () => {
    const encoded = encodeBase64Json({ hello: "world", amount: "1000" });
    const decoded = decodeBase64Json<Sample>(encoded);
    expect(decoded).toEqual({ hello: "world", amount: "1000" });
  });

  it("rejects non-canonical or malformed base64 before JSON parsing", () => {
    expect(isCanonicalBase64(encodeBase64Json({ ok: true }))).toBe(true);
    expect(() => decodeBase64Json("not-base64-json")).toThrow("invalid canonical base64");
    expect(() => decodeBase64Json("eyJvayI6dHJ1ZX0= trailing")).toThrow("invalid canonical base64");
    expect(() => decodeBase64Json("eyJvayI6dHJ1ZX0")).toThrow("invalid canonical base64");
  });

  it("rejects payloads above maxBytes before JSON parsing", () => {
    const encoded = encodeBase64Json({ body: "x".repeat(64) });
    expect(() => decodeBase64Json(encoded, { maxBytes: 16 })).toThrow("invalid canonical base64");
    expect(isCanonicalBase64(encoded, { maxBytes: 16 })).toBe(false);
  });

  it("normalizes malformed UTF-8 and JSON errors", () => {
    const invalidUtf8 = Buffer.from([0xff]).toString("base64");
    const invalidJson = Buffer.from("not-json", "utf8").toString("base64");

    expect(() => decodeBase64Json(invalidUtf8)).toThrow("invalid base64 JSON payload");
    expect(() => decodeBase64Json(invalidJson)).toThrow("invalid base64 JSON payload");
  });

  it("rejects values that cannot be serialized as JSON", () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;

    expect(() => encodeBase64Json(undefined)).toThrow("value is not JSON-serializable");
    expect(() => encodeBase64Json(1n)).toThrow("value is not JSON-serializable");
    expect(() => encodeBase64Json(circular)).toThrow("value is not JSON-serializable");
  });

  it("rejects unsafe maxBytes limits before decoding", () => {
    const encoded = encodeBase64Json({ ok: true });
    expect(() => decodeBase64Json(encoded, { maxBytes: 0 })).toThrow("maxBytes must be a positive safe integer");
    expect(() => decodeBase64Json(encoded, { maxBytes: 1_048_577 })).toThrow("maxBytes must be a positive safe integer");
  });

  it("rejects non-string decode inputs at runtime", () => {
    expect(isCanonicalBase64(123)).toBe(false);
    expect(() => decodeBase64Json(123)).toThrow("invalid canonical base64");
  });
});
