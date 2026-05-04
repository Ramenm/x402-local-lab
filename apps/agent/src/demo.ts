import { serve } from "@hono/node-server";
import { createApp } from "@local-x402/api";
import { LocalFacilitator } from "@local-x402/facilitator";
import {
  decodeBase64Json,
  encodeBase64Json,
  PAYMENT_REQUIRED_HEADER,
  PAYMENT_RESPONSE_HEADER,
  PAYMENT_SIGNATURE_HEADER,
  type PaymentRequired,
  buildHttpResource
} from "@local-x402/shared";
import { privateKeyToAccount } from "viem/accounts";
import { buildPaymentPayload } from "./buildPayment";

function parsePrivateKeyEnv(name: string, defaultValue: `0x${string}`): `0x${string}` {
  const raw = process.env[name] ?? defaultValue;
  if (!/^0x[a-fA-F0-9]{64}$/.test(raw)) throw new Error(`${name} must be a 32-byte hex private key`);
  if (/^0x0{64}$/i.test(raw)) throw new Error(`${name} must not be the zero private key`);
  return raw as `0x${string}`;
}

const DEMO_PRIVATE_KEY = parsePrivateKeyEnv(
  "DEMO_BUYER_PRIVATE_KEY",
  "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d"
);

function parsePortEnv(name: string, defaultValue: number): number {
  const raw = process.env[name] ?? String(defaultValue);
  if (!/^[1-9][0-9]*$/.test(raw)) {
    throw new Error(`${name} must be an integer TCP port between 1 and 65535`);
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 65_535) {
    throw new Error(`${name} must be an integer TCP port between 1 and 65535`);
  }
  return value;
}

const PORT = parsePortEnv("LOCAL_API_PORT", 4020);
const BASE_URL = `http://127.0.0.1:${PORT}`;

async function main() {
  const buyer = privateKeyToAccount(DEMO_PRIVATE_KEY);
  const facilitator = new LocalFacilitator();
  const app = createApp({
    facilitator,
    payment: { resource: buildHttpResource("GET", `${BASE_URL}/premium`) }
  });

  const server = serve({ fetch: app.fetch, port: PORT });

  try {
    console.log("[1] API started", BASE_URL);
    console.log("[2] buyer", buyer.address);

    const first = await fetch(`${BASE_URL}/premium`);
    console.log("[3] GET /premium without payment ->", first.status);

    const paymentRequiredHeader = first.headers.get(PAYMENT_REQUIRED_HEADER);
    if (!paymentRequiredHeader) throw new Error("PAYMENT-REQUIRED header missing");

    const paymentRequired = decodeBase64Json<PaymentRequired>(paymentRequiredHeader);
    const requirement = paymentRequired.accepts[0];
    if (!requirement) throw new Error("No payment requirement returned");

    console.log("[4] requirement", {
      scheme: requirement.scheme,
      network: requirement.network,
      amount: requirement.maxAmountRequired,
      payTo: requirement.payTo,
      asset: requirement.asset,
      resource: requirement.resource
    });

    const paymentPayload = await buildPaymentPayload(buyer, requirement);
    console.log("[5] signed local authorization + mock settlement authorization", {
      nonce: paymentPayload.payload.authorization.nonce,
      validBefore: paymentPayload.payload.authorization.validBefore,
      hasSettlementSignature: Boolean(paymentPayload.payload.settlementSignature)
    });

    const paid = await fetch(`${BASE_URL}/premium`, {
      headers: {
        [PAYMENT_SIGNATURE_HEADER]: encodeBase64Json(paymentPayload)
      }
    });

    console.log("[6] GET /premium with PAYMENT-SIGNATURE ->", paid.status);
    const paymentResponse = paid.headers.get(PAYMENT_RESPONSE_HEADER);
    if (paymentResponse) console.log("[7] PAYMENT-RESPONSE", decodeBase64Json(paymentResponse));
    const body = await paid.json();
    console.log("[8] body", body);
    if (paid.status !== 200) {
      throw new Error(`Expected paid request to return 200, got ${paid.status}`);
    }
  } finally {
    server.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
