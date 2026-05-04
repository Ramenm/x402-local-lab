#!/usr/bin/env node
import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const errors = [];

function normalize(rel) {
  return rel.split(path.sep).join("/");
}

function hasSegment(rel, segment) {
  return rel.split("/").includes(segment);
}

function ignored(rel) {
  return hasSegment(rel, ".git") || hasSegment(rel, "node_modules") || hasSegment(rel, ".pnpm-store");
}

function checkPath(rel, reason) {
  if (existsSync(path.join(root, rel))) errors.push(`${rel}: ${reason}`);
}

for (const rel of [
  "docs/LOCAL_ANVIL_DEMO_LOG.md",
  "reports/runtime-evidence",
  ".simulations",
  "coverage",
  "contracts/out",
  "contracts/cache",
  "contracts/broadcast"
]) {
  checkPath(rel, "generated artifact should be cleaned before packaging");
}

function walk(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const rel = normalize(path.relative(root, full));
    if (!rel || ignored(rel)) continue;
    const st = statSync(full);
    if (st.isDirectory()) {
      if (entry === "dist") errors.push(`${rel}: generated dist directory should be cleaned`);
      walk(full);
      continue;
    }
    if (/^run-history\/(local-anvil|testnet|mainnet)\/.*\.json$/.test(rel)) errors.push(`${rel}: runtime history JSON should be cleaned`);
    if (entry.endsWith(".log")) errors.push(`${rel}: log file should be cleaned`);
    if (entry.startsWith(".tmp") || entry.endsWith(".tmp")) errors.push(`${rel}: temp file should be cleaned`);
  }
}

walk(root);

if (errors.length) {
  console.error(`clean-state audit failed:\n${errors.map((error) => `- ${error}`).join("\n")}`);
  process.exit(1);
}

console.log("clean-state audit ok: no generated simulation/build/evidence artifacts found");
