/**
 * LUXA translation parity guard.
 * Checks every Arabic/English dictionary pair, literal t('key') calls, and Arabic-only date formatters.
 * This prevents an English screen from quietly falling back to Arabic or formatting dates in Arabic only.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const src = fileURLToPath(new URL('../src/', import.meta.url));
const errors = [];
const allFiles = [];
function walk(dir) {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, name.name);
    if (name.isDirectory()) walk(path);
    else if (/\.[jt]sx?$/.test(name.name)) allFiles.push(path);
  }
}
walk(src);

function objectBody(source, declaration) {
  const start = source.indexOf(declaration);
  if (start < 0) return null;
  const open = source.indexOf('{', start);
  if (open < 0) return null;
  let depth = 1;
  let quote = null;
  let escaped = false;
  let lineComment = false;
  let blockComment = false;
  for (let i = open + 1; i < source.length; i += 1) {
    const ch = source[i];
    const next = source[i + 1];
    if (lineComment) { if (ch === '\n') lineComment = false; continue; }
    if (blockComment) { if (ch === '*' && next === '/') { blockComment = false; i += 1; } continue; }
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '/' && next === '/') { lineComment = true; i += 1; continue; }
    if (ch === '/' && next === '*') { blockComment = true; i += 1; continue; }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; continue; }
    if (ch === '{') depth += 1;
    if (ch === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(open + 1, i);
    }
  }
  return null;
}

function keysIn(body) {
  if (body === null) return new Set();
  const parts = [];
  let start = 0;
  let depth = 0;
  let quote = null;
  let escaped = false;
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; continue; }
    if (ch === '{' || ch === '[' || ch === '(') depth += 1;
    else if (ch === '}' || ch === ']' || ch === ')') depth -= 1;
    else if (ch === ',' && depth === 0) { parts.push(body.slice(start, i)); start = i + 1; }
  }
  parts.push(body.slice(start));
  const result = new Set();
  for (const part of parts) {
    const match = part.trim().match(/^(?:['"]([^'"]+)['"]|([A-Za-z_$][\w$.-]*))\s*:/);
    if (match) result.add(match[1] ?? match[2]);
  }
  return result;
}

const dictionaries = new Map();
for (const path of allFiles.filter((name) => name.endsWith('strings.ts'))) {
  const source = readFileSync(path, 'utf8');
  const names = [...source.matchAll(/export const (ar\w+|en\w+)\s*:\s*Dict\s*=\s*\{/g)].map((m) => m[1]);
  for (const arName of names.filter((name) => name.startsWith('ar'))) {
    const enName = `en${arName.slice(2)}`;
    if (!names.includes(enName)) {
      errors.push(`${path}: missing ${enName} dictionary for ${arName}.`);
      continue;
    }
    const arKeys = keysIn(objectBody(source, `export const ${arName}`));
    const enKeys = keysIn(objectBody(source, `export const ${enName}`));
    dictionaries.set(arName, arKeys);
    dictionaries.set(enName, enKeys);
    for (const key of [...arKeys].filter((k) => !enKeys.has(k))) errors.push(`${path}: ${enName} is missing "${key}".`);
    for (const key of [...enKeys].filter((k) => !arKeys.has(k))) errors.push(`${path}: ${arName} is missing "${key}".`);
  }
}

const rootI18n = readFileSync(join(src, 'i18n.ts'), 'utf8');
const baseAr = keysIn(objectBody(rootI18n, 'const ar: Dict'));
const baseEn = keysIn(objectBody(rootI18n, 'const en: Dict'));
for (const key of [...baseAr].filter((k) => !baseEn.has(k))) errors.push(`i18n.ts: English base dictionary is missing "${key}".`);
for (const key of [...baseEn].filter((k) => !baseAr.has(k))) errors.push(`i18n.ts: Arabic base dictionary is missing "${key}".`);

const mergedAr = new Set([...baseAr, ...[...dictionaries.entries()].filter(([name]) => name.startsWith('ar')).flatMap(([, keys]) => [...keys])]);
const mergedEn = new Set([...baseEn, ...[...dictionaries.entries()].filter(([name]) => name.startsWith('en')).flatMap(([, keys]) => [...keys])]);
for (const path of allFiles) {
  const source = readFileSync(path, 'utf8');
  for (const match of source.matchAll(/\bt\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    const key = match[1];
    if (!mergedAr.has(key)) errors.push(`${path}: no Arabic translation for t('${key}').`);
    if (!mergedEn.has(key)) errors.push(`${path}: no English translation for t('${key}').`);
  }
  if (!path.endsWith('strings.ts') && !path.endsWith('i18n.ts') && /(?:DateTimeFormat|toLocaleDateString|toLocaleString)\(\s*['"]ar-[A-Za-z-]+['"]/.test(source)) {
    errors.push(`${path}: date formatting is hard-coded to Arabic; use the selected language locale.`);
  }
}

if (errors.length) {
  process.stderr.write(`LUXA translation check failed (${errors.length} issue(s)):\n`);
  for (const error of errors) process.stderr.write(` - ${error}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(`LUXA translation check passed: all paired dictionaries match and every literal t('key') exists in Arabic and English.\n`);
}
