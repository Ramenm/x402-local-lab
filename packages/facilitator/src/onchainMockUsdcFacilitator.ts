import {
  assertPositiveSafeChainId,
  parseEip155ChainId,
  splitEip3009Signature,
  type Hex,
  type PaymentPayload,
  type PaymentRequirement,
  type SettlementResponse,
  type VerificationResponse
} from "@local-x402/shared";
import { createPublicClient, createWalletClient, defineChain, http, type Address } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { mockUsdcAbi } from "./mockUsdcAbi";
import { replayKey, verifyPaymentAuthorization } from "./verifyPayment";

export interface OnchainMockUSDCFacilitatorOptions {
  rpcUrl: string;
  chainId?: number;
  settlerPrivateKey: Hex;
  timeoutMs?: number;
}

const PRIVATE_KEY_RE = /^0x[a-fA-F0-9]{64}$/;

function normalizeRpcUrl(rpcUrl: string): string {
  if (typeof rpcUrl !== "string" || rpcUrl.trim() !== rpcUrl || rpcUrl.length === 0) throw new Error("rpcUrl must be a non-empty URL string");
  const url = new URL(rpcUrl);
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("rpcUrl must use http or https");
  if (url.username || url.password) throw new Error("rpcUrl must not contain credentials");
  return url.toString();
}

function normalizeSettlerPrivateKey(value: Hex): Hex {
  if (typeof value !== "string" || !PRIVATE_KEY_RE.test(value)) throw new Error("settlerPrivateKey must be a 32-byte hex private key");
  if (/^0x0{64}$/i.test(value)) throw new Error("settlerPrivateKey must not be the zero private key");
  return value;
}

function normalizeTimeoutMs(value: number | undefined): number {
  const timeoutMs = value ?? 30_000;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0 || timeoutMs > 300_000) {
    throw new Error("timeoutMs must be a positive safe integer no larger than 300000");
  }
  return timeoutMs;
}

function createLocalChain(chainId: number, rpcUrl: string) {
  return defineChain({
    id: chainId,
    name: `local-eip155-${chainId}`,
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    rpcUrls: {
      default: { http: [rpcUrl] }
    }
  });
}

function asErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function withAuthorizationFields(
  requirement: PaymentRequirement,
  authorization: PaymentPayload["payload"]["authorization"],
  extra: Partial<SettlementResponse> = {}
): SettlementResponse {
  return {
    success: false,
    network: requirement.network,
    mode: "anvil-mock-usdc",
    payer: authorization.from,
    payTo: authorization.to,
    asset: authorization.asset,
    amount: authorization.amount,
    resource: authorization.resource,
    resourceHash: authorization.resourceHash,
    paymentRequirementHash: authorization.paymentRequirementHash,
    ...extra
  };
}

export class OnchainMockUSDCFacilitator {
  private readonly settledNonces = new Set<string>();
  private readonly inFlightNonces = new Set<string>();
  private readonly chainId: number;
  private readonly account;
  private readonly publicClient;
  private readonly walletClient;
  private readonly timeoutMs: number;

  constructor(options: OnchainMockUSDCFacilitatorOptions) {
    this.chainId = options.chainId ?? 31337;
    assertPositiveSafeChainId(this.chainId);
    const settlerPrivateKey = normalizeSettlerPrivateKey(options.settlerPrivateKey);
    this.account = privateKeyToAccount(settlerPrivateKey);
    this.timeoutMs = normalizeTimeoutMs(options.timeoutMs);
    const rpcUrl = normalizeRpcUrl(options.rpcUrl);
    const chain = createLocalChain(this.chainId, rpcUrl);
    this.publicClient = createPublicClient({ chain, transport: http(rpcUrl) });
    this.walletClient = createWalletClient({ account: this.account, chain, transport: http(rpcUrl) });
  }

  async verify(requirement: PaymentRequirement, payment: PaymentPayload): Promise<VerificationResponse> {
    const local = await verifyPaymentAuthorization(requirement, payment, { usedNonces: this.settledNonces });
    if (!local.valid) return local;

    const expectedChainId = parseEip155ChainId(requirement.network);
    if (expectedChainId !== this.chainId) {
      return { valid: false, reason: `configured facilitator chainId ${this.chainId} does not match requirement ${expectedChainId}` };
    }

    try {
      const authorization = payment.payload.authorization;
      const alreadyUsed = Boolean(
        await this.publicClient.readContract({
          address: authorization.asset as Address,
          abi: mockUsdcAbi,
          functionName: "authorizationState",
          args: [authorization.from, authorization.nonce]
        })
      );
      if (alreadyUsed) {
        this.settledNonces.add(replayKey(authorization.from, authorization.nonce));
        return { valid: false, reason: "authorization already used onchain" };
      }
      return local;
    } catch (error) {
      return { valid: false, reason: `could not read authorizationState: ${asErrorMessage(error)}` };
    }
  }

