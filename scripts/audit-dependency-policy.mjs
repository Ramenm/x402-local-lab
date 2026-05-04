#!/usr/bin/env node
import { readFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const packageJsonFiles = [
  "package.json",
  "apps/agent/package.json",
  "apps/api/package.json",
  "apps/facilitator/package.json",
  "packages/shared/package.json",
  "packages/facilitator/package.json"
];
const dependencySections = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"];
const expectedPackageManager = "pnpm@10.33.2";
const errors = [];

function isAllowedSpecifier(specifier) {
  if (specifier === "workspace:*") return true;
  if (/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(specifier)) return true;
  return false;
}

function parseVersion(specifier) {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(specifier);
  if (!match) return undefined;
  return match.slice(1).map((part) => Number(part));
}

function compareVersions(left, right) {
  for (let index = 0; index < 3; index += 1) {
    if (left[index] < right[index]) return -1;
    if (left[index] > right[index]) return 1;
  }
  return 0;
}

function assertMinimumVersion(file, section, name, specifier, minimum, reason) {
  const parsed = parseVersion(specifier);
  if (!parsed || compareVersions(parsed, minimum) < 0) {
    errors.push(`${file} ${section}.${name} must be >= ${minimum.join(".")} (${reason}), got ${specifier}`);
  }
}

const rootPkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
if (rootPkg.packageManager !== expectedPackageManager) {
  errors.push(`package.json packageManager must be ${expectedPackageManager}, got ${rootPkg.packageManager ?? "<missing>"}`);
}

const workspaceText = readFileSync(path.join(root, "pnpm-workspace.yaml"), "utf8");
for (const marker of [
  "minimumReleaseAge: 1440",
  "blockExoticSubdeps: true",
  "engineStrict: true",
  "allowBuilds:",
  "  esbuild: true"
]) {
  if (!workspaceText.includes(marker)) errors.push(`pnpm-workspace.yaml missing supply-chain setting: ${marker}`);
}

for (const file of packageJsonFiles) {
  const pkg = JSON.parse(readFileSync(path.join(root, file), "utf8"));
  for (const section of dependencySections) {
    const deps = pkg[section];
    if (!deps) continue;
    for (const [name, specifier] of Object.entries(deps)) {
      if (typeof specifier !== "string" || !isAllowedSpecifier(specifier)) {
        errors.push(`${file} ${section}.${name} uses non-pinned dependency specifier: ${String(specifier)}`);
        continue;
      }
      if (name === "hono") {
        assertMinimumVersion(file, section, name, specifier, [4, 12, 12], "known Hono security fixes");
      }
      if (name === "@hono/node-server") {
        assertMinimumVersion(file, section, name, specifier, [1, 19, 13], "known @hono/node-server security fixes");
      }
    }
  }
}

if (errors.length) {
  console.error(`dependency policy audit failed:\n${errors.map((error) => `- ${error}`).join("\n")}`);
  process.exit(1);
}

console.log("dependency policy audit ok: package dependencies use exact versions or workspace:* specifiers, pnpm 10 package-manager pin, pnpm supply-chain settings, and Hono security floors are present");
