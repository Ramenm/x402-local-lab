#!/usr/bin/env node
import { printStaticReadinessResult, runStaticReadinessChecks } from "./static-readiness-lib.mjs";

const full = process.argv.includes("--full");
const result = runStaticReadinessChecks({ full });
printStaticReadinessResult(result, { full, label: "showcase gate" });
process.exit(result.ok ? 0 : 1);
