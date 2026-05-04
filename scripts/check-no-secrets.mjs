#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const ignoredDirs = new Set(["node_modules", ".git", "contracts/out", "contracts/cache", "contracts/broadcast", "coverage", ".pnpm-store"]);
const allowedDemoPrivateKeys = new Set([
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80",
  "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
  "0x5de4111a634dc4a7b2e7f9b7d2b6a8869320ab88055a8d9b247a130bd738e2c8"
]);

const textExtensions = new Set([".ts", ".js", ".mjs", ".json", ".md", ".sol", ".toml", ".yaml", ".yml", ".example", ".local", ""]);
const placeholderRe = /<|>|CHANGE_ME|PLACEHOLDER|example|demo|not-real|\.\.\./i;
const findings = [];

function shouldScanFile(file) {
  const base = path.basename(file);
  const ext = path.extname(file);
  return base === ".env" || base.startsWith(".env.") || base === ".npmrc" || base.endsWith(".npmrc") || textExtensions.has(ext);
}

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const rel = path.relative(root, full);
    const normalized = rel.split(path.sep).join("/");
    const parts = rel.split(path.sep);
    if (parts.includes("node_modules") || parts.includes(".git") || parts.includes(".pnpm-store")) continue;
    if ([...ignoredDirs].some((ignored) => normalized === ignored || normalized.startsWith(`${ignored}/`))) continue;
    const st = statSync(full);
    if (st.isDirectory()) walk(full);
    else scan(full);
  }
}

function nonPlaceholder(value) {
  const trimmed = value.trim();
  return trimmed.length > 0 && !placeholderRe.test(trimmed);
}

function isLocalRpcUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    return ["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname);
  } catch {
    return false;
  }
}

function scan(file) {
  if (!shouldScanFile(file)) return;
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

  for (const [name, pattern] of [
    ["CDP secret", /^CDP_API_KEY_SECRET[ \t]*=[ \t]*(.*)$/gm],
    ["CDP key id", /^CDP_API_KEY_ID[ \t]*=[ \t]*(.*)$/gm],
    ["RPC URL", /^(BASE_SEPOLIA_RPC_URL|MAINNET_RPC_URL|ANVIL_RPC_URL)[ \t]*=[ \t]*(.*)$/gm]
  ]) {
    for (const match of text.matchAll(pattern)) {
      const value = (match[2] ?? match[1] ?? "").trim();
      if (!nonPlaceholder(value)) continue;
      if (name === "RPC URL") {
        if (!isLocalRpcUrl(value)) findings.push(`${rel}: possible RPC URL value`);
        continue;
      }
      if (/api[_-]?key|secret|token|password|@/.test(value)) findings.push(`${rel}: possible ${name} value`);
    }
  }

  if (base === ".npmrc" || base.endsWith(".npmrc")) {
    const sensitiveNpmrcPatterns = [
      /_auth(Token)?\s*=\s*[^\s#]+/i,
      /always-auth\s*=\s*true/i,
      /username\s*=\s*[^\s#]+/i,
      /_password\s*=\s*[^\s#]+/i,
      /https?:\/\/[^\s/:]+:[^\s@]+@/i
    ];
    for (const pattern of sensitiveNpmrcPatterns) {
      const match = text.match(pattern);
      if (match && nonPlaceholder(match[0])) findings.push(`${rel}: possible npm registry credential or auth setting`);
    }
  }
}

walk(root);

if (findings.length > 0) {
  console.error("secret check failed:\n" + findings.map((f) => `- ${f}`).join("\n"));
  process.exitCode = 1;
} else {
  console.log("secret check ok: no non-demo private keys, CDP secrets, or npm registry credentials found");
}
