#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const errors = [];

function read(rel) {
  const file = path.join(root, rel);
  if (!existsSync(file)) {
    errors.push(`missing file: ${rel}`);
    return "";
  }
  return readFileSync(file, "utf8");
}

function requireTerms(rel, terms) {
  const text = read(rel);
  for (const term of terms) {
    if (!text.includes(term)) errors.push(`${rel} missing marker: ${term}`);
  }
}

requireTerms("packages/facilitator/src/verifyPayment.ts", [
  "payment must be an object",
  "payment.payload must be an object",
  "payment.payload.authorization must be an object",
  "authorization field(s) must be strings",
  "invalid local payment signature format",
  "invalid settlement signature format",
  "amount must be greater than zero",
  "recipient mismatch",
  "asset mismatch",
  "amount mismatch",
  "resource mismatch",
  "chainId mismatch",
  "authorization not yet valid",
  "authorization expired",
  "validity window exceeds requirement timeout",
  "authorization already used",
  "signature does not match payer"
]);

requireTerms("packages/facilitator/src/localFacilitator.ts", [
  "usedNonces",
  "inFlightNonces",
  "authorization settlement already in flight",
  "authorization already used",
  "Re-check after the awaited signature verification",
  "local-memory"
]);

requireTerms("packages/facilitator/src/onchainMockUsdcFacilitator.ts", [
  "settledNonces",
  "inFlightNonces",
  "missing settlementSignature",
  "authorizationState",
  "simulateContract",
  "writeContract",
  "waitForTransactionReceipt",
  "receipt.status",
  "onchain settlement failed before receipt"
]);

requireTerms("apps/agent/src/demoAnvil.ts", [
  "unpaidStatus = first.status",
  "unpaidStatus,",
  "paidStatus,",
  "sellerDelta",
  "expectedDelta"
]);

requireTerms("scripts/simulate-local-cycle.mjs", [
  "finally",
  "cleanupAfterSimulation",
  "simulation cleanup also failed after primary failure"
]);

requireTerms("apps/api/src/app.ts", [
  "Cache-Control",
  "payment_header_too_large",
  "invalid_payment_header",
  "PAYMENT_REQUIRED_HEADER",
  "PAYMENT_RESPONSE_HEADER",
  "PAYMENT_SIGNATURE_HEADER",
  "facilitator threw an unknown error"
]);

requireTerms("contracts/src/MockUSDC.sol", [
  "zero amount",
  "authorization not yet valid",
  "authorization expired",
  "authorization already used",
  "invalid signature",
  "transfer to zero",
  "balance too low",
  "bad signature length",
  "bad signature v",
  "bad signature s"
]);

requireTerms("packages/facilitator/test/localFacilitator.test.ts", [
  "rejects replayed authorizations",
  "rejects wrong amount",
  "rejects wrong recipient",
  "rejects wrong resource",
  "rejects expired authorization",
  "rejects not-yet-valid authorization",
  "rejects zero amount",
  "rejects validity windows that exceed maxTimeoutSeconds",
  "rejects wrong asset",
  "rejects wrong chainId",
  "rejects payment network mismatch",
  "rejects tampered local signature",
  "rejects missing authorization object before signature recovery",
  "rejects non-string authorization fields before signature recovery",
  "settles only one concurrent request for the same authorization",
  "rejects non-eip155 network prefixes",
  "rejects uint256 overflows",
  "rejects corrupt persisted nonce-store keys",
  "does not mark a nonce as used when durable nonce flush fails"
]);

requireTerms("contracts/test/MockUSDC.t.sol", [
  "testCannotReplayAuthorization",
  "testRejectsExpiredAuthorization",
  "testRejectsNotYetValidAuthorization",
  "testRejectsZeroAmount",
  "testRejectsWrongSigner",
  "testRejectsTamperedRecipient",
  "testRejectsInsufficientBalance",
  "testRejectsZeroRecipient"
]);

requireTerms("docs/CRITICAL_NODES.md", [
  "Private keys",
  "PAYMENT-SIGNATURE",
  "Replay",
  "Settlement",
  "Generated evidence"
]);

requireTerms("docs/RUNTIME_AND_CLEANUP.md", [
  "simulate:local:clean",
  "simulate:clean",
  "evidence:publish",
  "reports/runtime-evidence"
]);

requireTerms("docs/FUNCTIONALITY_MATRIX.md", [
  "Anvil MockUSDC settlement",
  "Base Sepolia smoke test",
  "Mainnet micro-payment",
  "not production x402 infrastructure"
]);

requireTerms("scripts/write-local-evidence.mjs", [
  "run-history/local-anvil",
  "reports/runtime-evidence",
  "sellerDelta",
  "settlementResponse.transaction"
]);

requireTerms("scripts/audit-local-evidence.mjs", [
  "reports/runtime-evidence/LOCAL_ANVIL_DEMO_LOG.md",
  "Receipt status | success",
  "Local facilitator must not be used for mainnet"
]);

requireTerms("scripts/audit-cleanup-safety.mjs", [
  "cleanup safety audit",
  "unpaidStatus = first.status",
  "simulate:clean:dry-run"
]);

requireTerms("scripts/clean-generated.mjs", [
  "run-history",
  "reports/runtime-evidence",
  "contracts/out",
  "withDeps",
  'relative.endsWith("/node_modules")',
  'relative === ".pnpm-store"'
]);

requireTerms("scripts/audit-clean-state.mjs", [
  "clean-state audit",
  "run-history",
  "generated artifact should be cleaned"
]);

if (errors.length) {
  console.error(`sensitive functionality audit failed:\n${errors.map((e) => `- ${e}`).join("\n")}`);
  process.exit(1);
}
console.log("sensitive functionality audit ok: critical guard/test/doc/cleanup markers are present");
