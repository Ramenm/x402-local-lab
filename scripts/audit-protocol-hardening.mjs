#!/usr/bin/env node
import { readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const errors = [];

function read(rel) {
  return readFileSync(path.join(root, rel), "utf8");
}

function requireTerms(rel, terms) {
  const text = read(rel);
  for (const term of terms) {
    if (!text.includes(term)) errors.push(`${rel} missing protocol hardening marker: ${term}`);
  }
}

requireTerms("packages/shared/src/resourceBinding.ts", [
  "canonicalResource",
  "hashResource",
  "hashPaymentRequirement",
  "makeResourceBoundRequirement",
  "resource URL must use http or https",
  "resource URL must not contain credentials",
  "path resource must not be a protocol-relative URL",
  "path resource must not contain whitespace",
  "surrounding whitespace",
  "raw whitespace",
  "path resource must not include a fragment",
  "duplicate query parameter keys",
  "PERCENT_ENCODED_CONTROL_RE",
  "percent-encoded control characters",
  "FORBIDDEN_HTTP_METHODS",
  "resource method is not allowed",
  "SAFE_MIME_TYPE_RE",
  "assertOnlyKnownPaymentRequirementFields",
  "assertOptionalBytes32",
  "assertRequiredBytes32",
  "assertAddressField",
  "assertPositiveSafeIntegerField"
]);

requireTerms("packages/shared/src/eip712.ts", ["resourceHash", "paymentRequirementHash", "EIP155_NETWORK_RE", "isUint256String", "UINT256_MAX"]);

requireTerms("packages/shared/src/base64.ts", ["isCanonicalBase64", "invalid canonical base64"]);

requireTerms("packages/shared/src/mockUsdcEip3009.ts", [
  "TransferWithAuthorization",
  "from",
  "to",
  "splitEip3009Signature",
  "verifyingContract must be a valid EVM address"
]);

requireTerms("packages/facilitator/src/onchainMockUsdcFacilitator.ts", ["normalizeSettlerPrivateKey", "settlerPrivateKey must be a 32-byte hex private key", "settlerPrivateKey must not be the zero private key", "normalizeTimeoutMs", "timeoutMs must be a positive safe integer"]);

requireTerms("packages/facilitator/src/verifyPayment.ts", [
  "requirement resource hash mismatch",
  "requirement payment requirement hash mismatch",
  "resource hash mismatch",
  "payment requirement hash mismatch",
  "payment contains unexpected field",
  "authorization contains unexpected field",
  "payment requirement contains unexpected field",
  "invalid requirement payTo address"
]);

requireTerms("contracts/src/MockUSDC.sol", [
  "TransferWithAuthorization(address from,address to,uint256 value,uint256 validAfter,uint256 validBefore,bytes32 nonce)",
  "uint8 v",
  "bytes32 r",
  "bytes32 s"
]);

requireTerms("apps/facilitator/src/app.ts", ["POST /verify", "POST /settle", "local-x402-facilitator", "asErrorMessage", "maxBodyBytes", "readBoundedUtf8Body", "isJsonContentType", "normalizeSupportedNetworks", "X-Content-Type-Options", "Cache-Control", "request body contains unexpected field", "hasTransferEncoding", "unsupported transfer encoding"]);

requireTerms("Dockerfile", ["pnpm install --frozen-lockfile"]);
requireTerms(".github/workflows/codeql.yml", ["javascript-typescript", "security-extended", "timeout-minutes", "concurrency", "persist-credentials: false"]);
requireTerms(".github/workflows/ci.yml", ["timeout-minutes", "concurrency", "permissions:", "contents: read", "persist-credentials: false"]);
requireTerms(".github/workflows/scorecard.yml", ["ossf/scorecard-action@v2.4.0", "publish_results: true", "results_format: sarif", "github/codeql-action/upload-sarif@v4"]);
requireTerms(".github/dependabot.yml", ["package-ecosystem: \"npm\"", "package-ecosystem: \"github-actions\""]);
requireTerms(".github/workflows/dependency-review.yml", ["actions/dependency-review-action@v4", "fail-on-severity: moderate", "persist-credentials: false", "timeout-minutes", "concurrency"]);
requireTerms("scripts/audit-release-automation.mjs", ["contents: read", "security-extended", "Dependabot", "Dependency Review", "OpenSSF Scorecard", "persist-credentials: false"]);
requireTerms("scripts/audit-dependency-policy.mjs", ["non-pinned dependency specifier", "workspace:*", "exact versions", "pnpm@10.33.2", "minimumReleaseAge: 1440", "blockExoticSubdeps: true"]);
requireTerms("pnpm-workspace.yaml", ["minimumReleaseAge: 1440", "blockExoticSubdeps: true", "engineStrict: true", "allowBuilds:", "esbuild: true"]);

if (errors.length) {
  console.error(`protocol hardening audit failed:\n${errors.map((error) => `- ${error}`).join("\n")}`);
  process.exit(1);
}
console.log("protocol hardening audit ok: strict resource binding, requirement hashes, exact input fields, body limits, pnpm supply-chain policy, release automation, ERC-3009 names, and facilitator API markers are present");
