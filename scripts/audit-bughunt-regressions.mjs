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
    if (!text.includes(term)) errors.push(`${rel} missing bughunt marker: ${term}`);
  }
}

requireTerms("packages/shared/src/base64.ts", [
  "DEFAULT_MAX_BASE64_JSON_BYTES",
  "STRICT_BASE64_RE",
  "maxBytes",
  "TextDecoder",
  "invalid base64 JSON payload",
  "value is not JSON-serializable"
]);

requireTerms("packages/shared/test/base64.test.ts", [
  "rejects payloads above maxBytes before JSON parsing",
  "normalizes malformed UTF-8 and JSON errors",
  "rejects values that cannot be serialized as JSON",
  "rejects non-string decode inputs at runtime",
  "1n",
  "circular"
]);

requireTerms("packages/shared/src/eip712.ts", ["assertPositiveSafeChainId", "Invalid EIP-155 chain id"]);
requireTerms("packages/shared/src/mockUsdcEip3009.ts", ["assertPositiveSafeChainId", "verifyingContract must be a valid EVM address"]);
requireTerms("packages/shared/src/resourceBinding.ts", [
  "assertPaymentRequirementInput",
  "assertCanonicalResourceString",
  "MAX_RESOURCE_LENGTH",
  "WHITESPACE_RE",
  "PERCENT_ENCODED_CONTROL_RE",
  "percent-encoded control characters",
  "FORBIDDEN_HTTP_METHODS",
  "resource method is not allowed",
  "assertOptionalBytes32",
  "assertRequiredBytes32",
  "assertAddressField",
  "assertPositiveSafeIntegerField",
  "path resource must not contain whitespace",
  "surrounding whitespace",
  "raw whitespace",
  "path resource must not include a fragment",
  "duplicate query parameter keys",
  "SAFE_MIME_TYPE_RE",
  "assertOnlyKnownPaymentRequirementFields",
  "maxAmountRequired must be a uint256 string",
  "payTo must be a valid address",
  "resourceHash: requirement.resourceHash.toLowerCase()",
  "const resourceHash = expectedResourceHash"
]);

requireTerms("packages/shared/test/eip712.test.ts", [
  "rejects unsafe chain IDs when building EIP-712 domains directly",
  "protocol-relative URL",
  "path resource must not contain whitespace",
  "percent-encoded control characters",
  "resource method is not allowed",
  "surrounding whitespace",
  "resourceHash must be a bytes32",
  "paymentRequirementHash must be a bytes32",
  "rejects invalid payment requirement inputs before hashing",
  "resource must be canonical",
  "maxTimeoutSeconds",
  "normalizes supplied hash casing before returning a payment requirement",
  "rejects malformed canonical payment requirement hash inputs without TypeError leakage",
  "duplicate query parameter keys",
  "mimeType must be a simple media type",
  "unexpected field"
]);

requireTerms("packages/facilitator/src/verifyPayment.ts", ["paymentRequirementFields", "invalid requirement payTo address", "invalid requirement asset address", "makeResourceBoundRequirement(requirement)", "payment contains unexpected field", "authorization contains unexpected field", "paymentPayloadFields"]);
requireTerms("packages/facilitator/src/localFacilitator.ts", [
  "randomUUID",
  "readSnapshotFromDisk",
  "Observe externally persisted keys",
  "const nextSnapshot",
  "this.flush(nextSnapshot)",
  "for (const value of nextSnapshot) this.memory.add(value)",
  "nonce store write failed",
  "MAX_NONCE_STORE_BYTES",
  "Nonce store is too large"
]);
requireTerms("packages/facilitator/src/onchainMockUsdcFacilitator.ts", ["assertPositiveSafeChainId(this.chainId)", "normalizeRpcUrl", "rpcUrl must not contain credentials", "normalizeSettlerPrivateKey", "settlerPrivateKey must be a 32-byte hex private key", "settlerPrivateKey must not be the zero private key", "normalizeTimeoutMs", "timeoutMs must be a positive safe integer"]);
requireTerms("packages/facilitator/test/localFacilitator.test.ts", [
  "observes externally persisted nonce-store keys before answering has",
  "merges existing durable nonce file entries before flushing a new key",
  "does not mark a nonce as used when durable nonce flush fails",
  "returns structured failure when durable nonce recording fails",
  "rejects non-canonical payment requirement resources even when hashes match",
  "rejects unsafe configured onchain facilitator chain IDs",
  "rejects oversized persisted nonce-store files",
  "rejects credentialed RPC URLs for onchain mock facilitators",
  "rejects unsafe onchain facilitator private keys and timeouts",
  "rejects unexpected payment and authorization fields before signature recovery",
  "rejects unexpected payment requirement fields before hashing",
  "rejects malformed payment requirement address fields before requirement hashing"
]);

requireTerms("CHANGELOG.md", ["0.12.1", "Transfer-Encoding", "invalid Content-Length", "concurrency", "timeout-minutes", "OpenSSF Scorecard", "CodeQL", "Dependabot", "Dependency Review", "durable nonce", "BigInt", "onchain facilitator", "PaymentRequirement", "environment", "RPC URL", "hash casing", "content-type", "Agent validates PaymentRequirement", "duplicate query", "unexpected"]);

