import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { privateKeyToAccount } from "viem/accounts";
import {
  localAuthorizationTypes,
  makeLocalDomain,
  makeMockUsdcDomain,
  makeResourceBoundRequirement,
  hashPaymentRequirement,
  hashResource,
  parseEip155ChainId,
  toTransferWithAuthorizationMessage,
  toTypedDataMessage,
  transferWithAuthorizationTypes,
  type LocalPaymentAuthorization,
  type PaymentPayload,
  type PaymentRequirement
} from "@local-x402/shared";
import { FileNonceStore, LocalFacilitator } from "../src/localFacilitator";
import { OnchainMockUSDCFacilitator } from "../src/onchainMockUsdcFacilitator";

const buyer = privateKeyToAccount("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");

const requirement: PaymentRequirement = makeResourceBoundRequirement({
  scheme: "exact",
  network: "eip155:31337",
  maxAmountRequired: "1000",
  resource: "GET http://localhost/premium",
  description: "Premium local demo data",
  mimeType: "application/json",
  payTo: "0x1111111111111111111111111111111111111111",
  asset: "0x2222222222222222222222222222222222222222",
  maxTimeoutSeconds: 60
});

async function signPayment(authorization: LocalPaymentAuthorization): Promise<PaymentPayload> {
  const chainId = parseEip155ChainId(requirement.network);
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
    scheme: "exact",
    network: requirement.network,
    payload: { authorization, signature, settlementSignature }
  };
}

async function buildPayment(overrides: Partial<LocalPaymentAuthorization> = {}): Promise<PaymentPayload> {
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
    nonce: "0x0000000000000000000000000000000000000000000000000000000000000042",
    validAfter: String(now - 1),
    validBefore: String(now + 60),
    chainId: String(chainId),
    ...overrides
  };
  return signPayment(authorization);
}

class FailingNonceStore {
  private readonly values = new Set<string>();

  has(key: string): boolean {
    return this.values.has(key);
  }

  add(): void {
    throw new Error("disk is full");
  }
}

class BarrierLocalFacilitator extends LocalFacilitator {
  private calls = 0;
  private release!: () => void;
  private readonly barrier = new Promise<void>((resolve) => {
    this.release = resolve;
  });

  override async verify(requirement: PaymentRequirement, payment: PaymentPayload) {
    this.calls += 1;
    if (this.calls >= 2) this.release();
    await this.barrier;
    return super.verify(requirement, payment);
  }
}

