import { existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import type { PaymentPayload, PaymentRequirement, SettlementResponse, VerificationResponse } from "@local-x402/shared";
import { replayKey, verifyPaymentAuthorization, type UsedNonceLookup } from "./verifyPayment";

export interface NonceStore extends UsedNonceLookup {
  add(key: string): void;
}

const REPLAY_KEY_RE = /^0x[a-fA-F0-9]{40}:0x[a-fA-F0-9]{64}$/;
const MAX_NONCE_STORE_BYTES = 1_048_576;

function validateReplayKey(key: string): void {
  if (!REPLAY_KEY_RE.test(key)) throw new Error("invalid replay key format");
}

function asErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export class MemoryNonceStore implements NonceStore {
  private readonly values = new Set<string>();

  has(key: string): boolean {
    validateReplayKey(key);
    return this.values.has(key);
  }

  add(key: string): void {
    validateReplayKey(key);
    this.values.add(key);
  }

  snapshot(): string[] {
    return [...this.values].sort();
  }
}

/**
 * Small durable nonce store for local demos that need restart-safe replay protection.
 * The file contains only replay keys, not private keys or signed payment payloads.
 */
export class FileNonceStore implements NonceStore {
  private readonly memory = new MemoryNonceStore();

  constructor(private readonly filePath: string) {
    this.load();
  }

  has(key: string): boolean {
    validateReplayKey(key);
    if (this.memory.has(key)) return true;
    // Observe externally persisted keys before answering so a restarted or
    // parallel local demo process cannot replay a nonce this instance loaded
    // before another instance flushed it.
    for (const value of this.readSnapshotFromDisk()) this.memory.add(value);
    return this.memory.has(key);
  }

  add(key: string): void {
    validateReplayKey(key);
    if (this.memory.has(key)) return;

    // Merge the latest on-disk snapshot before flushing so two local store
    // instances in the same demo process do not overwrite each other's keys.
    const nextSnapshot = [...new Set([...this.memory.snapshot(), ...this.readSnapshotFromDisk(), key])].sort();
    this.flush(nextSnapshot);
    for (const value of nextSnapshot) this.memory.add(value);
  }

  private load(): void {
    for (const value of this.readSnapshotFromDisk()) this.memory.add(value);
  }

  private readSnapshotFromDisk(): string[] {
    if (!existsSync(this.filePath)) return [];
    const size = statSync(this.filePath).size;
    if (size > MAX_NONCE_STORE_BYTES) throw new Error(`Nonce store is too large: ${this.filePath}`);
    const raw = JSON.parse(readFileSync(this.filePath, "utf8")) as unknown;
    if (!Array.isArray(raw)) throw new Error(`Nonce store must be a JSON array: ${this.filePath}`);
    const values = new Set<string>();
    for (const value of raw) {
      if (typeof value !== "string") throw new Error(`Nonce store contains a non-string value: ${this.filePath}`);
      validateReplayKey(value);
      values.add(value);
    }
    return [...values].sort();
  }

  private flush(values: string[] = this.memory.snapshot()): void {
    mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tempPath = `${this.filePath}.${process.pid}.${Date.now()}.${randomUUID()}.tmp`;
    try {
      writeFileSync(tempPath, `${JSON.stringify(values, null, 2)}\n`, "utf8");
      renameSync(tempPath, this.filePath);
    } catch (error) {
      if (existsSync(tempPath)) unlinkSync(tempPath);
      throw error;
    }
  }
}

export interface LocalFacilitatorOptions {
  nonceStore?: NonceStore;
}

export class LocalFacilitator {
  private readonly usedNonces: NonceStore;
  private readonly inFlightNonces = new Set<string>();

  constructor(options: LocalFacilitatorOptions = {}) {
    this.usedNonces = options.nonceStore ?? new MemoryNonceStore();
  }

  async verify(requirement: PaymentRequirement, payment: PaymentPayload): Promise<VerificationResponse> {
    return verifyPaymentAuthorization(requirement, payment, { usedNonces: this.usedNonces });
  }

  async settle(requirement: PaymentRequirement, payment: PaymentPayload): Promise<SettlementResponse> {
    const verification = await this.verify(requirement, payment);
    if (!verification.valid) {
      return {
        success: false,
        network: requirement.network,
        mode: "local-memory",
        error: verification.reason ?? "payment verification failed"
      };
    }

    const authorization = payment.payload.authorization;
    const key = replayKey(authorization.from, authorization.nonce);

    // Re-check after the awaited signature verification. Without this post-verify
    // guard, two concurrent calls with the same nonce can both verify while
    // usedNonces is still empty and then both settle successfully.
    if (this.usedNonces.has(key)) {
      return {
        success: false,
        network: requirement.network,
        mode: "local-memory",
        error: "authorization already used"
      };
    }

    if (this.inFlightNonces.has(key)) {
      return {
        success: false,
        network: requirement.network,
        mode: "local-memory",
        error: "authorization settlement already in flight"
      };
    }

    this.inFlightNonces.add(key);
    try {
      try {
        this.usedNonces.add(key);
      } catch (error) {
        return {
          success: false,
          network: requirement.network,
          mode: "local-memory",
          payer: authorization.from,
          payTo: authorization.to,
          asset: authorization.asset,
          amount: authorization.amount,
          resource: authorization.resource,
          resourceHash: authorization.resourceHash,
          paymentRequirementHash: authorization.paymentRequirementHash,
          error: `nonce store write failed: ${asErrorMessage(error)}`
        };
      }

      // Phase 0 educational settlement: no money movement, only proof of handshake + signature + replay guard.
      return {
        success: true,
        network: requirement.network,
        mode: "local-memory",
        payer: authorization.from,
        payTo: authorization.to,
        asset: authorization.asset,
        amount: authorization.amount,
        resource: authorization.resource,
        resourceHash: authorization.resourceHash,
        paymentRequirementHash: authorization.paymentRequirementHash,
        transaction: `local-memory:${authorization.nonce}`
      };
    } finally {
      this.inFlightNonces.delete(key);
    }
  }
}
