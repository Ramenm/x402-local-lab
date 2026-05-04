#!/usr/bin/env node
import { spawn } from "node:child_process";

const steps = [
  ["node", ["scripts/preflight.mjs"]],
  ["node", ["scripts/check-lockfile.mjs", "--strict"]],
  ["node", ["scripts/doctor.mjs"]],
  ["node", ["scripts/check-no-secrets.mjs"]],
  ["node", ["scripts/check-versions.mjs"]],
  ["node", ["scripts/check-doc-links.mjs"]],
  ["node", ["scripts/check-english-only.mjs"]],
  ["node", ["scripts/showcase-check.mjs"]],
  ["node", ["scripts/audit-protocol-hardening.mjs"]],
  ["node", ["scripts/audit-docs.mjs"]],
  ["node", ["scripts/audit-readme.mjs"]],
  ["node", ["scripts/audit-sensitive-functionality.mjs"]],
  ["node", ["scripts/audit-bughunt-regressions.mjs"]],
  ["node", ["scripts/audit-release-automation.mjs"]],
  ["node", ["scripts/audit-dependency-policy.mjs"]],
  ["node", ["scripts/audit-evals.mjs"]],
  ["node", ["scripts/audit-package-contents.mjs"]],
  ["node", ["scripts/audit-final-readiness.mjs"]],
  ["node", ["scripts/audit-clean-state.mjs"]],
  ["pnpm", ["typecheck"]],
  ["pnpm", ["test"]],
  ["pnpm", ["contracts:test"]],
  ["pnpm", ["demo:headers"]],
  ["pnpm", ["simulate:local:clean"]],
  ["node", ["scripts/audit-clean-state.mjs"]]
];

function run(command, args) {
  return new Promise((resolve, reject) => {
    console.log(`\n[final:local] ${command} ${args.join(" ")}`);
    const child = spawn(command, args, { stdio: "inherit", shell: process.platform === "win32" });
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${command} ${args.join(" ")} exited with ${code}`))));
    child.on("error", reject);
  });
}

async function main() {
  for (const [command, args] of steps) await run(command, args);
  console.log("\nfinal local gate ok: full local demo passed and generated artifacts were cleaned");
}

main().catch((error) => {
  console.error("\nfinal local gate failed:", error instanceof Error ? error.message : String(error));
  process.exit(1);
});
