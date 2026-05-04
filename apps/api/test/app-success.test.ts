import { describe, expect, it } from "vitest";
import { privateKeyToAccount } from "viem/accounts";
import { createApp } from "../src/app";
import {
  decodeBase64Json,
  encodeBase64Json,
  localAuthorizationTypes,
  makeLocalDomain,
  makeMockUsdcDomain,
  parseEip155ChainId,
  PAYMENT_REQUIRED_HEADER,
  PAYMENT_RESPONSE_HEADER,
  PAYMENT_SIGNATURE_HEADER,
  toTransferWithAuthorizationMessage,
  toTypedDataMessage,
  transferWithAuthorizationTypes,
  type LocalPaymentAuthorization,
  type PaymentPayload,
  type PaymentRequired,
  type PaymentRequirement
} from "@local-x402/shared";

const buyer = privateKeyToAccount("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");

async function buildPayment(requirement: PaymentRequirement): Promise<PaymentPayload> {
  const chainId = parseEip155ChainId(requirement.network);
  const now = Math.floor(Date.now() / 1000);
  const authorization: LocalPaymentAuthorization = {
    from: buyer.address,
    to: requirement.payTo,
    asset: requirement.asset,
    amount: requirement.maxAmountRequired,
    resource: requirement.resource,
    resourceHash: requirement.resourceHash,
    paymentRequirementHash: requirement.paymentRequirementHash,
    nonce: "0x00000000000000000000000000000000000000000000000000000000000000aa",
    validAfter: String(now - 1),
    validBefore: String(now + requirement.maxTimeoutSeconds),
    chainId: String(chainId)
  };

  const signature = await buyer.signTypedData({
    domain: makeLocalDomain(chainId),
    types: localAuthorizationTypes,
    primaryType: "LocalPaymentAuthorization",
    message: toTypedDataMessage(authorization)
  });

  const settlementSignature = await buyer.signTypedData({
    domain: makeMockUsdcDomain(chainId, authorization.asset),
    types: transferWithAuthorizationTypes,
    primaryType: "TransferWithAuthorization",
    message: toTransferWithAuthorizationMessage(authorization)
  });

  return {
    x402Version: 2,
    scheme: requirement.scheme,
    network: requirement.network,
    payload: { authorization, signature, settlementSignature }
  };
}

describe("API paid flow", () => {
  it("returns premium data after a valid local payment signature", async () => {
    const app = createApp();
    const challenge = await app.request("/premium");
    expect(challenge.status).toBe(402);
    const paymentRequiredHeader = challenge.headers.get(PAYMENT_REQUIRED_HEADER);
    expect(paymentRequiredHeader).toBeTruthy();
    const paymentRequired = decodeBase64Json<PaymentRequired>(paymentRequiredHeader!);
    const requirement = paymentRequired.accepts[0];
    expect(requirement).toBeTruthy();
    const payment = await buildPayment(requirement!);

    const res = await app.request("/premium", {
      headers: { [PAYMENT_SIGNATURE_HEADER]: encodeBase64Json(payment) }
    });

    expect(res.status).toBe(200);
    expect(res.headers.get(PAYMENT_RESPONSE_HEADER)).toBeTruthy();
    const body = await res.json();
    expect(body.tier).toBe("premium");
    expect(body.settlement.success).toBe(true);
  });
});
