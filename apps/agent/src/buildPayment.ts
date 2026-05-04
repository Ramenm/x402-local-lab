import { randomBytes } from "node:crypto";
import type { PrivateKeyAccount } from "viem/accounts";
import {
  localAuthorizationTypes,
  makeLocalDomain,
  makeMockUsdcDomain,
  parseEip155ChainId,
  makeResourceBoundRequirement,
  toTransferWithAuthorizationMessage,
  toTypedDataMessage,
  transferWithAuthorizationTypes,
  type LocalPaymentAuthorization,
  type PaymentPayload,
  type PaymentRequirement
} from "@local-x402/shared";

export async function buildPaymentPayload(account: PrivateKeyAccount, requirement: PaymentRequirement): Promise<PaymentPayload> {
  const validatedRequirement = makeResourceBoundRequirement(requirement);
  const chainId = parseEip155ChainId(validatedRequirement.network);
  const now = Math.floor(Date.now() / 1000);
  const authorization: LocalPaymentAuthorization = {
    from: account.address,
    to: validatedRequirement.payTo,
    asset: validatedRequirement.asset,
    amount: validatedRequirement.maxAmountRequired,
    resource: validatedRequirement.resource,
    resourceHash: validatedRequirement.resourceHash,
    paymentRequirementHash: validatedRequirement.paymentRequirementHash,
    nonce: `0x${randomBytes(32).toString("hex")}`,
    validAfter: String(Math.max(0, now - 1)),
    validBefore: String(now + validatedRequirement.maxTimeoutSeconds),
    chainId: String(chainId)
  };

  const signature = await account.signTypedData({
    domain: makeLocalDomain(chainId),
    types: localAuthorizationTypes,
    primaryType: "LocalPaymentAuthorization",
    message: toTypedDataMessage(authorization)
  });

  const settlementSignature = await account.signTypedData({
    domain: makeMockUsdcDomain(chainId, requirement.asset),
    types: transferWithAuthorizationTypes,
    primaryType: "TransferWithAuthorization",
    message: toTransferWithAuthorizationMessage(authorization)
  });

  return {
    x402Version: 2,
    scheme: validatedRequirement.scheme,
    network: validatedRequirement.network,
    payload: {
      authorization,
      signature,
      settlementSignature
    }
  };
}
