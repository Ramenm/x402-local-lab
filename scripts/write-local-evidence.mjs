#!/usr/bin/env node
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const historyDir = path.join(root, "run-history/local-anvil");
const outputDir = path.join(root, "reports/runtime-evidence");
const outputFile = path.join(outputDir, "LOCAL_ANVIL_DEMO_LOG.md");

function fail(message) {
  console.error(`local evidence publish failed: ${message}`);
  process.exit(1);
}

function maskAddress(value) {
  if (typeof value !== "string") return "<missing>";
  if (!/^0x[a-fA-F0-9]{40}$/.test(value)) return value;
  return `${value.slice(0, 6)}...${value.slice(-4)}`;
}

function readLatestHistory() {
  if (!existsSync(historyDir)) fail("run-history/local-anvil does not exist; run pnpm simulate:local first");
  const files = readdirSync(historyDir)
    .filter((name) => name.endsWith(".json"))
    .map((name) => path.join(historyDir, name))
    .sort();
  if (!files.length) fail("no local Anvil JSON history found; run pnpm simulate:local first");
  const latest = files.at(-1);
  let entry;
  try {
    entry = JSON.parse(readFileSync(latest, "utf8"));
  } catch (error) {
    fail(`cannot parse ${path.relative(root, latest)}: ${error instanceof Error ? error.message : String(error)}`);
  }
  return { latest, entry };
}

function requireString(entry, key) {
  const value = entry?.[key];
  if (typeof value !== "string" || !value) fail(`history entry missing string field: ${key}`);
  return value;
}

function requireSuccess(entry) {
  const settlement = entry?.settlementResponse;
  if (!settlement || settlement.success !== true) fail("latest history settlementResponse.success is not true");
  if (String(entry.unpaidStatus) !== "402") fail(`latest history unpaidStatus is not 402: ${entry.unpaidStatus}`);
  if (String(entry.paidStatus) !== "200") fail(`latest history paidStatus is not 200: ${entry.paidStatus}`);
  if (String(entry.sellerDelta) !== String(entry.expectedDelta)) {
    fail(`sellerDelta ${entry.sellerDelta} does not match expectedDelta ${entry.expectedDelta}`);
  }
  if (typeof settlement.transaction !== "string" || !settlement.transaction.startsWith("0x")) {
    fail("settlementResponse.transaction is missing or not a transaction hash");
  }
  if (settlement.receiptStatus !== "success") fail(`receiptStatus is not success: ${settlement.receiptStatus}`);
  return settlement;
}

const { latest, entry } = readLatestHistory();
const settlement = requireSuccess(entry);
const date = requireString(entry, "date");
const tokenAddress = requireString(entry, "tokenAddress");
const buyer = requireString(entry, "buyer");
const seller = requireString(entry, "seller");
const priceUnits = requireString(entry, "priceUnits");
const network = `eip155:${entry.chainId}`;

const markdown = `# Local Anvil demo log\n\nGenerated from: \`${path.relative(root, latest)}\`\n\n## Summary\n\n| Field | Value |\n|---|---|\n| Date | ${date} |\n| Mode | local-anvil |\n| Network | ${network} |\n| Endpoint | GET /premium |\n| Amount | ${priceUnits} atomic units |\n| Token | MockUSDC |\n| MockUSDC address | ${tokenAddress} |\n| Buyer address | ${maskAddress(buyer)} |\n| Seller address | ${seller} |\n| Tx hash | ${settlement.transaction} |\n| Receipt status | ${settlement.receiptStatus} |\n| Seller balance before | ${entry.sellerBalanceBefore} |\n| Seller balance after | ${entry.sellerBalanceAfter} |\n| Seller delta | ${entry.sellerDelta} |\n| Expected delta | ${entry.expectedDelta} |\n\n## Flow\n\n\`\`\`txt\nGET /premium -> 402\nPAYMENT-REQUIRED parsed\nbuyer signs LocalPaymentAuthorization\nbuyer signs MockUSDC TransferWithAuthorization\nMockUSDC.transferWithAuthorization settled on Anvil\nGET /premium -> 200\nPAYMENT-RESPONSE returned with tx hash\n\`\`\`\n\n## Safety notes\n\n\`\`\`txt\nNo real money was used.\nNo real private keys were used.\nThis is not production x402 infrastructure.\nLocal facilitator must not be used for mainnet.\n\`\`\`\n`;

mkdirSync(outputDir, { recursive: true });
writeFileSync(outputFile, markdown, "utf8");
console.log(`local evidence published: ${path.relative(root, outputFile)}`);
console.log("This file is ignored by Git by default. Copy or commit intentionally only after reviewing it.");
