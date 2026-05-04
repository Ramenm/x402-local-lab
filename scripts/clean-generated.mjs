#!/usr/bin/env node
import { existsSync, lstatSync, readdirSync, rmSync, unlinkSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const withDeps = process.argv.includes("--with-deps");
const dryRun = process.argv.includes("--dry-run");
const removed = [];

function rel(p) {
  return path.relative(root, p).split(path.sep).join("/");
}

function removePath(p) {
  if (!existsSync(p)) return;
  const relative = rel(p);
  if (!relative || relative === "." || relative === ".git" || relative.startsWith(".git/")) {
    throw new Error(`refusing to remove protected path: ${relative}`);
  }
  removed.push(relative);
  if (dryRun) return;
  rmSync(p, { recursive: true, force: true });
}

function removeFileIfExists(p) {
  if (!existsSync(p)) return;
  const relative = rel(p);
  removed.push(relative);
  if (!dryRun) unlinkSync(p);
}

function removeJsonIn(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (entry.endsWith(".json") && lstatSync(full).isFile()) removeFileIfExists(full);
  }
}

function walkForLogsAndDist(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const relative = rel(full);
    if (
      relative === ".git" ||
      relative.startsWith(".git/") ||
      relative === "node_modules" ||
      relative.endsWith("/node_modules") ||
      relative.includes("/node_modules/") ||
      relative === ".pnpm-store" ||
      relative.startsWith(".pnpm-store/")
    ) continue;
    const st = lstatSync(full);
    if (st.isDirectory()) {
      if (entry === "dist") {
        removePath(full);
        continue;
      }
      walkForLogsAndDist(full);
    } else if (entry.endsWith(".log") || entry.startsWith(".tmp") || entry.endsWith(".tmp")) {
      removeFileIfExists(full);
    }
  }
}

for (const dir of ["local-anvil", "testnet", "mainnet"]) {
  removeJsonIn(path.join(root, "run-history", dir));
}

for (const relative of [
  "docs/LOCAL_ANVIL_DEMO_LOG.md",
  "reports/runtime-evidence",
  ".simulations",
  "coverage",
  "contracts/out",
  "contracts/cache",
  "contracts/broadcast"
]) {
  removePath(path.join(root, relative));
}

walkForLogsAndDist(root);

if (withDeps) {
  for (const relative of ["node_modules", ".pnpm-store"]) removePath(path.join(root, relative));
  for (const workspaceDir of ["apps", "packages"]) {
    const base = path.join(root, workspaceDir);
    if (!existsSync(base)) continue;
    for (const entry of readdirSync(base)) removePath(path.join(base, entry, "node_modules"));
  }
}

const verb = dryRun ? "would remove" : "removed";
if (removed.length) {
  console.log(`clean-generated ${verb}:`);
  for (const item of removed.sort()) console.log(`- ${item}`);
} else {
  console.log("clean-generated ok: no generated artifacts found");
}
