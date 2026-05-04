#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const strict = process.argv.includes("--strict");
const warnings = [];
const failures = [];

function run(cmd) {
  try {
    return execSync(cmd, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch {
    return null;
  }
}

function requireText(file, phrases) {
  const full = path.join(root, file);
  if (!existsSync(full)) {
    failures.push(`missing ${file}`);
    return;
  }
  const text = readFileSync(full, "utf8");
  for (const phrase of phrases) {
    if (!text.includes(phrase)) failures.push(`${file} is missing required phrase: ${phrase}`);
  }
}

const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
const hasGit = existsSync(path.join(root, ".git"));
const hasLockfile = existsSync(path.join(root, "pnpm-lock.yaml"));

requireText(".gitignore", ["node_modules/", ".env", ".env.*", "contracts/out/", "reports/runtime-evidence/", "run-history/local-anvil/*.json"]);
requireText("CHANGELOG.md", [pkg.version, "slim"]);
requireText("README.md", ["git init", "simulate:clean", "not production", "pnpm-lock.yaml"]);

if (!hasLockfile) {
  const message = "pnpm-lock.yaml is missing; run pnpm install and commit the generated lockfile before publishing.";
  if (strict) failures.push(message);
  else warnings.push(message);
}

console.log(`git readiness for ${pkg.name} v${pkg.version}`);

if (!hasGit) {
  const message = "no .git directory found; this is expected inside the ZIP package. Run git init after unpacking.";
  if (strict) failures.push(message);
  else warnings.push(message);
} else {
  const branch = run("git branch --show-current") || "unknown";
  const status = run("git status --porcelain=v1");
  const remote = run("git remote get-url origin");
  const lastCommit = run("git log -1 --pretty=%h:%s");
  const tag = run(`git tag --list v${pkg.version}`);
  console.log(`branch: ${branch}`);
  console.log(`last commit: ${lastCommit || "none"}`);
  console.log(`origin: ${remote || "missing"}`);
  console.log(`release tag v${pkg.version}: ${tag ? "present" : "missing"}`);
  if (strict && !remote) failures.push("origin remote is missing");
  if (strict && status) failures.push("working tree is not clean");
  if (strict && !tag) failures.push(`release tag v${pkg.version} is missing`);
}

if (warnings.length) console.warn("git readiness warnings:\n" + warnings.map((w) => `- ${w}`).join("\n"));
if (failures.length) {
  console.error("git readiness failed:\n" + failures.map((f) => `- ${f}`).join("\n"));
  process.exit(1);
}
console.log("git readiness ok");
