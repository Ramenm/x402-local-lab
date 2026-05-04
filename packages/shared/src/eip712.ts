import type { CAIP2NetworkId, LocalPaymentAuthorization } from "./types";

export const LOCAL_EIP712_DOMAIN_NAME = "LocalX402Payment";
export const LOCAL_EIP712_DOMAIN_VERSION = "1";

export const UINT256_MAX = (1n << 256n) - 1n;
const UINT256_MAX_DECIMAL_LENGTH = UINT256_MAX.toString().length;
const EIP155_NETWORK_RE = /^eip155:([1-9][0-9]*)$/;

export function assertPositiveSafeChainId(chainId: number): void {
  if (!Number.isSafeInteger(chainId) || chainId <= 0) {
    throw new Error(`Invalid EIP-155 chain id: ${chainId}`);
  }
}

export function isUint256String(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (!/^(0|[1-9][0-9]*)$/.test(value)) return false;
  if (value.length > UINT256_MAX_DECIMAL_LENGTH) return false;
  return BigInt(value) <= UINT256_MAX;
}

export function parseUint256String(value: string, fieldName = "uint256"): bigint {
  if (!isUint256String(value)) throw new Error(`${fieldName} must be a uint256 string`);
  return BigInt(value);
}

export const localAuthorizationTypes = {
  LocalPaymentAuthorization: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "asset", type: "address" },
    { name: "amount", type: "uint256" },
    { name: "resource", type: "string" },
    { name: "resourceHash", type: "bytes32" },
    { name: "paymentRequirementHash", type: "bytes32" },
    { name: "nonce", type: "bytes32" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "chainId", type: "uint256" }
  ]
} as const;

export function makeLocalDomain(chainId: number) {
  assertPositiveSafeChainId(chainId);
  return {
    name: LOCAL_EIP712_DOMAIN_NAME,
    version: LOCAL_EIP712_DOMAIN_VERSION,
    chainId
  } as const;
}

export function parseEip155ChainId(network: CAIP2NetworkId): number {
  if (typeof network !== "string") throw new Error(`Invalid eip155 network: ${String(network)}`);
  const match = EIP155_NETWORK_RE.exec(network);
  if (!match) throw new Error(`Invalid eip155 network: ${network}`);
  const parsed = Number(match[1]);
  try {
    assertPositiveSafeChainId(parsed);
  } catch {
    throw new Error(`Invalid eip155 network: ${network}`);
  }
  return parsed;
}

export function toTypedDataMessage(authorization: LocalPaymentAuthorization) {
  return {
    from: authorization.from,
    to: authorization.to,
    asset: authorization.asset,
    amount: parseUint256String(authorization.amount, "amount"),
    resource: authorization.resource,
    resourceHash: authorization.resourceHash,
    paymentRequirementHash: authorization.paymentRequirementHash,
    nonce: authorization.nonce,
    validAfter: parseUint256String(authorization.validAfter, "validAfter"),
    validBefore: parseUint256String(authorization.validBefore, "validBefore"),
    chainId: parseUint256String(authorization.chainId, "chainId")
  } as const;
}
