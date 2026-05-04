#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const errors = [];
const mdFiles = [];

function hasPathSegment(rel, segment) {
  return rel.split(path.sep).includes(segment);
}

function shouldIgnore(rel) {
  return hasPathSegment(rel, "node_modules") || hasPathSegment(rel, ".git") || hasPathSegment(rel, ".pnpm-store");
}

function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const rel = path.relative(root, full);
    if (shouldIgnore(rel)) continue;
    const st = statSync(full);
    if (st.isDirectory()) walk(full);
    else if (full.endsWith(".md")) mdFiles.push(full);
  }
}

function normalizeTarget(baseFile, raw) {
  const noHash = raw.split("#")[0];
  if (!noHash || /^https?:\/\//i.test(noHash) || /^mailto:/i.test(noHash)) return null;
  const decoded = decodeURIComponent(noHash);
  return path.normalize(path.join(path.dirname(baseFile), decoded));
}

walk(root);
for (const file of mdFiles) {
  const text = readFileSync(file, "utf8");
  const linkPattern = /(?<!!)(?:\[[^\]]*\]\(([^)]+)\))/g;
  for (const match of text.matchAll(linkPattern)) {
    const raw = match[1]?.trim();
    if (!raw) continue;
    const target = normalizeTarget(file, raw);
    if (target && !existsSync(target)) {
      errors.push(`${path.relative(root, file)} -> missing local link: ${raw}`);
    }
  }
}

if (errors.length) {
  console.error(`doc link check failed:\n${errors.map((e) => `- ${e}`).join("\n")}`);
  process.exit(1);
}
console.log(`doc link check ok: ${mdFiles.length} markdown files scanned`);