requireTerms("apps/agent/src/buildPayment.ts", ["makeResourceBoundRequirement", "validatedRequirement"]);
requireTerms("apps/agent/test/buildPayment.test.ts", ["refuses to sign malformed payment requirements", "resourceHash does not match resource"]);
requireTerms("apps/agent/src/demo.ts", ["parsePrivateKeyEnv", "32-byte hex private key", "must not be the zero private key", "parsePortEnv", "^[1-9][0-9]*$", "integer TCP port between 1 and 65535"]);
requireTerms("apps/agent/src/demoAnvil.ts", [
  "parseChainIdEnv",
  "parseLocalHttpUrlEnv",
  "must not contain credentials",
  "parsePrivateKeyEnv",
  "must not be the zero private key",
  "parseAddressEnv",
  "parsePositiveUintEnv",
  "LOCAL_MINT_UNITS must be greater than or equal to LOCAL_PRICE_UNITS",
  "loopback Anvil RPC URL",
  "explicit TCP port",
  "without path, query, or fragment"
]);
requireTerms("apps/facilitator/src/server.ts", ["parsePortEnv", "parseHostEnv", "^[1-9][0-9]*$", "integer TCP port between 1 and 65535"]);
requireTerms("apps/facilitator/src/app.ts", ["normalizeMaxBodyBytes", "maxBodyBytes must be a safe integer", "readBoundedUtf8Body", "isJsonContentType", "unsupported content type", "invalid UTF-8 request body", "Content-Length", "invalid Content-Length", "hasTransferEncoding", "unsupported transfer encoding", "invalid request body"]);
requireTerms("apps/facilitator/test/app.test.ts", ["non-JSON content types", "JSON suffix content types", "malformed UTF-8", "declared JSON bodies above the local safety limit", "actual JSON bodies above the local safety limit", "invalid maxBodyBytes configuration", "Content-Length", "1e3", "Transfer-Encoding", "unsupported transfer encoding"]);
requireTerms("scripts/run-local-anvil-demo.mjs", ["parsePositiveSafeIntegerEnv", "parseRpcUrlEnv", "must use http or https", "must not contain credentials", "loopback Anvil RPC URL", "explicit TCP port", "without path, query, or fragment"]);

requireTerms("scripts/check-no-secrets.mjs", ["isLocalRpcUrl", "possible RPC URL value", "BASE_SEPOLIA_RPC_URL"]);
requireTerms("scripts/audit-release-automation.mjs", ["CodeQL", "Dependabot", "Dependency Review", "OpenSSF Scorecard", "security-extended", "contents: read", "pull_request_target", "write-all", "timeout-minutes", "concurrency", "persist-credentials: false"]);
requireTerms(".github/workflows/codeql.yml", ["javascript-typescript", "security-extended", "github/codeql-action/analyze@v4", "timeout-minutes", "concurrency", "persist-credentials: false"]);
requireTerms(".github/workflows/ci.yml", ["timeout-minutes", "concurrency", "permissions:", "contents: read", "persist-credentials: false"]);
requireTerms(".github/workflows/scorecard.yml", ["ossf/scorecard-action@v2.4.0", "publish_results: true", "results_format: sarif", "github/codeql-action/upload-sarif@v4", "id-token: write", "security-events: write", "persist-credentials: false", "timeout-minutes", "concurrency"]);
requireTerms(".github/dependabot.yml", ["package-ecosystem: \"npm\"", "package-ecosystem: \"github-actions\"", "interval: \"weekly\""]);
requireTerms(".github/workflows/dependency-review.yml", ["actions/dependency-review-action@v4", "fail-on-severity: moderate", "contents: read", "persist-credentials: false", "timeout-minutes", "concurrency"]);

requireTerms("docs/VALIDATION_REPORT.md", ["audit-bughunt-regressions.mjs", "non-string", "exact BigInt arithmetic", "content types", "Agent-side validation", "CodeQL", "Dependabot", "Dependency Review", "unexpected field", "duplicate query", "pnpm 10", "minimumReleaseAge", "pre-hash requirement validation"]);
requireTerms("pnpm-workspace.yaml", ["minimumReleaseAge: 1440", "blockExoticSubdeps: true", "engineStrict: true", "allowBuilds:", "esbuild: true"]);

const nonceStoreSource = read("packages/facilitator/src/localFacilitator.ts");
const flushIndex = nonceStoreSource.indexOf("this.flush(nextSnapshot)");
const memoryAddIndex = nonceStoreSource.indexOf("for (const value of nextSnapshot) this.memory.add(value)", flushIndex);
if (flushIndex === -1 || memoryAddIndex === -1 || flushIndex > memoryAddIndex) {
  errors.push("FileNonceStore.add must flush the next snapshot before mutating in-memory nonce state");
}

if (errors.length) {
  console.error(`bughunt regression audit failed:\n${errors.map((error) => `- ${error}`).join("\n")}`);
  process.exit(1);
}

console.log("bughunt regression audit ok: strict base64/body limits, request-header guards, pre-hash requirement validation, resource whitespace guards, pnpm supply-chain guards, durable nonce failure tests, and domain guards are present");
