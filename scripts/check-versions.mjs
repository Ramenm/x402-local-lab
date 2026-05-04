#!/usr/bin/env node
import { readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const files = [
  "package.json",
  "apps/api/package.json",
  "apps/agent/package.json",
  "apps/facilitator/package.json",
  "packages/shared/package.json",
  "packages/facilitator/package.json"
];
const errors = [];
const rootPkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
const expected = rootPkg.version;
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(expected)) {
  errors.push(`root package version is not semver-like: ${expected}`);
}
for (const file of files) {
  const pkg = JSON.parse(readFileSync(path.join(root, file), "utf8"));
  if (pkg.version !== expected) errors.push(`${file} version ${pkg.version} != ${expected}`);
}
for (const [file, required] of [
  ["README.md", [expected]],
  ["CHANGELOG.md", [expected]],
  ["docs/ARCHITECTURE.md", [expected]],
  ["docs/FUNCTIONALITY_MATRIX.md", [expected]],
  ["docs/VALIDATION_REPORT.md", [expected]],
  ["reports/summary.md", [expected]],
  ["reports/final-audit.md", [expected]],
  ["reports/readiness-decision.md", [expected]]
]) {
  try {
    const text = readFileSync(path.join(root, file), "utf8");
    for (const phrase of required) {
      if (!text.includes(phrase)) errors.push(`${file} does not mention ${phrase}`);
    }
  } catch {
    errors.push(`missing version-bearing file: ${file}`);
  }
}
if (errors.length) {
  console.error(`version check failed:\n${errors.map((e) => `- ${e}`).join("\n")}`);
  process.exit(1);
}
console.log(`version check ok: ${expected}`);
