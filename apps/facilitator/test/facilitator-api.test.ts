import { describe, expect, it } from "vitest";
import { createFacilitatorApp } from "../src/index";

describe("facilitator API", () => {
  it("exposes health and supported metadata", async () => {
    const app = createFacilitatorApp();
    const health = await app.request("/health");
    expect(health.status).toBe(200);
    const supported = await app.request("/supported");
    expect(supported.status).toBe(200);
    const body = await supported.json();
    expect(body.endpoints).toContain("POST /verify");
    expect(body.endpoints).toContain("POST /settle");
  });

  it("validates request shape for /verify", async () => {
    const app = createFacilitatorApp();
    const res = await app.request("/verify", { method: "POST", body: JSON.stringify({}), headers: { "Content-Type": "application/json" } });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.valid).toBe(false);
  });
});
