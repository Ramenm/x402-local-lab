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

function requireMarkers(rel, markers) {
  const text = read(rel);
  for (const marker of markers) {
    if (!text.includes(marker)) errors.push(`${rel} missing marker: ${marker}`);
  }
}

const pkg = JSON.parse(read("package.json") || "{}");
const version = pkg.version || "";

requireMarkers("README.md", [
  `Version: \`${version}\``,
  "Status at a glance",
  "Start here",
  "Optional facilitator service",
  "Full local simulation commands",
  "Optional evidence publishing",
  "Checks",
  "Docker/devcontainer",
  "Release automation",
  "Credentials rule",
  "Publish to GitHub",
  "Troubleshooting",
  "Correct public claim",
  "Docs",
  "not production x402 infrastructure",
  "PAYMENT-REQUIRED",
  "PAYMENT-SIGNATURE",
  "PAYMENT-RESPONSE",
  "pnpm final:local",
  "pnpm release:readiness",
  "pnpm-lock.yaml",
  "docs/PUBLISHING.md",
  "docs/TROUBLESHOOTING.md"
]);

requireMarkers("docs/README.md", [
  "First review path",
  "PUBLISHING.md",
  "TROUBLESHOOTING.md",
  "SOURCES.md",
  "GITHUB_RELEASE_CHECKLIST.md"
]);

requireMarkers("docs/PUBLISHING.md", [
  `Version: \`${version}\``,
  "pnpm install",
  "pnpm final:local",
  "pnpm-lock.yaml",
  `git tag v${version}`,
  "not production x402 infrastructure",
  "Do not publish these claims"
]);

requireMarkers("docs/TROUBLESHOOTING.md", [
  `Version: \`${version}\``,
  "Node >= 20",
  "pnpm-lock.yaml is missing",
  "Foundry or Anvil is missing",
  "Secret scan fails",
  "Package audit fails",
  "Dependency policy audit fails",
  "git:readiness:strict fails",
  "Docker build fails"
]);

requireMarkers("docs/SOURCES.md", [
  "https://docs.x402.org/core-concepts/facilitator",
  "https://docs.cdp.coinbase.com/x402/core-concepts/how-it-works",
  "https://eips.ethereum.org/EIPS/eip-3009",
  "https://docs.github.com/en/repositories/creating-and-managing-repositories/best-practices-for-repositories",
  "https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes",
  "https://pnpm.io/git",
  "https://pnpm.io/supply-chain-security",
  "https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html",
  "https://hono.dev/docs/middleware/builtin/body-limit",
  "https://scorecard.dev/"
]);

requireMarkers("docs/GITHUB_RELEASE_CHECKLIST.md", [
  `Version: \`${version}\``,
  "Documentation checklist",
  "pnpm readme:audit",
  `git tag v${version}`
]);

const readme = read("README.md");
for (const unsupported of [
  "production-ready",
  "mainnet-ready",
  "all checks passed",
  "pnpm final:local passed"
]) {
  let index = readme.indexOf(unsupported);
  while (index !== -1) {
    const context = readme.slice(Math.max(0, index - 120), Math.min(readme.length, index + unsupported.length + 120));
    const negated = /not|no|never|do not|don't|unless|after|requires|should not/i.test(context);
    if (!negated) errors.push(`README may overclaim unsupported status: ${unsupported}`);
    index = readme.indexOf(unsupported, index + unsupported.length);
  }
}

if (errors.length) {
  console.error(`README/docs UX audit failed:\n${errors.map((error) => `- ${error}`).join("\n")}`);
  process.exit(1);
}

console.log("README/docs UX audit ok: GitHub onboarding, publishing, troubleshooting, and source markers are present");
