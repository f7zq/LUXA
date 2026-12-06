// Removes cache entries that must never be translated: routes, ids, numbers, media paths and vocabulary pairs.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const { en } = await import('/tmp/en.mjs');
const leaves = [];
const walk = (node, path) => {
  if (Array.isArray(node)) return node.forEach((v, i) => walk(v, `${path}[${i}]`));
  if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k);
    return;
  }
  leaves.push([path, node]);
};
walk(en, '');

export const DATA_PATH = /\.(id|to|href|src|icon|image|img|value|likes|comments|shares|n|w|code|initials|state)$/i;
export const TEXT_PATH = /\.(word|gloss|phonetic|translation|meaning)$/i;

export function translatable(path, value) {
  if (typeof value !== 'string') return false;
  const s = value;
  if (s.trim() === '') return false;
  if (/^[\s\d\p{P}\p{S}]+$/u.test(s)) return false;
  if (/^[/#]/.test(s) || /^https?:/i.test(s)) return false;
  if (/^LUXA/.test(s) || s === 'LEARN · CONNECT · GROW') return false;
  if (DATA_PATH.test(path)) return false;
  if (TEXT_PATH.test(path)) return false;
  return true;
}

const byPath = new Map(leaves);
let removed = 0;
for (const file of readdirSync('.i18n-cache')) {
  const full = `.i18n-cache/${file}`;
  const cache = JSON.parse(readFileSync(full, 'utf8'));
  for (const key of Object.keys(cache)) {
    const value = byPath.get(key);
    if (!translatable(key, value)) {
      delete cache[key];
      removed++;
    }
  }
  writeFileSync(full, JSON.stringify(cache));
}
console.log(JSON.stringify({ removed, cacheFiles: readdirSync('.i18n-cache').length }));
