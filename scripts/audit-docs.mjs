#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const errors = [];
const warnings = [];

function shouldIgnore(rel) {
  const parts = rel.split(path.sep);
  if (parts.includes("node_modules") || parts.includes(".git") || parts.includes(".pnpm-store")) return true;
  const normalized = rel.split(path.sep).join("/");
  return normalized === "contracts/out" || normalized.startsWith("contracts/out/") ||
    normalized === "contracts/cache" || normalized.startsWith("contracts/cache/") ||
    normalized === "contracts/broadcast" || normalized.startsWith("contracts/broadcast/") ||
    normalized === "reports/runtime-evidence" || normalized.startsWith("reports/runtime-evidence/");
}

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const rel = path.relative(root, full);
    if (shouldIgnore(rel)) continue;
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function read(rel) {
  return readFileSync(path.join(root, rel), "utf8");
}

// 1) Local markdown links.
for (const file of walk(root).filter((f) => f.endsWith(".md"))) {
  const text = readFileSync(file, "utf8");
  const matches = text.matchAll(/\[[^\]]*\]\(([^)]+)\)/g);
  for (const match of matches) {
    let target = match[1].trim();
    if (!target || target.startsWith("http://") || target.startsWith("https://") || target.startsWith("mailto:") || target.startsWith("#")) continue;
    target = decodeURIComponent(target.split("#")[0]);
    const resolved = path.resolve(path.dirname(file), target);
    if (!existsSync(resolved)) errors.push(`${path.relative(root, file)} links to missing file: ${target}`);
  }
}

// 2) docs/README should list every docs markdown file except itself.
const docsReadme = existsSync(path.join(root, "docs/README.md")) ? read("docs/README.md") : "";
const docsFiles = readdirSync(path.join(root, "docs")).filter((f) => f.endsWith(".md")).sort();
for (const file of docsFiles.filter((f) => f !== "README.md")) {
  if (!docsReadme.includes(file)) errors.push(`docs/README.md does not list docs/${file}`);
}

// 3) Required slim docs and templates.
for (const rel of [
  "docs/ARCHITECTURE.md",
  "docs/CRITICAL_NODES.md",
  "docs/RUNTIME_AND_CLEANUP.md",
  "docs/FUNCTIONALITY_MATRIX.md",
  "docs/VALIDATION_REPORT.md",
  "docs/SOURCES.md",
  "docs/LOCAL_ANVIL_DEMO_LOG.template.md",
  "docs/BASE_SEPOLIA_SMOKE_TEST.template.md",
  "docs/REAL_MONEY_SMOKE_TEST.template.md",
  "run-history/README.md"
]) {
  if (!existsSync(path.join(root, rel))) errors.push(`missing documentation/template file: ${rel}`);
}

// 4) Critical public wording.
const readme = existsSync(path.join(root, "README.md")) ? read("README.md") : "";
for (const phrase of ["not production", "local-first", "PAYMENT-REQUIRED", "PAYMENT-SIGNATURE", "PAYMENT-RESPONSE", "MockUSDC", "Anvil", "simulate:local:clean", "simulate:clean"]) {
  if (!readme.includes(phrase)) errors.push(`README missing public wording marker: ${phrase}`);
}

// 5) Docs should not overclaim external evidence.
const joinedDocs = docsFiles.map((f) => readFileSync(path.join(root, "docs", f), "utf8")).join("\n");
for (const phrase of ["Base Sepolia completed", "mainnet completed", "production-ready", "mainnet-ready"]) {
  let index = joinedDocs.indexOf(phrase);
  while (index !== -1) {
    const context = joinedDocs.slice(Math.max(0, index - 60), index + phrase.length + 60);
    if (!/not|do not|don't|never|template only|not performed|not production|❌/i.test(context)) warnings.push(`Potential overclaim phrase found: ${phrase}`);
    index = joinedDocs.indexOf(phrase, index + phrase.length);
  }
}

if (errors.length) {
  console.error("docs audit failed:\n" + errors.map((e) => `- ${e}`).join("\n"));
  process.exit(1);
}
console.log(`docs audit ok: ${docsFiles.length} slim docs files checked, links/templates/index verified`);
if (warnings.length) console.warn("docs audit warnings:\n" + warnings.map((w) => `- ${w}`).join("\n"));
