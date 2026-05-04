import { Hono } from "hono";
import { LocalFacilitator } from "@local-x402/facilitator";
import {
  decodeBase64Json,
  encodeBase64Json,
  PAYMENT_REQUIRED_HEADER,
  PAYMENT_RESPONSE_HEADER,
  PAYMENT_SIGNATURE_HEADER,
  type PaymentPayload,
  type PaymentRequirement,
  type SettlementResponse
} from "@local-x402/shared";
import { createPaymentRequired, createPremiumPaymentRequirementForRequest, type PaymentConfig } from "./paymentRequirement";

export interface PaymentFacilitator {
  settle(requirement: PaymentRequirement, payment: PaymentPayload): Promise<SettlementResponse>;
}

export interface CreateAppOptions {
  facilitator?: PaymentFacilitator;
  payment?: PaymentConfig;
}

function getPaymentSignatureHeader(c: { req: { header(name: string): string | undefined } }): string | undefined {
  return c.req.header(PAYMENT_SIGNATURE_HEADER) ?? c.req.header(PAYMENT_SIGNATURE_HEADER.toLowerCase());
}

export function createApp(options: CreateAppOptions = {}) {
  const app = new Hono();
  const facilitator = options.facilitator ?? new LocalFacilitator();

  app.use("*", async (c, next) => {
    await next();
    c.header("X-Content-Type-Options", "nosniff");
  });

  app.get("/health", (c) => c.json({ ok: true }));

  app.get("/free", (c) =>
    c.json({
      tier: "free",
      message: "This endpoint is free. Try GET /premium to trigger HTTP 402."
    })
  );

  app.get("/premium", async (c) => {
    c.header("Cache-Control", "no-store");
    const premiumRequirement = createPremiumPaymentRequirementForRequest(c.req.method, c.req.url, options.payment);
    const paymentHeader = getPaymentSignatureHeader(c);

    if (!paymentHeader) {
      c.header(PAYMENT_REQUIRED_HEADER, encodeBase64Json(createPaymentRequired(premiumRequirement)));
      return c.json(
        {
          error: "payment_required",
          message: "Retry this request with a PAYMENT-SIGNATURE header."
        },
        402
      );
    }

    if (paymentHeader.length > 16_384) {
      c.header(PAYMENT_REQUIRED_HEADER, encodeBase64Json(createPaymentRequired(premiumRequirement, "payment header too large")));
      return c.json({ error: "payment_header_too_large" }, 402);
    }

    let payment: PaymentPayload;
    try {
      payment = decodeBase64Json<PaymentPayload>(paymentHeader);
    } catch {
      c.header(PAYMENT_REQUIRED_HEADER, encodeBase64Json(createPaymentRequired(premiumRequirement, "invalid payment header")));
      return c.json({ error: "invalid_payment_header" }, 402);
    }

    let settlement: SettlementResponse;
    try {
      settlement = await facilitator.settle(premiumRequirement, payment);
    } catch (error) {
      settlement = {
        success: false,
        network: premiumRequirement.network,
        error: error instanceof Error ? error.message : "facilitator threw an unknown error"
      };
    }

    c.header(PAYMENT_RESPONSE_HEADER, encodeBase64Json(settlement));

    if (!settlement.success) {
      c.header(PAYMENT_REQUIRED_HEADER, encodeBase64Json(createPaymentRequired(premiumRequirement, settlement.error)));
      return c.json({ error: "payment_failed", settlement }, 402);
    }

    return c.json({
      tier: "premium",
      data: {
        signal: "x402 local flow works",
        note:
          settlement.mode === "anvil-mock-usdc"
            ? "Premium data was unlocked after local onchain MockUSDC settlement."
            : "Premium data was unlocked after local educational memory settlement."
      },
      settlement
    });
  });

  return app;
}
