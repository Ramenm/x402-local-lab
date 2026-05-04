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

function requireTerms(rel, terms) {
  const text = read(rel);
  for (const term of terms) {
    if (!text.includes(term)) errors.push(`${rel} missing release automation marker: ${term}`);
  }
}

requireTerms(".github/workflows/ci.yml", [
  "permissions:",
  "contents: read",
  "concurrency:",
  "timeout-minutes:",
  "check-lockfile.mjs --strict",
  "pnpm install --frozen-lockfile",
  "audit-release-automation.mjs",
  "audit-dependency-policy.mjs",
  "persist-credentials: false"
]);

requireTerms(".github/workflows/codeql.yml", [
  "concurrency:",
  "timeout-minutes:",
  "github/codeql-action/init@v4",
  "github/codeql-action/analyze@v4",
  "javascript-typescript",
  "security-extended",
  "security-events: write",
  "contents: read",
  "persist-credentials: false"
]);

requireTerms(".github/dependabot.yml", [
  "package-ecosystem: \"npm\"",
  "package-ecosystem: \"github-actions\"",
  "interval: \"weekly\""
]);

requireTerms(".github/workflows/dependency-review.yml", [
  "actions/dependency-review-action@v4",
  "fail-on-severity: moderate",
  "permissions:",
  "contents: read",
  "persist-credentials: false",
  "timeout-minutes:",
  "concurrency:"
]);

requireTerms(".github/workflows/scorecard.yml", [
  "ossf/scorecard-action@v2.4.0",
  "publish_results: true",
  "results_format: sarif",
  "github/codeql-action/upload-sarif@v4",
  "security-events: write",
  "id-token: write",
  "contents: read",
  "persist-credentials: false",
  "timeout-minutes:",
  "concurrency:"
]);

requireTerms("package.json", ["release:automation:audit", "dependency:policy:audit", "audit-release-automation.mjs", "audit-dependency-policy.mjs", "pnpm@10.33.2"]);
requireTerms("pnpm-workspace.yaml", ["minimumReleaseAge: 1440", "blockExoticSubdeps: true", "engineStrict: true", "allowBuilds:", "esbuild: true"]);
requireTerms("docs/GITHUB_RELEASE_CHECKLIST.md", ["CodeQL", "Dependabot", "Dependency Review", "OpenSSF Scorecard", "permissions: contents: read"]);
requireTerms("SECURITY.md", ["CodeQL", "Dependabot", "Dependency Review", "OpenSSF Scorecard"]);

function assertWorkflowSafety(rel) {
  const text = read(rel);
  if (/pull_request_target\s*:/.test(text)) errors.push(`${rel} must not use pull_request_target for this untrusted public repo`);
  if (/permissions\s*:\s*write-all/.test(text)) errors.push(`${rel} must not request write-all token permissions`);
  if (/\$\{\{\s*secrets\./.test(text)) errors.push(`${rel} must not reference repository secrets in default public validation workflows`);
  if (/uses:\s*[^\s@]+@(main|master|latest)\b/.test(text)) errors.push(`${rel} must not use floating branch/latest GitHub Action refs`);
  if (/run:\s*.*\$\{\{\s*github\.event\./.test(text)) errors.push(`${rel} must not interpolate github.event data directly into run steps`);
  if (!/timeout-minutes\s*:/.test(text)) errors.push(`${rel} must set job-level timeout-minutes`);
  if (!/concurrency\s*:/.test(text)) errors.push(`${rel} must set workflow concurrency`);
}

assertWorkflowSafety(".github/workflows/ci.yml");
assertWorkflowSafety(".github/workflows/codeql.yml");
assertWorkflowSafety(".github/workflows/scorecard.yml");
assertWorkflowSafety(".github/workflows/dependency-review.yml");

if (errors.length) {
  console.error(`release automation audit failed:\n${errors.map((error) => `- ${error}`).join("\n")}`);
  process.exit(1);
}

console.log("release automation audit ok: least-privilege CI, workflow safety guards, CodeQL, Dependabot, Dependency Review, OpenSSF Scorecard, pnpm 10 supply-chain policy, and dependency policy markers are present");
