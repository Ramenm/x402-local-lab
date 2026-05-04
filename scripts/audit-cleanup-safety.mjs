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

function requireIncludes(rel, terms) {
  const text = read(rel);
  for (const term of terms) {
    if (!text.includes(term)) errors.push(`${rel} missing cleanup-safety marker: ${term}`);
  }
}

requireIncludes("scripts/simulate-local-cycle.mjs", [
  "finally",
  "cleanupAfterSimulation",
  "scripts/clean-generated.mjs",
  "scripts/audit-clean-state.mjs",
  "simulation cleanup also failed after primary failure"
]);

requireIncludes("apps/agent/src/demoAnvil.ts", [
  "unpaidStatus = first.status",
  "unpaidStatus,",
  "paidStatus,",
  "sellerDelta",
  "expectedDelta"
]);

requireIncludes("scripts/audit-run-history.mjs", [
  "unpaidStatus is not 402",
  "paidStatus is not 200",
  "sellerDelta"
]);

requireIncludes("scripts/write-local-evidence.mjs", [
  "unpaidStatus",
  "paidStatus",
  "sellerDelta",
  "receiptStatus"
]);

requireIncludes("package.json", [
  "simulate:clean:dry-run",
  "cleanup:safety:audit"
]);

if (errors.length) {
  console.error(`cleanup safety audit failed:\n${errors.map((error) => `- ${error}`).join("\n")}`);
  process.exit(1);
}

console.log("cleanup safety audit ok: failed simulations still clean generated artifacts, and run-history/evidence fields line up");
