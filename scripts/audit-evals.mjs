#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const files = ["evals/payment-flow-cases.jsonl", "evals/payment-flow-heldout.jsonl"];
const categories = new Set(["typical", "edge", "adversarial"]);
const errors = [];
const seen = new Set();

function validateCase(item, rel, lineNo) {
  const where = `${rel}:${lineNo}`;
  for (const key of ["id", "category", "target", "setup", "mutation", "expected", "notes"]) {
    if (!(key in item)) errors.push(`${where} missing key ${key}`);
  }
  if (typeof item.id !== "string" || !/^[a-z0-9_:-]+$/.test(item.id)) errors.push(`${where} invalid id`);
  if (seen.has(item.id)) errors.push(`${where} duplicate id ${item.id}`);
  seen.add(item.id);
  if (!categories.has(item.category)) errors.push(`${where} invalid category ${item.category}`);
  if (typeof item.target !== "string" || !item.target.includes(":")) errors.push(`${where} target should be namespace:value`);
  if (typeof item.expected !== "object" || item.expected === null || Array.isArray(item.expected)) errors.push(`${where} expected must be an object`);
}

for (const rel of files) {
  const file = path.join(root, rel);
  if (!existsSync(file)) {
    errors.push(`missing eval file: ${rel}`);
    continue;
  }
  const lines = readFileSync(file, "utf8").split(/\r?\n/).filter((line) => line.trim());
  if (!lines.length) errors.push(`${rel} has no cases`);
  lines.forEach((line, index) => {
    try {
      validateCase(JSON.parse(line), rel, index + 1);
    } catch (error) {
      errors.push(`${rel}:${index + 1} invalid JSON: ${error instanceof Error ? error.message : String(error)}`);
    }
  });
}

const visibleText = readFileSync(path.join(root, "evals/payment-flow-cases.jsonl"), "utf8");
for (const requiredId of ["adversarial_concurrent_same_nonce", "typical_valid_anvil_payment", "edge_malformed_payment_header"]) {
  if (!visibleText.includes(requiredId)) errors.push(`visible evals missing required id: ${requiredId}`);
}

if (errors.length) {
  console.error(`eval audit failed:\n${errors.map((error) => `- ${error}`).join("\n")}`);
  process.exit(1);
}
console.log(`eval audit ok: ${seen.size} cases validated across visible and held-out sets`);
