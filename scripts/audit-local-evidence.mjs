#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const file = path.join(root, "reports/runtime-evidence/LOCAL_ANVIL_DEMO_LOG.md");
const errors = [];

if (!existsSync(file)) {
  errors.push("reports/runtime-evidence/LOCAL_ANVIL_DEMO_LOG.md missing; run pnpm evidence:publish after pnpm simulate:local");
} else {
  const text = readFileSync(file, "utf8");
  for (const marker of [
    "Generated from:",
    "Network | eip155:31337",
    "GET /premium -> 402",
    "MockUSDC.transferWithAuthorization settled on Anvil",
    "GET /premium -> 200",
    "PAYMENT-RESPONSE returned with tx hash",
    "Receipt status | success",
    "Seller delta",
    "Expected delta",
    "No real money was used",
    "Local facilitator must not be used for mainnet"
  ]) {
    if (!text.includes(marker)) errors.push(`LOCAL_ANVIL_DEMO_LOG.md missing marker: ${marker}`);
  }
  for (const forbidden of ["PRIVATE_KEY=", "CDP_API_KEY_SECRET=", "seed phrase", "mnemonic"]) {
    if (text.includes(forbidden)) errors.push(`LOCAL_ANVIL_DEMO_LOG.md contains forbidden secret marker: ${forbidden}`);
  }
}

if (errors.length) {
  console.error(`local evidence audit failed:\n${errors.map((error) => `- ${error}`).join("\n")}`);
  process.exit(1);
}

console.log("local evidence audit ok: sanitized runtime evidence is present in reports/runtime-evidence");
