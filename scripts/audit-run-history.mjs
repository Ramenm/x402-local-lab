#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const historyDir = path.join(root, "run-history/local-anvil");
const errors = [];

function fail(message) {
  errors.push(message);
}

function latestJson() {
  if (!existsSync(historyDir)) {
    fail("run-history/local-anvil does not exist");
    return null;
  }
  const files = readdirSync(historyDir).filter((file) => file.endsWith(".json")).sort();
  if (!files.length) {
    fail("no local Anvil run-history JSON found");
    return null;
  }
  return path.join(historyDir, files.at(-1));
}

const latest = latestJson();
if (latest) {
  let entry;
  try {
    entry = JSON.parse(readFileSync(latest, "utf8"));
  } catch (error) {
    fail(`cannot parse ${path.relative(root, latest)}: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (entry) {
    const settlement = entry.settlementResponse;
    if (!settlement || settlement.success !== true) fail("settlementResponse.success is not true");
    if (String(entry.unpaidStatus) !== "402") fail(`unpaidStatus is not 402: ${entry.unpaidStatus}`);
    if (String(entry.paidStatus) !== "200") fail(`paidStatus is not 200: ${entry.paidStatus}`);
    if (String(entry.sellerDelta) !== String(entry.expectedDelta)) fail(`sellerDelta ${entry.sellerDelta} != expectedDelta ${entry.expectedDelta}`);
    if (settlement?.receiptStatus !== "success") fail(`receiptStatus is not success: ${settlement?.receiptStatus}`);
    if (typeof settlement?.transaction !== "string" || !settlement.transaction.startsWith("0x")) fail("transaction hash missing");
    for (const forbidden of ["PRIVATE_KEY=", "CDP_API_KEY_SECRET=", "seed phrase", "mnemonic"]) {
      if (JSON.stringify(entry).includes(forbidden)) fail(`run history contains forbidden marker: ${forbidden}`);
    }
  }
}

if (errors.length) {
  console.error(`run-history audit failed:\n${errors.map((error) => `- ${error}`).join("\n")}`);
  process.exit(1);
}
console.log(`run-history audit ok: ${path.relative(root, latest)} proves local Anvil settlement`);
