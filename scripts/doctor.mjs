#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const requiredFiles = [
  "package.json",
  "pnpm-workspace.yaml",
  ".env.example",
  ".env.testnet.example",
  ".env.mainnet.example",
  ".gitignore",
  "README.md",
  "SECURITY.md",
  "CHANGELOG.md",
  "LICENSE",
  "contracts/src/MockUSDC.sol",
  "contracts/test/MockUSDC.t.sol",
  "apps/api/src/app.ts",
  "apps/facilitator/src/index.ts",
  "apps/agent/src/demo.ts",
  "apps/agent/src/demoAnvil.ts",
  "packages/facilitator/src/verifyPayment.ts",
  "packages/facilitator/src/localFacilitator.ts",
  "packages/facilitator/src/onchainMockUsdcFacilitator.ts",
  "packages/shared/src/headers.ts",
  "packages/shared/src/mockUsdcEip3009.ts",
  "docs/README.md",
  "docs/ARCHITECTURE.md",
  "docs/CRITICAL_NODES.md",
  "docs/RUNTIME_AND_CLEANUP.md",
  "docs/FUNCTIONALITY_MATRIX.md",
  "docs/VALIDATION_REPORT.md",
  "docs/SOURCES.md",
  "reports/summary.md",
  "reports/final-audit.md",
  "reports/readiness-decision.md",
  "evals/payment-flow-cases.jsonl",
  "evals/payment-flow-heldout.jsonl",
  "scripts/simulate-local-cycle.mjs",
  "scripts/clean-generated.mjs",
  "scripts/audit-clean-state.mjs",
  "scripts/audit-run-history.mjs",
  "scripts/final-local-gate.mjs"
];

const errors = [];
for (const file of requiredFiles) {
  if (!existsSync(path.join(root, file))) errors.push(`missing required file: ${file}`);
}

for (const file of ["package.json", "apps/agent/package.json", "apps/api/package.json", "apps/facilitator/package.json", "apps/facilitator/package.json", "packages/shared/package.json", "packages/facilitator/package.json"]) {
  try {
    JSON.parse(readFileSync(path.join(root, file), "utf8"));
  } catch (error) {
    errors.push(`invalid JSON: ${file}: ${error.message}`);
  }
}

const read = (file) => readFileSync(path.join(root, file), "utf8");
const readme = existsSync(path.join(root, "README.md")) ? read("README.md") : "";
for (const phrase of ["PAYMENT-REQUIRED", "PAYMENT-SIGNATURE", "Anvil", "MockUSDC", "not production", "simulate:local:clean", "simulate:clean"]) {
  if (!readme.includes(phrase)) errors.push(`README should mention: ${phrase}`);
}

const envExample = existsSync(path.join(root, ".env.example")) ? read(".env.example") : "";
for (const key of ["ANVIL_RPC_URL", "DEMO_BUYER_PRIVATE_KEY", "CDP_API_KEY_ID", "CDP_API_KEY_SECRET"]) {
  if (!envExample.includes(key)) errors.push(`.env.example should mention: ${key}`);
}

if (errors.length > 0) {
  console.error("doctor failed:\n" + errors.map((e) => `- ${e}`).join("\n"));
  process.exitCode = 1;
} else {
  console.log("doctor ok: required files, JSON, README markers, and env markers are present");
}
