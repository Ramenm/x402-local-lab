#!/usr/bin/env node
import { printStaticReadinessResult, runStaticReadinessChecks } from "./static-readiness-lib.mjs";

const result = runStaticReadinessChecks();
printStaticReadinessResult(result, { label: "showcase check" });
if (result.ok) {
  console.log("Next local runtime gate: pnpm final:local");
}
process.exit(result.ok ? 0 : 1);
