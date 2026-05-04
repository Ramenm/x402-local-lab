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

const pkg = JSON.parse(read("package.json") || "{}");
const version = pkg.version;
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version || "")) errors.push(`invalid package version: ${version}`);

const requiredMarkers = {
  "docs/FUNCTIONALITY_MATRIX.md": [
    "Functionality matrix",
    "HTTP 402 challenge",
    "Anvil MockUSDC settlement",
    "Clean simulation lifecycle",
    "Production x402 SDK",
    "not production x402 infrastructure"
  ],
  "docs/RUNTIME_AND_CLEANUP.md": [
    "simulate:local:clean",
    "simulate:clean",
    "evidence:publish",
    "final:local",
    "leaves no generated simulation artifacts behind"
  ],
  "reports/readiness-decision.md": [
    "Decision",
    "generated artifacts are cleaned",
    "final:local"
  ],
  "docs/VALIDATION_REPORT.md": [
    version,
    "Slim documentation layout",
    "Clean simulation lifecycle scripts added",
    "Full local runtime proof"
  ],
  "README.md": [
    version,
    "pnpm final:local",
    "pnpm release:readiness",
    "pnpm-lock.yaml",
    "simulate:local:clean",
    "not production x402 infrastructure"
  ],
  "scripts/check-lockfile.mjs": [
    "pnpm-lock.yaml is missing",
    "--strict",
    "packageManager",
    "expectedImporters",
    "importers:"
  ],
  ".github/workflows/ci.yml": [
    "check-lockfile.mjs --strict",
    "pnpm install --frozen-lockfile"
  ]
};

for (const [rel, markers] of Object.entries(requiredMarkers)) {
  const text = read(rel);
  for (const marker of markers) {
    if (!text.includes(marker)) errors.push(`${rel} missing marker: ${marker}`);
  }
}

const allDocs = ["README.md", "reports/summary.md", "reports/final-audit.md", "reports/readiness-decision.md", "docs/VALIDATION_REPORT.md", "docs/FUNCTIONALITY_MATRIX.md"]
  .map(read)
  .join("\n");
function hasUnsupportedClaim(text, phrase) {
  let index = text.indexOf(phrase);
  while (index !== -1) {
    const context = text.slice(Math.max(0, index - 100), Math.min(text.length, index + phrase.length + 100));
    const negated = /not|no|never|do not|don't|wrong|forbidden|template only|not performed|requires|only after|not production/i.test(context);
    if (!negated) return true;
    index = text.indexOf(phrase, index + phrase.length);
  }
  return false;
}

for (const forbidden of [
  "production-ready",
  "mainnet-ready",
  "all runtime checks passed",
  "pnpm final:local passed in sandbox",
  "Base Sepolia completed",
  "mainnet completed"
]) {
  if (hasUnsupportedClaim(allDocs, forbidden)) errors.push(`unsupported overclaim marker found: ${forbidden}`);
}

if (errors.length) {
  console.error(`final readiness audit failed:\n${errors.map((error) => `- ${error}`).join("\n")}`);
  process.exit(1);
}

console.log("final readiness audit ok: slim package wording, cleanup lifecycle, and no-overclaim markers passed");
