import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const defaultRoot = process.cwd();

const requiredFiles = [
  "README.md",
  "SECURITY.md",
  "CHANGELOG.md",
  "LICENSE",
  ".env.example",
  ".env.testnet.example",
  ".env.mainnet.example",
  ".gitignore",
  "package.json",
  "pnpm-workspace.yaml",
  "contracts/src/MockUSDC.sol",
  "contracts/test/MockUSDC.t.sol",
  "apps/api/src/app.ts",
  "apps/facilitator/src/index.ts",
  "apps/agent/src/demo.ts",
  "apps/agent/src/demoAnvil.ts",
  "packages/shared/src/headers.ts",
  "packages/shared/src/resourceBinding.ts",
  "packages/facilitator/src/verifyPayment.ts",
  "packages/facilitator/src/localFacilitator.ts",
  "packages/facilitator/src/onchainMockUsdcFacilitator.ts",
  "docs/README.md",
  "docs/ARCHITECTURE.md",
  "docs/CRITICAL_NODES.md",
  "docs/RUNTIME_AND_CLEANUP.md",
  "docs/FUNCTIONALITY_MATRIX.md",
  "docs/VALIDATION_REPORT.md",
  "docs/SOURCES.md",
  "docs/LOCAL_ANVIL_DEMO_LOG.template.md",
  "docs/BASE_SEPOLIA_SMOKE_TEST.template.md",
  "docs/REAL_MONEY_SMOKE_TEST.template.md",
  "reports/summary.md",
  "reports/final-audit.md",
  "reports/readiness-decision.md",
  "run-history/README.md",
  "evals/README.md",
  "evals/payment-flow-cases.jsonl",
  "evals/payment-flow-heldout.jsonl",
  "scripts/simulate-local-cycle.mjs",
  "scripts/clean-generated.mjs",
  "scripts/audit-clean-state.mjs",
  "scripts/audit-run-history.mjs",
  "scripts/write-local-evidence.mjs",
  "scripts/audit-local-evidence.mjs",
  "scripts/audit-package-contents.mjs",
  "scripts/final-local-gate.mjs"
];

const packageJsonFiles = [
  "package.json",
  "apps/agent/package.json",
  "apps/api/package.json",
  "apps/facilitator/package.json",
  "packages/shared/package.json",
  "packages/facilitator/package.json"
];

const sourceFiles = [
  "apps/api/src/app.ts",
  "apps/facilitator/src/index.ts",
  "apps/agent/src/buildPayment.ts",
  "packages/shared/src/headers.ts",
  "packages/shared/src/resourceBinding.ts",
  "packages/facilitator/src/verifyPayment.ts",
  "packages/facilitator/src/localFacilitator.ts",
  "packages/facilitator/src/onchainMockUsdcFacilitator.ts"
];

const markerChecks = {
  "README.md": ["not production", "PAYMENT-REQUIRED", "PAYMENT-SIGNATURE", "PAYMENT-RESPONSE", "MockUSDC", "simulate:local:clean", "simulate:clean"],
  "SECURITY.md": ["Never", "mainnet", "local facilitator"],
  ".gitignore": ["reports/runtime-evidence/", "docs/LOCAL_ANVIL_DEMO_LOG.md", "run-history/local-anvil/*.json", "contracts/out/", ".env.*"],
  "packages/facilitator/src/verifyPayment.ts": [
    "payment.payload.authorization must be an object",
    "authorization field(s) must be strings",
    "authorization not yet valid",
    "authorization expired",
    "amount must be greater than zero",
    "validity window exceeds requirement timeout",
    "authorization already used"
  ],
  "packages/facilitator/src/localFacilitator.ts": ["inFlightNonces", "authorization settlement already in flight"],
  "packages/facilitator/src/onchainMockUsdcFacilitator.ts": ["inFlightNonces", "authorization settlement already in flight", "waitForTransactionReceipt"],
  "contracts/src/MockUSDC.sol": ["zero amount", "authorization not yet valid", "authorization expired", "authorization already used", "bad signature s", "TransferWithAuthorization(address from,address to,uint256 value,uint256 validAfter,uint256 validBefore,bytes32 nonce)"],
  "docs/CRITICAL_NODES.md": ["Replay", "Private keys", "Wrong network", "Settlement", "Generated evidence"],
  "docs/RUNTIME_AND_CLEANUP.md": ["simulate:local:clean", "simulate:clean", "evidence:publish", "clean-state"],
  "docs/FUNCTIONALITY_MATRIX.md": ["Functionality matrix", "Anvil MockUSDC settlement", "Production x402 SDK", "not production x402 infrastructure"],
  "reports/summary.md": ["simulate:local:clean", "final:local"],
  "reports/readiness-decision.md": ["Decision", "generated artifacts are cleaned", "final:local"],
  "evals/README.md": ["payment-flow-cases.jsonl", "payment-flow-heldout.jsonl", "pnpm evals:audit"],
  "apps/facilitator/src/app.ts": ["POST /verify", "POST /settle", "local-x402-facilitator"],
  "packages/shared/src/resourceBinding.ts": ["canonicalResource", "hashResource", "hashPaymentRequirement", "makeResourceBoundRequirement"],
  "scripts/clean-generated.mjs": ["run-history", "reports/runtime-evidence", "contracts/out", "clean-generated"],
  "scripts/audit-clean-state.mjs": ["clean-state audit", "run-history", "docs/LOCAL_ANVIL_DEMO_LOG.md"],
  "scripts/simulate-local-cycle.mjs": ["demo:full", "audit-run-history", "clean"],
  "scripts/final-local-gate.mjs": ["simulate:local:clean", "audit-clean-state"]
};

