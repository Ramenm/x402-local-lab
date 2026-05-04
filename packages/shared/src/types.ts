export type Hex = `0x${string}`;
export type Address = `0x${string}`;
export type CAIP2NetworkId = `eip155:${number}`;
export type ExactScheme = "exact";

export interface PaymentRequirement {
  scheme: ExactScheme;
  network: CAIP2NetworkId;
  /** Atomic token units, e.g. 1000 = 0.001 USDC when decimals = 6. */
  maxAmountRequired: string;
  /** Bind the payment to a method + absolute URL, e.g. GET http://localhost/premium. */
  resource: string;
  /** keccak256(resource). Prevents ambiguous route-only binding. */
  resourceHash: Hex;
  /** keccak256 of the canonical requirement fields accepted by the server. */
  paymentRequirementHash: Hex;
  description: string;
  mimeType: string;
  payTo: Address;
  asset: Address;
  maxTimeoutSeconds: number;
}

export interface PaymentRequired {
  x402Version: 2;
  accepts: PaymentRequirement[];
  error?: string;
}

/**
 * Local educational authorization used to bind an x402-style payment to a resource.
 *
 * The `signature` in PaymentPayload signs this whole object using the LocalX402Payment
 * EIP-712 domain. For onchain mock settlement, `settlementSignature` additionally signs
 * the ERC-3009 TransferWithAuthorization struct accepted by MockUSDC.
 */
export interface LocalPaymentAuthorization {
  from: Address;
  to: Address;
  asset: Address;
  amount: string;
  resource: string;
  resourceHash: Hex;
  paymentRequirementHash: Hex;
  nonce: Hex;
  validAfter: string;
  validBefore: string;
  chainId: string;
}

export interface PaymentPayload {
  x402Version: 2;
  scheme: ExactScheme;
  network: CAIP2NetworkId;
  payload: {
    /** Resource-binding EIP-712 signature over LocalPaymentAuthorization. */
    authorization: LocalPaymentAuthorization;
    signature: Hex;
    /** ERC-3009 signature for MockUSDC.transferWithAuthorization. */
    settlementSignature?: Hex;
  };
}

export type SettlementMode = "local-memory" | "anvil-mock-usdc";

export interface SettlementResponse {
  success: boolean;
  network: CAIP2NetworkId;
  mode?: SettlementMode;
  payer?: Address;
  payTo?: Address;
  asset?: Address;
  amount?: string;
  resource?: string;
  resourceHash?: Hex;
  paymentRequirementHash?: Hex;
  transaction?: string;
  blockNumber?: string;
  receiptStatus?: string;
  error?: string;
}

export interface VerificationResponse {
  valid: boolean;
  reason?: string;
  payer?: Address;
}