  async settle(requirement: PaymentRequirement, payment: PaymentPayload): Promise<SettlementResponse> {
    const verification = await this.verify(requirement, payment);
    if (!verification.valid) {
      return {
        success: false,
        network: requirement.network,
        mode: "anvil-mock-usdc",
        error: verification.reason ?? "payment verification failed"
      };
    }

    const expectedChainId = parseEip155ChainId(requirement.network);
    if (expectedChainId !== this.chainId) {
      return {
        success: false,
        network: requirement.network,
        mode: "anvil-mock-usdc",
        error: `configured facilitator chainId ${this.chainId} does not match requirement ${expectedChainId}`
      };
    }

    const authorization = payment.payload.authorization;
    const settlementSignature = payment.payload.settlementSignature;
    if (!settlementSignature) {
      return withAuthorizationFields(requirement, authorization, { error: "missing settlementSignature for MockUSDC.transferWithAuthorization" });
    }

    const key = replayKey(authorization.from, authorization.nonce);
    if (this.settledNonces.has(key)) {
      return withAuthorizationFields(requirement, authorization, { error: "authorization already settled" });
    }

    if (this.inFlightNonces.has(key)) {
      return withAuthorizationFields(requirement, authorization, { error: "authorization settlement already in flight" });
    }

    this.inFlightNonces.add(key);
    try {
      const tokenAddress = authorization.asset as Address;

      let alreadyUsed: boolean;
      try {
        alreadyUsed = Boolean(
          await this.publicClient.readContract({
            address: tokenAddress,
            abi: mockUsdcAbi,
            functionName: "authorizationState",
            args: [authorization.from, authorization.nonce]
          })
        );
      } catch (error) {
        return withAuthorizationFields(requirement, authorization, {
          error: `could not read authorizationState: ${asErrorMessage(error)}`
        });
      }

      if (alreadyUsed) {
        this.settledNonces.add(key);
        return withAuthorizationFields(requirement, authorization, { error: "authorization already used onchain" });
      }

      let splitSignature: ReturnType<typeof splitEip3009Signature>;
      try {
        splitSignature = splitEip3009Signature(settlementSignature);
      } catch (error) {
        return withAuthorizationFields(requirement, authorization, { error: asErrorMessage(error) });
      }

      const args = [
        authorization.from,
        authorization.to,
        BigInt(authorization.amount),
        BigInt(authorization.validAfter),
        BigInt(authorization.validBefore),
        authorization.nonce,
        splitSignature.v,
        splitSignature.r,
        splitSignature.s
      ] as const;

      try {
        const { request } = await this.publicClient.simulateContract({
          address: tokenAddress,
          abi: mockUsdcAbi,
          functionName: "transferWithAuthorization",
          args,
          account: this.account
        });

        const transactionHash = await this.walletClient.writeContract(request);
        const receipt = await this.publicClient.waitForTransactionReceipt({ hash: transactionHash, timeout: this.timeoutMs });

        if (receipt.status !== "success") {
          return withAuthorizationFields(requirement, authorization, {
            transaction: transactionHash,
            blockNumber: receipt.blockNumber.toString(),
            receiptStatus: receipt.status,
            error: "onchain settlement transaction did not succeed"
          });
        }

        this.settledNonces.add(key);

        return {
          success: true,
          network: requirement.network,
          mode: "anvil-mock-usdc",
          payer: authorization.from,
          payTo: authorization.to,
          asset: authorization.asset,
          amount: authorization.amount,
          resource: authorization.resource,
          resourceHash: authorization.resourceHash,
          paymentRequirementHash: authorization.paymentRequirementHash,
          transaction: transactionHash,
          blockNumber: receipt.blockNumber.toString(),
          receiptStatus: receipt.status
        };
      } catch (error) {
        return withAuthorizationFields(requirement, authorization, {
          error: `onchain settlement failed before receipt: ${asErrorMessage(error)}`
        });
      }
    } finally {
      this.inFlightNonces.delete(key);
    }
  }
}
