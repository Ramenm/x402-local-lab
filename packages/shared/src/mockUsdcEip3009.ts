import { isAddress } from "viem";
import { assertPositiveSafeChainId, parseUint256String } from "./eip712";
import type { Address, Hex, LocalPaymentAuthorization } from "./types";

export const MOCK_USDC_EIP712_DOMAIN_NAME = "Mock USDC";
export const MOCK_USDC_EIP712_DOMAIN_VERSION = "1";

/**
 * ERC-3009 TransferWithAuthorization typed-data field shape.
 *
 * Reference shape:
 * TransferWithAuthorization(address from,address to,uint256 value,uint256 validAfter,uint256 validBefore,bytes32 nonce)
 */
export const transferWithAuthorizationTypes = {
  TransferWithAuthorization: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "value", type: "uint256" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "nonce", type: "bytes32" }
  ]
} as const;

export interface SplitSignature {
  r: Hex;
  s: Hex;
  v: 27 | 28;
}

export function makeMockUsdcDomain(chainId: number, verifyingContract: Address) {
  assertPositiveSafeChainId(chainId);
  if (!isAddress(verifyingContract)) throw new Error("verifyingContract must be a valid EVM address");
  return {
    name: MOCK_USDC_EIP712_DOMAIN_NAME,
    version: MOCK_USDC_EIP712_DOMAIN_VERSION,
    chainId,
    verifyingContract
  } as const;
}

export function toTransferWithAuthorizationMessage(authorization: LocalPaymentAuthorization) {
  return {
    from: authorization.from,
    to: authorization.to,
    value: parseUint256String(authorization.amount, "amount"),
    validAfter: parseUint256String(authorization.validAfter, "validAfter"),
    validBefore: parseUint256String(authorization.validBefore, "validBefore"),
    nonce: authorization.nonce
  } as const;
}

export function splitEip3009Signature(signature: Hex): SplitSignature {
  if (!/^0x[a-fA-F0-9]{130}$/.test(signature)) {
    throw new Error("signature must be 65-byte hex");
  }

  const r = `0x${signature.slice(2, 66)}` as Hex;
  const s = `0x${signature.slice(66, 130)}` as Hex;
  let v = Number.parseInt(signature.slice(130, 132), 16);
  if (v < 27) v += 27;
  if (v !== 27 && v !== 28) throw new Error("signature v must be 27 or 28");

  return { r, s, v };
}

export const splitSignature = splitEip3009Signature;