function read(root, file) {
  return readFileSync(path.join(root, file), "utf8");
}

function exists(root, file) {
  return existsSync(path.join(root, file));
}

function shouldIgnore(rel) {
  const parts = rel.split(path.sep);
  if (parts.includes("node_modules") || parts.includes(".git") || parts.includes(".pnpm-store")) return true;
  const normalized = rel.split(path.sep).join("/");
  return normalized === "contracts/out" || normalized.startsWith("contracts/out/") ||
    normalized === "contracts/cache" || normalized.startsWith("contracts/cache/") ||
    normalized === "contracts/broadcast" || normalized.startsWith("contracts/broadcast/") ||
    normalized === "coverage" || normalized.startsWith("coverage/") ||
    normalized === "reports/runtime-evidence" || normalized.startsWith("reports/runtime-evidence/");
}

function walkFiles(root) {
  const files = [];
  function walk(dir) {
    for (const entry of readdirSync(dir)) {
      const full = path.join(dir, entry);
      const rel = path.relative(root, full);
      if (shouldIgnore(rel)) continue;
      const st = statSync(full);
      if (st.isDirectory()) walk(full);
      else files.push(full);
    }
  }
  walk(root);
  return files;
}

function checkMarkdownLinks(root) {
  const errors = [];
  for (const file of walkFiles(root).filter((f) => f.endsWith(".md"))) {
    const text = readFileSync(file, "utf8");
    const linkPattern = /(?<!!)(?:\[[^\]]*\]\(([^)]+)\))/g;
    for (const match of text.matchAll(linkPattern)) {
      const raw = match[1]?.trim();
      if (!raw || /^https?:\/\//i.test(raw) || /^mailto:/i.test(raw)) continue;
      const noHash = raw.split("#")[0];
      if (!noHash) continue;
      const target = path.normalize(path.join(path.dirname(file), decodeURIComponent(noHash)));
      if (!existsSync(target)) errors.push(`${path.relative(root, file)} has broken local link: ${raw}`);
    }
  }
  return errors;
}

