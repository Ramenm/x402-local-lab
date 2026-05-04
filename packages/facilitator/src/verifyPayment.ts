import {
  hashPaymentRequirement,
  hashResource,
  isUint256String,
  makeResourceBoundRequirement,
  localAuthorizationTypes,
  makeLocalDomain,
  makeMockUsdcDomain,
  parseEip155ChainId,
  toTransferWithAuthorizationMessage,
  toTypedDataMessage,
  transferWithAuthorizationTypes,
  type Hex,
  type PaymentPayload,
  type PaymentRequirement,
  type VerificationResponse
} from "@local-x402/shared";
import { isAddress, recoverTypedDataAddress } from "viem";

function lower(value: string): string {
  return value.toLowerCase();
}

function isBytes32(value: string): value is Hex {
  return /^0x[a-fA-F0-9]{64}$/.test(value);
}

function nowSeconds(): bigint {
  return BigInt(Math.floor(Date.now() / 1000));
}

function isSignatureHex(value: string | undefined): boolean {
  return typeof value === "string" && /^0x[a-fA-F0-9]{130}$/.test(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const paymentTopLevelFields = new Set(["x402Version", "scheme", "network", "payload"]);
const paymentPayloadFields = new Set(["authorization", "signature", "settlementSignature"]);
const authorizationStringFields = [
  "from",
  "to",
  "asset",
  "amount",
  "resource",
  "resourceHash",
  "paymentRequirementHash",
  "nonce",
  "validAfter",
  "validBefore",
  "chainId"
] as const;
const authorizationFields = new Set<string>(authorizationStringFields);
const paymentRequirementFields = new Set([
  "scheme",
  "network",
  "maxAmountRequired",
  "resource",
  "resourceHash",
  "paymentRequirementHash",
  "description",
  "mimeType",
  "payTo",
  "asset",
  "maxTimeoutSeconds"
]);

function unexpectedField(record: Record<string, unknown>, allowed: Set<string>): string | undefined {
  return Object.keys(record).find((key) => !allowed.has(key));
}

export function replayKey(from: string, nonce: string): string {
  return `${lower(from)}:${lower(nonce)}`;
}

export interface UsedNonceLookup {
  has(key: string): boolean;
}

export interface VerifyPaymentOptions {
  usedNonces?: UsedNonceLookup;
  now?: bigint;
}

function validateRequirement(requirement: PaymentRequirement): string | undefined {
  if (!isRecord(requirement)) return "payment requirement must be an object";
  const extraRequirementField = unexpectedField(requirement, paymentRequirementFields);
  if (extraRequirementField) return `payment requirement contains unexpected field: ${extraRequirementField}`;
  if (requirement.scheme !== "exact") return "unsupported requirement scheme";
  if (typeof requirement.network !== "string") return "invalid requirement network";
  try {
    parseEip155ChainId(requirement.network);
  } catch {
    return "invalid requirement network";
  }
  if (!isUint256String(requirement.maxAmountRequired)) return "requirement amount must be uint256 string";
  if (BigInt(requirement.maxAmountRequired) <= 0n) return "requirement amount must be greater than zero";
  if (typeof requirement.resource !== "string" || requirement.resource.length === 0 || requirement.resource.length > 2_048) {
    return "invalid requirement resource";
  }
  if (!isBytes32(requirement.resourceHash)) return "invalid requirement resource hash";
  if (!isBytes32(requirement.paymentRequirementHash)) return "invalid requirement payment requirement hash";
  if (typeof requirement.description !== "string") return "invalid requirement description";
  if (typeof requirement.mimeType !== "string") return "invalid requirement mimeType";
  if (!isAddress(requirement.payTo)) return "invalid requirement payTo address";
  if (!isAddress(requirement.asset)) return "invalid requirement asset address";
  if (!Number.isSafeInteger(requirement.maxTimeoutSeconds) || requirement.maxTimeoutSeconds <= 0) return "invalid requirement timeout";
  if (lower(requirement.resourceHash) !== lower(hashResource(requirement.resource))) return "requirement resource hash mismatch";
  if (lower(requirement.paymentRequirementHash) !== lower(hashPaymentRequirement(requirement))) {
    return "requirement payment requirement hash mismatch";
  }
  try {
    makeResourceBoundRequirement(requirement);
  } catch (error) {
    return error instanceof Error ? error.message : "invalid payment requirement";
  }
  return undefined;
}

/**
 * Verifies the local resource-binding signature and strict requirement match.
 * It does not move money. Settlement is handled by LocalFacilitator or
 * OnchainMockUSDCFacilitator.
 */
export async function verifyPaymentAuthorization(
  requirement: PaymentRequirement,
  payment: PaymentPayload,
  options: VerifyPaymentOptions = {}
): Promise<VerificationResponse> {
  try {
    const requirementError = validateRequirement(requirement);
    if (requirementError) return { valid: false, reason: requirementError };

    if (!isRecord(payment)) return { valid: false, reason: "payment must be an object" };
    const extraPaymentField = unexpectedField(payment, paymentTopLevelFields);
    if (extraPaymentField) return { valid: false, reason: `payment contains unexpected field: ${extraPaymentField}` };
    if (payment.x402Version !== 2) return { valid: false, reason: "unsupported x402 version" };
    if (payment.scheme !== requirement.scheme) return { valid: false, reason: "scheme mismatch" };
    if (payment.network !== requirement.network) return { valid: false, reason: "network mismatch" };

    const rawPayload = payment.payload as unknown;
    if (!isRecord(rawPayload)) return { valid: false, reason: "payment.payload must be an object" };
    const extraPayloadField = unexpectedField(rawPayload, paymentPayloadFields);
    if (extraPayloadField) return { valid: false, reason: `payment.payload contains unexpected field: ${extraPayloadField}` };
    const rawAuthorization = rawPayload.authorization;
    if (!isRecord(rawAuthorization)) return { valid: false, reason: "payment.payload.authorization must be an object" };
    const extraAuthorizationField = unexpectedField(rawAuthorization, authorizationFields);
    if (extraAuthorizationField) return { valid: false, reason: `authorization contains unexpected field: ${extraAuthorizationField}` };
    if (authorizationStringFields.some((field) => typeof rawAuthorization[field] !== "string")) {
      return { valid: false, reason: "authorization field(s) must be strings" };
    }

    const authorization = rawAuthorization as unknown as PaymentPayload["payload"]["authorization"];
    const localSignature = rawPayload.signature;
    const settlementSignature = rawPayload.settlementSignature;

    if (!isAddress(authorization.from)) return { valid: false, reason: "invalid payer address" };
    if (!isAddress(authorization.to)) return { valid: false, reason: "invalid recipient address" };
    if (!isAddress(authorization.asset)) return { valid: false, reason: "invalid asset address" };
    if (typeof authorization.resource !== "string" || authorization.resource.length === 0 || authorization.resource.length > 2_048) {
      return { valid: false, reason: "invalid resource binding" };
    }
    if (!isBytes32(authorization.resourceHash)) return { valid: false, reason: "invalid resource hash" };
    if (!isBytes32(authorization.paymentRequirementHash)) return { valid: false, reason: "invalid payment requirement hash" };
    if (!isBytes32(authorization.nonce)) return { valid: false, reason: "nonce must be bytes32" };
    if (typeof localSignature !== "string" || !isSignatureHex(localSignature)) {
      return { valid: false, reason: "invalid local payment signature format" };
    }
    if (settlementSignature !== undefined && (typeof settlementSignature !== "string" || !isSignatureHex(settlementSignature))) {
      return { valid: false, reason: "invalid settlement signature format" };
    }

    if (!isUint256String(authorization.amount)) return { valid: false, reason: "amount must be uint256 string" };
    if (!isUint256String(authorization.validAfter)) return { valid: false, reason: "validAfter must be uint256 string" };
    if (!isUint256String(authorization.validBefore)) return { valid: false, reason: "validBefore must be uint256 string" };
    if (!isUint256String(authorization.chainId)) return { valid: false, reason: "chainId must be uint256 string" };

    const amount = BigInt(authorization.amount);
    if (amount <= 0n) return { valid: false, reason: "amount must be greater than zero" };

    if (lower(authorization.to) !== lower(requirement.payTo)) return { valid: false, reason: "recipient mismatch" };
    if (lower(authorization.asset) !== lower(requirement.asset)) return { valid: false, reason: "asset mismatch" };
    if (authorization.amount !== requirement.maxAmountRequired) return { valid: false, reason: "amount mismatch" };
    if (authorization.resource !== requirement.resource) return { valid: false, reason: "resource mismatch" };
    if (lower(authorization.resourceHash) !== lower(requirement.resourceHash)) return { valid: false, reason: "resource hash mismatch" };
    if (lower(authorization.resourceHash) !== lower(hashResource(authorization.resource))) {
      return { valid: false, reason: "resource hash mismatch" };
    }
    if (lower(authorization.paymentRequirementHash) !== lower(requirement.paymentRequirementHash)) {
      return { valid: false, reason: "payment requirement hash mismatch" };
    }

    const expectedChainId = parseEip155ChainId(requirement.network);
    if (authorization.chainId !== String(expectedChainId)) return { valid: false, reason: "chainId mismatch" };

    const validAfter = BigInt(authorization.validAfter);
    const validBefore = BigInt(authorization.validBefore);
    if (validAfter >= validBefore) return { valid: false, reason: "invalid validity window" };

    const current = options.now ?? nowSeconds();
    if (current <= validAfter) return { valid: false, reason: "authorization not yet valid" };
    if (validBefore <= current) return { valid: false, reason: "authorization expired" };

    // Allow a small 5-second skew because the local demo sets validAfter to now-1 for immediate usability.
    const maxAllowedWindow = BigInt(requirement.maxTimeoutSeconds) + 5n;
    if (validBefore - validAfter > maxAllowedWindow) {
      return { valid: false, reason: "validity window exceeds requirement timeout" };
    }

    const key = replayKey(authorization.from, authorization.nonce);
    if (options.usedNonces?.has(key)) return { valid: false, reason: "authorization already used" };

    const recovered = await recoverTypedDataAddress({
      domain: makeLocalDomain(expectedChainId),
      types: localAuthorizationTypes,
      primaryType: "LocalPaymentAuthorization",
      message: toTypedDataMessage(authorization),
      signature: localSignature as PaymentPayload["payload"]["signature"]
    });

    if (lower(recovered) !== lower(authorization.from)) return { valid: false, reason: "signature does not match payer" };

    if (settlementSignature !== undefined) {
      const recoveredSettlementSigner = await recoverTypedDataAddress({
        domain: makeMockUsdcDomain(expectedChainId, authorization.asset),
        types: transferWithAuthorizationTypes,
        primaryType: "TransferWithAuthorization",
        message: toTransferWithAuthorizationMessage(authorization),
        signature: settlementSignature as PaymentPayload["payload"]["signature"]
      });

      if (lower(recoveredSettlementSigner) !== lower(authorization.from)) {
        return { valid: false, reason: "settlement signature does not match payer" };
      }
    }

    return { valid: true, payer: authorization.from };
  } catch (error) {
    return { valid: false, reason: error instanceof Error ? error.message : "unknown verification error" };
  }
}
