#!/usr/bin/env node
import { spawnSync } from "node:child_process";

const checks = [];

function compactOutput(output) {
  const text = String(output || "").trim();
  if (!text) return "not found";
  if (/Error when performing the request|Corepack|corepack|registry\.npmjs\.org|fetch failed/i.test(text)) {
    return "corepack/pnpm activation failed; run: corepack prepare pnpm@10.33.2 --activate";
  }
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const firstUseful = lines.find((line) => !line.startsWith("at ") && !line.includes("corepack.cjs")) ?? lines[0] ?? "not found";
  return firstUseful.length > 160 ? `${firstUseful.slice(0, 157)}...` : firstUseful;
}

function commandVersion(command, args = ["--version"]) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    shell: process.platform === "win32",
    env: {
      ...process.env,
      COREPACK_ENABLE_DOWNLOAD_PROMPT: "0"
    }
  });
  const output = `${result.stdout || ""}${result.stderr || ""}`;
  return { ok: result.status === 0, detail: compactOutput(output) };
}

const nodeMajor = Number(process.versions.node.split(".")[0]);
checks.push({ name: "Node >= 20", ok: nodeMajor >= 20, detail: process.versions.node });
for (const [name, command, args] of [
  ["pnpm", "pnpm", ["--version"]],
  ["forge", "forge", ["--version"]],
  ["anvil", "anvil", ["--version"]]
]) {
  const result = commandVersion(command, args);
  checks.push({ name, ok: result.ok, detail: result.detail });
}

for (const check of checks) console.log(`${check.ok ? "[ok]" : "[missing]"} ${check.name}: ${check.detail}`);
const failed = checks.filter((check) => !check.ok);
if (failed.length) {
  console.error("\npreflight failed: install the missing local tools before running the full demo.");
  console.error("Recommended order: Node 20+, corepack/pnpm, Foundry via foundryup.");
  process.exit(1);
}
console.log("preflight ok: local toolchain is present");