function scanSecrets(root) {
  const allowedDemoPrivateKeys = new Set([
    "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
    "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
    "0x5de4111a634dc4a7b2e7f9b7d2b6a8869320ab88055a8d9b247a130bd738e2c8"
  ]);
  const textExtensions = new Set([".ts", ".js", ".mjs", ".json", ".md", ".sol", ".toml", ".yaml", ".yml", ".example", ".local", ""]);
  const findings = [];

  function shouldScanFile(file) {
    const base = path.basename(file);
    const ext = path.extname(file);
    return base === ".env" || base.startsWith(".env.") || base === ".npmrc" || base.endsWith(".npmrc") || textExtensions.has(ext);
  }

  for (const file of walkFiles(root)) {
    if (!shouldScanFile(file)) continue;
    const text = readFileSync(file, "utf8");
    const rel = path.relative(root, file);
    const base = path.basename(file);

    const privateKeyMatches = [...text.matchAll(/0x[a-fA-F0-9]{64}/g)];
    for (const match of privateKeyMatches) {
      const key = match[0];
      const start = Math.max(0, match.index - 120);
      const end = Math.min(text.length, match.index + key.length + 120);
      const context = text.slice(start, end);
      const looksLikeKeyContext = /PRIVATE_KEY|privateKey|private key|pk|buyer|deployer|settler|seller/i.test(context);
      const looksLikeNonceContext = /nonce|bytes32|hash|digest|signature|keccak/i.test(context);
      if (!looksLikeKeyContext || looksLikeNonceContext) continue;
      if (!allowedDemoPrivateKeys.has(key.toLowerCase())) findings.push(`${rel}: possible private key ${key.slice(0, 10)}...`);
    }

    for (const envName of ["CDP_API_KEY_ID", "CDP_API_KEY_SECRET", "MAINNET_BUYER_PRIVATE_KEY", "BASE_SEPOLIA_BUYER_PRIVATE_KEY"]) {
      const pattern = new RegExp(`^${envName}[ \\t]*=[ \\t]*(.*)$`, "gm");
      for (const match of text.matchAll(pattern)) {
        const value = match[1]?.trim() ?? "";
        if (!value) continue;
        if (!value.includes("<") && !value.includes("CHANGE_ME") && !value.includes("PLACEHOLDER") && !value.includes("...")) {
          findings.push(`${rel}: possible ${envName} value`);
        }
      }
    }

    if (base === ".npmrc" || base.endsWith(".npmrc")) {
      for (const pattern of [/_auth(Token)?\s*=\s*[^\s#]+/i, /always-auth\s*=\s*true/i, /username\s*=\s*[^\s#]+/i, /_password\s*=\s*[^\s#]+/i, /https?:\/\/[^\s/:]+:[^\s@]+@/i]) {
        if (pattern.test(text)) findings.push(`${rel}: possible npm registry credential or auth setting`);
      }
    }
  }
  return findings;
}

export function runStaticReadinessChecks({ root = defaultRoot, full = false } = {}) {
  const errors = [];
  const notes = [];

  for (const file of requiredFiles) {
    if (!exists(root, file)) errors.push(`missing required file: ${file}`);
  }

  let rootVersion = "";
  for (const file of packageJsonFiles) {
    try {
      const parsed = JSON.parse(read(root, file));
      if (file === "package.json") rootVersion = parsed.version;
      if (rootVersion && parsed.version !== rootVersion) errors.push(`version mismatch: ${file} has ${parsed.version}, root has ${rootVersion}`);
    } catch (error) {
      errors.push(`invalid JSON: ${file}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  const readme = exists(root, "README.md") ? read(root, "README.md") : "";
  for (const phrase of ["PAYMENT-REQUIRED", "PAYMENT-SIGNATURE", "Anvil", "MockUSDC", "not production", "simulate:local:clean"]) {
    if (!readme.includes(phrase)) errors.push(`README should mention: ${phrase}`);
  }
  if (rootVersion && !readme.includes(rootVersion)) errors.push(`README should mention current version: ${rootVersion}`);

  const envExample = exists(root, ".env.example") ? read(root, ".env.example") : "";
  for (const key of ["ANVIL_RPC_URL", "DEMO_BUYER_PRIVATE_KEY", "CDP_API_KEY_ID", "CDP_API_KEY_SECRET"]) {
    if (!envExample.includes(key)) errors.push(`.env.example should mention: ${key}`);
  }

  for (const file of sourceFiles) {
    if (!exists(root, file)) continue;
    if (/X-PAYMENT/.test(read(root, file))) errors.push(`legacy X-PAYMENT header found in source: ${file}`);
  }

  for (const [file, terms] of Object.entries(markerChecks)) {
    if (!exists(root, file)) continue;
    const text = read(root, file);
    for (const term of terms) {
      if (!text.includes(term)) errors.push(`${file} should contain marker: ${term}`);
    }
  }

  errors.push(...checkMarkdownLinks(root));
  for (const finding of scanSecrets(root)) errors.push(`secret scan: ${finding}`);

  if (full) {
    const commands = [
      ["pnpm", ["typecheck"]],
      ["pnpm", ["test"]],
      ["pnpm", ["contracts:test"]]
    ];
    for (const [cmd, args] of commands) {
      const result = spawnSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32" });
      if (result.status !== 0) errors.push(`command failed: ${cmd} ${args.join(" ")}`);
    }
  }

  if (!errors.length) {
    notes.push("required files present");
    notes.push("package JSON parses and workspace versions match");
    notes.push("README/env markers present");
    notes.push("no legacy X-PAYMENT source usage");
    notes.push("markdown local links and secret scan passed");
    notes.push("simulation cleanup scripts are present");
  }

  return { ok: errors.length === 0, errors, notes };
}

export function printStaticReadinessResult(result, { full = false, label = "showcase gate" } = {}) {
  if (!result.ok) {
    console.error(`${label} failed:\n${result.errors.map((error) => `- ${error}`).join("\n")}`);
    return;
  }
  console.log(
    full
      ? `${label} ok: static markers, secret scan, markdown links, versions, and full commands passed`
      : `${label} ok: structure, docs, header names, cleanup scripts, versions, markdown links, and secret scan passed`
  );
}
