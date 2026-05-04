#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const errors = [];
const checkedExtensions = new Set([".md", ".mjs", ".js", ".ts", ".json", ".yaml", ".yml", ".toml", ".sol", ".example", ""]);

function ignored(rel) {
  const parts = rel.split(path.sep);
  if (parts.includes("node_modules") || parts.includes(".git") || parts.includes(".pnpm-store")) return true;
  const n = rel.split(path.sep).join("/");
  return n.startsWith("contracts/out/") || n.startsWith("contracts/cache/") || n.startsWith("coverage/");
}

function shouldCheck(file) {
  const base = path.basename(file);
  const ext = path.extname(file);
  return checkedExtensions.has(ext) || base.startsWith(".env") || base.endsWith(".example");
}

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const rel = path.relative(root, full);
    if (ignored(rel)) continue;
    const st = statSync(full);
    if (st.isDirectory()) walk(full);
    else if (shouldCheck(full)) checkFile(full);
  }
}

function checkFile(file) {
  const rel = path.relative(root, file);
  if (/\.ru\.md$/.test(rel)) errors.push(`${rel}: localized Markdown filename suffix is forbidden`);
  let text;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    return;
  }
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    if (/\p{Script=Cyrillic}/u.test(line)) errors.push(`${rel}:${index + 1}: Cyrillic text found`);
  });
}

walk(root);

if (errors.length) {
  console.error(`English-only audit failed:\n${errors.map((e) => `- ${e}`).join("\n")}`);
  process.exit(1);
}

console.log("English-only audit ok: no Cyrillic text or localized Markdown filenames found");
