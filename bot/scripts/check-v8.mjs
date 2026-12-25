#!/usr/bin/env node
/**
 * Static V8-isolate validator for bot/tgcloud/ modules.
 * Fails on: new URL, node:* imports, non-sdk external packages, relative imports
 * missing .js extension, .references()/foreignKey(), setTimeout/setInterval,
 * or hardcoded Telegram/GitHub tokens.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..', 'tgcloud');

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.isFile() && entry.name.endsWith('.js')) out.push(full);
  }
  return out.sort();
}

const files = walk(rootDir);
const violations = [];

for (const file of files) {
  const rel = path.relative(rootDir, file);
  const src = fs.readFileSync(file, 'utf-8');
  const lines = src.split('\n');

  lines.forEach((line, idx) => {
    const n = idx + 1;
    const trimmed = line.trim();
    if (trimmed.startsWith('//')) return;

    if (/\bnew\s+URL\s*\(/.test(line)) {
      violations.push(`${rel}:${n} forbidden "new URL(" (not available in tgcloud V8)`);
    }
    if (/\bsetTimeout\s*\(|\bsetInterval\s*\(/.test(line)) {
      violations.push(`${rel}:${n} forbidden timer API (use tasks.enqueue)`);
    }
    if (/\.references\s*\(|\bforeignKey\s*\(/.test(line)) {
      violations.push(`${rel}:${n} forbidden foreign key declaration in schema`);
    }
    if (/\bfrom\s+['"]node:/.test(line) || /\brequire\s*\(\s*['"]node:/.test(line)) {
      violations.push(`${rel}:${n} forbidden node:* import`);
    }
    if (/\bBuffer\./.test(line)) {
      violations.push(`${rel}:${n} forbidden Node Buffer usage`);
    }
    if (/\bprocess\.env\b/.test(line)) {
      violations.push(`${rel}:${n} forbidden process.env usage (use kv)`);
    }
    if (/\b\d{8,10}:[A-Za-z0-9_-]{30,}\b/.test(line) || /\bgh[pousr]_[A-Za-z0-9]{25,}\b/.test(line) || /\bapp\d+:[A-Za-z0-9_-]{20,}\b/.test(line)) {
      violations.push(`${rel}:${n} possible hardcoded secret token`);
    }

    const importMatches = line.matchAll(/(?:from|import)\s*\(?['"]([^'"]+)['"]\)?/g);
    for (const m of importMatches) {
      const spec = m[1];
      if (spec.startsWith('sdk')) {
        if (!/^sdk(?:\/(?:db|api|fetch|cache|kv|tasks))?$/.test(spec)) {
          violations.push(`${rel}:${n} invalid sdk import "${spec}"`);
        }
      } else if (spec.startsWith('.')) {
        if (!spec.endsWith('.js')) {
          violations.push(`${rel}:${n} relative import missing .js extension: "${spec}"`);
        }
      } else if (!spec.startsWith('http')) {
        violations.push(`${rel}:${n} forbidden external package import "${spec}"`);
      }
    }
  });
}

if (violations.length) {
  console.error(`V8 check FAILED (${violations.length} violation(s)):`);
  for (const v of violations) console.error('  -', v);
  process.exit(1);
}

console.log(`V8 check OK: ${files.length} module(s) validated with 0 violations.`);