describe("LocalFacilitator", () => {
  it("accepts a valid local authorization", async () => {
    const facilitator = new LocalFacilitator();
    const payment = await buildPayment();
    const result = await facilitator.settle(requirement, payment);
    expect(result.success).toBe(true);
    expect(result.amount).toBe("1000");
    expect(result.resourceHash).toBe(requirement.resourceHash);
    expect(result.paymentRequirementHash).toBe(requirement.paymentRequirementHash);
    expect(result.mode).toBe("local-memory");
  });

  it("settles only one concurrent request for the same authorization", async () => {
    const facilitator = new BarrierLocalFacilitator();
    const payment = await buildPayment();
    const results = await Promise.all([facilitator.settle(requirement, payment), facilitator.settle(requirement, payment)]);
    const successes = results.filter((result) => result.success);
    const failures = results.filter((result) => !result.success);

    expect(successes).toHaveLength(1);
    expect(failures).toHaveLength(1);
    expect(failures[0]?.error).toMatch(/authorization already used|authorization settlement already in flight/);
  });

  it("can persist replay protection with FileNonceStore", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "local-x402-nonces-"));
    try {
      const file = path.join(dir, "nonces.json");
      const payment = await buildPayment({
        nonce: "0x00000000000000000000000000000000000000000000000000000000000000f1"
      });

      const first = new LocalFacilitator({ nonceStore: new FileNonceStore(file) });
      expect((await first.settle(requirement, payment)).success).toBe(true);

      const restarted = new LocalFacilitator({ nonceStore: new FileNonceStore(file) });
      const replay = await restarted.settle(requirement, payment);
      expect(replay.success).toBe(false);
      expect(replay.error).toContain("authorization already used");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("rejects unsafe configured onchain facilitator chain IDs", () => {
    expect(
      () =>
        new OnchainMockUSDCFacilitator({
          rpcUrl: "http://127.0.0.1:8545",
          chainId: 0,
          settlerPrivateKey: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d"
        })
    ).toThrow("Invalid EIP-155 chain id");
  });



  it("rejects unsafe onchain facilitator private keys and timeouts", () => {
    expect(
      () =>
        new OnchainMockUSDCFacilitator({
          rpcUrl: "http://127.0.0.1:8545",
          chainId: 31337,
          settlerPrivateKey: "not-a-private-key" as `0x${string}`
        })
    ).toThrow("settlerPrivateKey must be a 32-byte hex private key");

    expect(
      () =>
        new OnchainMockUSDCFacilitator({
          rpcUrl: "http://127.0.0.1:8545",
          chainId: 31337,
          settlerPrivateKey: `0x${"0".repeat(64)}` as `0x${string}`
        })
    ).toThrow("settlerPrivateKey must not be the zero private key");

    expect(
      () =>
        new OnchainMockUSDCFacilitator({
          rpcUrl: "http://127.0.0.1:8545",
          chainId: 31337,
          settlerPrivateKey: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
          timeoutMs: Number.NaN
        })
    ).toThrow("timeoutMs must be a positive safe integer");
  });

  it("rejects replayed authorizations", async () => {
    const facilitator = new LocalFacilitator();
    const payment = await buildPayment();
    expect((await facilitator.settle(requirement, payment)).success).toBe(true);
    expect((await facilitator.settle(requirement, payment)).success).toBe(false);
  });

  it("rejects wrong amount", async () => {
    const facilitator = new LocalFacilitator();
    const payment = await buildPayment({ amount: "999" });
    const result = await facilitator.settle(requirement, payment);
    expect(result.success).toBe(false);
    expect(result.error).toContain("amount mismatch");
  });

  it("rejects wrong recipient", async () => {
    const facilitator = new LocalFacilitator();
    const payment = await buildPayment({ to: "0x3333333333333333333333333333333333333333" });
    const result = await facilitator.settle(requirement, payment);
    expect(result.success).toBe(false);
    expect(result.error).toContain("recipient mismatch");
  });

  it("rejects wrong resource", async () => {
    const facilitator = new LocalFacilitator();
    const payment = await buildPayment({ resource: "GET http://localhost/admin" });
    const result = await facilitator.settle(requirement, payment);
    expect(result.success).toBe(false);
    expect(result.error).toContain("resource mismatch");
  });

  it("rejects wrong resource hash", async () => {
    const facilitator = new LocalFacilitator();
    const payment = await buildPayment({ resourceHash: "0x0000000000000000000000000000000000000000000000000000000000000099" });
    const result = await facilitator.settle(requirement, payment);
    expect(result.success).toBe(false);
    expect(result.error).toContain("resource hash mismatch");
  });

  it("rejects non-canonical payment requirement resources even when hashes match", async () => {
    const facilitator = new LocalFacilitator();
    const nonCanonicalResource = "get http://localhost/premium";
    const badRequirement = {
      ...requirement,
      resource: nonCanonicalResource,
      resourceHash: hashResource(nonCanonicalResource)
    };
    const badRequirementWithHash = {
      ...badRequirement,
      paymentRequirementHash: hashPaymentRequirement(badRequirement)
    };
    const payment = await buildPayment();
    const result = await facilitator.settle(badRequirementWithHash, payment);
    expect(result.success).toBe(false);
    expect(result.error).toContain("resource must be canonical");
  });

  it("rejects malformed payment requirement address fields before requirement hashing", async () => {
    const facilitator = new LocalFacilitator();
    const payment = await buildPayment();
    const badRequirement = {
      ...requirement,
      payTo: "not-an-address"
    } as unknown as typeof requirement;

    const result = await facilitator.settle(badRequirement, payment);
    expect(result.success).toBe(false);
    expect(result.error).toContain("invalid requirement payTo address");
  });

  it("rejects wrong payment requirement hash", async () => {
    const facilitator = new LocalFacilitator();
    const payment = await buildPayment({ paymentRequirementHash: "0x0000000000000000000000000000000000000000000000000000000000000098" });
    const result = await facilitator.settle(requirement, payment);
    expect(result.success).toBe(false);
    expect(result.error).toContain("payment requirement hash mismatch");
  });

  it("rejects expired authorization", async () => {
    const facilitator = new LocalFacilitator();
    const now = Math.floor(Date.now() / 1000);
    const payment = await buildPayment({ validAfter: String(now - 120), validBefore: String(now - 60) });
    const result = await facilitator.settle(requirement, payment);
    expect(result.success).toBe(false);
    expect(result.error).toContain("authorization expired");
  });

  it("rejects not-yet-valid authorization", async () => {
    const facilitator = new LocalFacilitator();
    const now = Math.floor(Date.now() / 1000);
    const payment = await buildPayment({ validAfter: String(now + 60), validBefore: String(now + 120) });
    const result = await facilitator.settle(requirement, payment);
    expect(result.success).toBe(false);
    expect(result.error).toContain("authorization not yet valid");
  });

  it("rejects zero amount", async () => {
    const facilitator = new LocalFacilitator();
    const payment = await buildPayment({ amount: "0" });
    const result = await facilitator.settle(requirement, payment);
    expect(result.success).toBe(false);
    expect(result.error).toContain("amount must be greater than zero");
  });

  it("rejects validity windows that exceed maxTimeoutSeconds", async () => {
    const facilitator = new LocalFacilitator();
    const now = Math.floor(Date.now() / 1000);
    const payment = await buildPayment({ validAfter: String(now - 1), validBefore: String(now + 3600) });
    const result = await facilitator.settle(requirement, payment);
    expect(result.success).toBe(false);
    expect(result.error).toContain("validity window exceeds requirement timeout");
  });

  it("rejects wrong asset", async () => {
    const facilitator = new LocalFacilitator();
    const payment = await buildPayment({ asset: "0x4444444444444444444444444444444444444444" });
    const result = await facilitator.settle(requirement, payment);
    expect(result.success).toBe(false);
    expect(result.error).toContain("asset mismatch");
  });

  it("rejects wrong chainId", async () => {
    const facilitator = new LocalFacilitator();
    const payment = await buildPayment({ chainId: "8453" });
    const result = await facilitator.settle(requirement, payment);
    expect(result.success).toBe(false);
    expect(result.error).toContain("chainId mismatch");
  });

  it("rejects payment network mismatch", async () => {
    const facilitator = new LocalFacilitator();
    const payment = await buildPayment();
    payment.network = "eip155:8453";
    const result = await facilitator.settle(requirement, payment);
    expect(result.success).toBe(false);
    expect(result.error).toContain("network mismatch");
  });

  it("rejects tampered local signature", async () => {
    const facilitator = new LocalFacilitator();
    const payment = await buildPayment();
    payment.payload.signature = "0x0000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000";
    const result = await facilitator.settle(requirement, payment);
    expect(result.success).toBe(false);
  });

  it("rejects tampered settlement signature", async () => {
    const facilitator = new LocalFacilitator();
    const payment = await buildPayment();
    payment.payload.settlementSignature = "0x0000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000";
    const result = await facilitator.settle(requirement, payment);
    expect(result.success).toBe(false);
  });


  it("rejects non-eip155 network prefixes instead of parsing the numeric suffix", async () => {
    const facilitator = new LocalFacilitator();
    const payment = await buildPayment();
    const badRequirement = { ...requirement, network: "foo:31337" as `eip155:${number}` };
    const result = await facilitator.settle(badRequirement, payment);
    expect(result.success).toBe(false);
    expect(result.error).toContain("invalid requirement network");
  });

  it("rejects uint256 overflows before typed-data recovery", async () => {
    const facilitator = new LocalFacilitator();
    const payment = await buildPayment({
      nonce: "0x0000000000000000000000000000000000000000000000000000000000000099"
    });
    payment.payload.authorization.amount = "115792089237316195423570985008687907853269984665640564039457584007913129639936";
    const result = await facilitator.settle(requirement, payment);
    expect(result.success).toBe(false);
    expect(result.error).toContain("amount must be uint256 string");
  });

  it("rejects corrupt persisted nonce-store keys", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "local-x402-bad-nonces-"));
    try {
      const file = path.join(dir, "nonces.json");
      writeFileSync(file, JSON.stringify(["not-a-replay-key"]), "utf8");
      expect(() => new FileNonceStore(file)).toThrow("invalid replay key format");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });



  it("observes externally persisted nonce-store keys before answering has", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "local-x402-observe-nonces-"));
    try {
      const file = path.join(dir, "nonces.json");
      const externallyPersistedNonceKey = `${buyer.address.toLowerCase()}:0x00000000000000000000000000000000000000000000000000000000000000b1`;
      const store = new FileNonceStore(file);

      expect(store.has(externallyPersistedNonceKey)).toBe(false);
      writeFileSync(file, JSON.stringify([externallyPersistedNonceKey]), "utf8");

      expect(store.has(externallyPersistedNonceKey)).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("merges existing durable nonce file entries before flushing a new key", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "local-x402-merge-nonces-"));
    try {
      const file = path.join(dir, "nonces.json");
      const firstNonceKey = `${buyer.address.toLowerCase()}:0x00000000000000000000000000000000000000000000000000000000000000a1`;
      const secondNonceKey = `${buyer.address.toLowerCase()}:0x00000000000000000000000000000000000000000000000000000000000000a2`;
      const thirdNonceKey = `${buyer.address.toLowerCase()}:0x00000000000000000000000000000000000000000000000000000000000000a3`;

      writeFileSync(file, JSON.stringify([firstNonceKey]), "utf8");
      const store = new FileNonceStore(file);
      writeFileSync(file, JSON.stringify([secondNonceKey]), "utf8");
      store.add(thirdNonceKey);

      const persisted = JSON.parse(readFileSync(file, "utf8")) as string[];
      expect(persisted).toContain(firstNonceKey);
      expect(persisted).toContain(secondNonceKey);
      expect(persisted).toContain(thirdNonceKey);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });


  it("rejects oversized persisted nonce-store files", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "local-x402-huge-nonces-"));
    try {
      const file = path.join(dir, "nonces.json");
      writeFileSync(file, `["${buyer.address.toLowerCase()}:0x00000000000000000000000000000000000000000000000000000000000000c1",${" ".repeat(1_048_577)}]`, "utf8");
      expect(() => new FileNonceStore(file)).toThrow("Nonce store is too large");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("rejects credentialed RPC URLs for onchain mock facilitators", () => {
    expect(
      () =>
        new OnchainMockUSDCFacilitator({
          rpcUrl: "http://" + "user:pass@" + "127.0.0.1:8545",
          chainId: 31337,
          settlerPrivateKey: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d"
        })
    ).toThrow("rpcUrl must not contain credentials");
  });

  it("returns structured failure when durable nonce recording fails", async () => {
    const facilitator = new LocalFacilitator({ nonceStore: new FailingNonceStore() });
    const payment = await buildPayment({
      nonce: "0x00000000000000000000000000000000000000000000000000000000000000f3"
    });
    const result = await facilitator.settle(requirement, payment);

    expect(result.success).toBe(false);
    expect(result.error).toContain("nonce store write failed");
    expect(result.error).toContain("disk is full");
  });

  it("does not mark a nonce as used when durable nonce flush fails", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "local-x402-blocked-nonces-"));
    try {
      const blocker = path.join(dir, "blocked");
      writeFileSync(blocker, "not a directory", "utf8");
      const store = new FileNonceStore(path.join(blocker, "nonces.json"));
      const key = `${buyer.address.toLowerCase()}:0x00000000000000000000000000000000000000000000000000000000000000f2`;

      expect(() => store.add(key)).toThrow();
      expect(store.has(key)).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });


  it("rejects unexpected payment and authorization fields before signature recovery", async () => {
    const facilitator = new LocalFacilitator();
    const paymentWithExtraTopLevel = { ...(await buildPayment()), callbackUrl: "https://evil.example" } as unknown as PaymentPayload;
    const topLevelResult = await facilitator.settle(requirement, paymentWithExtraTopLevel);
    expect(topLevelResult.success).toBe(false);
    expect(topLevelResult.error).toContain("payment contains unexpected field");

    const paymentWithExtraAuthorization = await buildPayment();
    (paymentWithExtraAuthorization.payload.authorization as unknown as Record<string, unknown>).callbackUrl = "https://evil.example";
    const authorizationResult = await facilitator.settle(requirement, paymentWithExtraAuthorization);
    expect(authorizationResult.success).toBe(false);
    expect(authorizationResult.error).toContain("authorization contains unexpected field");
  });

  it("rejects unexpected payment requirement fields before hashing", async () => {
    const facilitator = new LocalFacilitator();
    const payment = await buildPayment();
    const badRequirement = { ...requirement, callbackUrl: "https://evil.example" } as unknown as PaymentRequirement;
    const result = await facilitator.settle(badRequirement, payment);
    expect(result.success).toBe(false);
    expect(result.error).toContain("payment requirement contains unexpected field");
  });

  it("rejects missing authorization object before signature recovery", async () => {
    const facilitator = new LocalFacilitator();
    const malformed = {
      x402Version: 2,
      scheme: "exact",
      network: requirement.network,
      payload: { signature: "0x" }
    } as unknown as PaymentPayload;
    const result = await facilitator.settle(requirement, malformed);
    expect(result.success).toBe(false);
    expect(result.error).toContain("payment.payload.authorization must be an object");
  });

  it("rejects non-string authorization fields before signature recovery", async () => {
    const facilitator = new LocalFacilitator();
    const malformed = {
      x402Version: 2,
      scheme: "exact",
      network: requirement.network,
      payload: {
        authorization: {
          from: 123,
          to: requirement.payTo,
          asset: requirement.asset,
          amount: requirement.maxAmountRequired,
          resource: requirement.resource,
          resourceHash: requirement.resourceHash,
          paymentRequirementHash: requirement.paymentRequirementHash,
          nonce: "0x0000000000000000000000000000000000000000000000000000000000000099",
          validAfter: "0",
          validBefore: "9999999999",
          chainId: "31337"
        },
        signature: "0x"
      }
    } as unknown as PaymentPayload;
    const result = await facilitator.settle(requirement, malformed);
    expect(result.success).toBe(false);
    expect(result.error).toContain("authorization field(s) must be strings");
  });
});
