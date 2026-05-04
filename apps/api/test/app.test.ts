import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { createPremiumPaymentRequirement } from "../src/paymentRequirement";
import { encodeBase64Json, PAYMENT_REQUIRED_HEADER, PAYMENT_RESPONSE_HEADER, PAYMENT_SIGNATURE_HEADER, type PaymentPayload } from "@local-x402/shared";

describe("API app", () => {
  it("returns 402 and PAYMENT-REQUIRED for /premium without payment", async () => {
    const app = createApp();
    const res = await app.request("/premium");
    expect(res.status).toBe(402);
    expect(res.headers.get(PAYMENT_REQUIRED_HEADER)).toBeTruthy();
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("returns free data for /free", async () => {
    const app = createApp();
    const res = await app.request("/free");
    expect(res.status).toBe(200);
  });

  it("returns 402 for malformed payment header and includes retry requirement", async () => {
    const app = createApp();
    const res = await app.request("/premium", { headers: { [PAYMENT_SIGNATURE_HEADER]: "not-base64-json" } });
    expect(res.status).toBe(402);
    expect(res.headers.get(PAYMENT_REQUIRED_HEADER)).toBeTruthy();
    expect(res.headers.get(PAYMENT_RESPONSE_HEADER)).toBeFalsy();
  });

  it("rejects oversized payment headers", async () => {
    const app = createApp();
    const res = await app.request("/premium", { headers: { [PAYMENT_SIGNATURE_HEADER]: "A".repeat(20_000) } });
    expect(res.status).toBe(402);
    expect(res.headers.get(PAYMENT_REQUIRED_HEADER)).toBeTruthy();
  });

  it("returns structured 402 if facilitator throws during settlement", async () => {
    const throwingFacilitator = {
      async settle() {
        throw new Error("simulated settlement failure");
      }
    };
    const app = createApp({ facilitator: throwingFacilitator });
    const requirement = createPremiumPaymentRequirement();
    const fakePayment: PaymentPayload = {
      x402Version: 2,
      scheme: "exact",
      network: "eip155:31337",
      payload: {
        authorization: {
          from: "0x0000000000000000000000000000000000000001",
          to: requirement.payTo,
          asset: requirement.asset,
          amount: requirement.maxAmountRequired,
          resource: requirement.resource,
          resourceHash: requirement.resourceHash,
          paymentRequirementHash: requirement.paymentRequirementHash,
          nonce: "0x0000000000000000000000000000000000000000000000000000000000000042",
          validAfter: "0",
          validBefore: "9999999999",
          chainId: "31337"
        },
        signature: "0x0000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000"
      }
    };

    const res = await app.request("/premium", { headers: { [PAYMENT_SIGNATURE_HEADER]: encodeBase64Json(fakePayment) } });
    expect(res.status).toBe(402);
    expect(res.headers.get(PAYMENT_REQUIRED_HEADER)).toBeTruthy();
    expect(res.headers.get(PAYMENT_RESPONSE_HEADER)).toBeTruthy();
  });

});
