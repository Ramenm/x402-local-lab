#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const strictPackageMode = process.argv.includes("--strict-package");
const errors = [];
const maxFileBytes = 2_000_000;

function normalize(rel) {
  return rel.split(path.sep).join("/");
}

function hasSegment(normalized, segment) {
  return normalized.split("/").includes(segment);
}

function generatedDirReason(normalized) {
  if (hasSegment(normalized, ".git")) return "git metadata must not be packaged";
  if (hasSegment(normalized, "node_modules")) return "node_modules must not be packaged";
  if (hasSegment(normalized, ".pnpm-store")) return "pnpm store must not be packaged";
  if (normalized === "contracts/out" || normalized.startsWith("contracts/out/")) return "Forge build output must not be packaged";
  if (normalized === "contracts/cache" || normalized.startsWith("contracts/cache/")) return "Forge cache must not be packaged";
  if (normalized === "contracts/broadcast" || normalized.startsWith("contracts/broadcast/")) return "Forge broadcast artifacts must not be packaged";
  if (normalized === "coverage" || normalized.startsWith("coverage/")) return "coverage output must not be packaged";
  if (normalized === ".simulations" || normalized.startsWith(".simulations/")) return "generated simulation workspace must not be packaged";
  if (normalized === "reports/runtime-evidence" || normalized.startsWith("reports/runtime-evidence/")) return "generated runtime evidence must not be packaged";
  return "";
}

function forbiddenFileReason(normalized) {
  const base = path.basename(normalized);
  if (/^\.env(\.|$)/.test(base) && !normalized.endsWith(".example")) return "private env file must not be packaged";
  if (base === ".npmrc" || base.endsWith(".npmrc")) return "project npm registry credentials/config must not be packaged";
  if (/^run-history\/(local-anvil|testnet|mainnet)\/.*\.json$/.test(normalized)) return "private runtime history JSON must not be packaged";
  if (normalized === "docs/LOCAL_ANVIL_DEMO_LOG.md") return "generated local evidence must not be packaged by default";
  if (normalized.endsWith(".log")) return "logs must not be packaged";
  if (/packages\.applied-caas|artifactory\/api\/npm\/npm-public|NPM_CONFIG_REGISTRY/.test(normalized)) return "environment-specific registry artifact must not be packaged";
  return "";
}

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const rel = path.relative(root, full);
    const normalized = normalize(rel);
    const st = statSync(full);

    const generatedReason = generatedDirReason(normalized);
    if (generatedReason) {
      if (strictPackageMode) errors.push(`${rel}: ${generatedReason}`);
      // In local developer mode, generated dirs are expected after install/build.
      // Skip them so `pnpm final:local` remains usable after dependencies are installed.
      if (st.isDirectory()) continue;
    }

    if (st.isDirectory()) {
      walk(full);
      continue;
    }

    const fileReason = forbiddenFileReason(normalized);
    if (fileReason) errors.push(`${rel}: ${fileReason}`);
    if (st.size > maxFileBytes) errors.push(`${rel}: file is unexpectedly large (${st.size} bytes)`);
    if (st.size <= maxFileBytes && normalized !== "scripts/audit-package-contents.mjs") {
      try {
        const text = readFileSync(full, "utf8");
        if (/packages\.applied-caas|artifactory\/api\/npm\/npm-public|NPM_CONFIG_REGISTRY|_authToken\s*=|_auth\s*=|https?:\/\/[^\s/:]+:[^\s@]+@/.test(text)) {
          errors.push(`${rel}: environment-specific registry credential/config must not be packaged`);
        }
      } catch {
        // binary/non-text files are only checked by size/path.
      }
    }
  }
}

walk(root);

if (errors.length) {
  console.error(`package contents audit failed:\n${errors.map((error) => `- ${error}`).join("\n")}`);
  process.exit(1);
}

console.log(`package contents audit ok: no forbidden private/package artifacts found${strictPackageMode ? " in strict package mode" : ""}`);
