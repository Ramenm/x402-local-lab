import { describe, expect, it } from "vitest";
import { privateKeyToAccount } from "viem/accounts";
import { makeResourceBoundRequirement, type PaymentRequirement } from "@local-x402/shared";
import { buildPaymentPayload } from "../src/buildPayment";

const account = privateKeyToAccount("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");

function baseRequirement(): PaymentRequirement {
  return makeResourceBoundRequirement({
    scheme: "exact",
    network: "eip155:31337",
    maxAmountRequired: "1000",
    resource: "GET http://127.0.0.1:4020/premium",
    description: "Premium local demo data",
    mimeType: "application/json",
    payTo: "0x1111111111111111111111111111111111111111",
    asset: "0x2222222222222222222222222222222222222222",
    maxTimeoutSeconds: 60
  });
}

describe("buildPaymentPayload", () => {
  it("refuses to sign malformed payment requirements from an untrusted server", async () => {
    const malformedRequirement = {
      ...baseRequirement(),
      resourceHash: "0x0000000000000000000000000000000000000000000000000000000000000000"
    } satisfies PaymentRequirement;

    await expect(buildPaymentPayload(account, malformedRequirement)).rejects.toThrow("resourceHash does not match resource");
  });

  it("signs only validated resource-bound requirements", async () => {
    const requirement = baseRequirement();
    const payment = await buildPaymentPayload(account, requirement);

    expect(payment.network).toBe(requirement.network);
    expect(payment.payload.authorization.resourceHash).toBe(requirement.resourceHash);
    expect(payment.payload.authorization.paymentRequirementHash).toBe(requirement.paymentRequirementHash);
    expect(payment.payload.settlementSignature).toBeTruthy();
  });
});
