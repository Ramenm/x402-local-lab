#!/usr/bin/env node
import { spawn } from "node:child_process";

const clean = process.argv.includes("--clean") || process.argv.includes("--ephemeral");

function run(command, args) {
  return new Promise((resolve, reject) => {
    console.log(`\n[simulate] ${command} ${args.join(" ")}`);
    const child = spawn(command, args, { stdio: "inherit", shell: process.platform === "win32" });
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${command} ${args.join(" ")} exited with ${code}`))));
    child.on("error", reject);
  });
}

async function cleanupAfterSimulation() {
  await run("node", ["scripts/clean-generated.mjs"]);
  await run("node", ["scripts/audit-clean-state.mjs"]);
}

async function main() {
  let failed = null;

  try {
    await run("pnpm", ["demo:full"]);
    await run("node", ["scripts/audit-run-history.mjs"]);
  } catch (error) {
    failed = error;
  } finally {
    if (clean) {
      try {
        await cleanupAfterSimulation();
      } catch (cleanupError) {
        const message = cleanupError instanceof Error ? cleanupError.message : String(cleanupError);
        if (failed) {
          console.error(`\nsimulation cleanup also failed after primary failure: ${message}`);
        } else {
          throw cleanupError;
        }
      }
    }
  }

  if (failed) throw failed;

  console.log(
    clean
      ? "\nsimulation ok: full local demo passed and generated artifacts were cleaned"
      : "\nsimulation ok: full local demo passed; run pnpm simulate:clean to remove generated artifacts"
  );
}

main().catch((error) => {
  console.error("\nsimulation failed:", error instanceof Error ? error.message : String(error));
  process.exit(1);
});
