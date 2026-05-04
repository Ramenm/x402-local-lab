import {
  canonicalResource,
  makeResourceBoundRequirement,
  type Address,
  type PaymentRequirement,
  type PaymentRequired
} from "@local-x402/shared";

export interface PaymentConfig {
  network?: `eip155:${number}`;
  amount?: string;
  payTo?: Address;
  asset?: Address;
  /** Optional fixed resource for tests. Runtime API requests should use METHOD + absolute URL. */
  resource?: string;
}

export function createPremiumPaymentRequirement(config: PaymentConfig = {}): PaymentRequirement {
  return makeResourceBoundRequirement({
    scheme: "exact",
    network: config.network ?? "eip155:31337",
    maxAmountRequired: config.amount ?? "1000",
    resource: config.resource ?? "GET http://localhost/premium",
    description: "Unlock premium local demo data",
    mimeType: "application/json",
    payTo: config.payTo ?? "0x1111111111111111111111111111111111111111",
    asset: config.asset ?? "0x2222222222222222222222222222222222222222",
    maxTimeoutSeconds: 60
  });
}

export function createPremiumPaymentRequirementForRequest(method: string, url: string, config: PaymentConfig = {}): PaymentRequirement {
  return createPremiumPaymentRequirement({
    ...config,
    resource: config.resource ?? canonicalResource(method, url)
  });
}

export function createPaymentRequired(requirement: PaymentRequirement, error?: string): PaymentRequired {
  return {
    x402Version: 2,
    accepts: [requirement],
    ...(error ? { error } : {})
  };
}
