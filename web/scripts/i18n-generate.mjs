// Builds src/locales/<lang>.ts from .i18n-cache/<lang>.json. Keys that are not translated yet are left out,
// and the runtime merges the file over English so nothing renders empty.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const { en } = await import('/tmp/en.mjs');
const leaves = new Map();
const walk = (node, path) => {
  if (Array.isArray(node)) return node.forEach((v, i) => walk(v, `${path}[${i}]`));
  if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k);
    return;
  }
  leaves.set(path, node);
};
walk(en, '');

const DATA_PATH = /\.(id|to|href|src|icon|image|img|value|likes|comments|shares|n|w|code|initials|state)$/i;
const TEXT_PATH = /\.(word|gloss|phonetic|translation|meaning)$/i;
const translatable = (path, value) => {
  if (typeof value !== 'string' || value.trim() === '') return false;
  if (/^[\s\d\p{P}\p{S}]+$/u.test(value)) return false;
  if (/^[/#]/.test(value) || /^https?:/i.test(value)) return false;
  if (/^LUXA/.test(value) || value === 'LEARN · CONNECT · GROW') return false;
  return !DATA_PATH.test(path) && !TEXT_PATH.test(path);
};

const langs = process.argv.slice(2);
const HEAD = {
  fr: 'Français', es: 'Español', de: 'Deutsch', tr: 'Türkçe', ru: 'Русский', zh: '中文',
  it: 'Italiano', pt: 'Português', nl: 'Nederlands', pl: 'Polski', uk: 'Українська', fa: 'فارسی',
  ur: 'اردو', hi: 'हिन्दी', id: 'Bahasa Indonesia', ja: '日本語', ko: '한국어', sv: 'Svenska',
  el: 'Ελληνικά', he: 'עברית',
};

const setPath = (root, path, value) => {
  const parts = [];
  path.replace(/([^.[\]]+)|\[(\d+)\]/g, (_, key, idx) => {
    parts.push(idx !== undefined ? Number(idx) : key);
    return '';
  });
  let node = root;
  for (let i = 0; i < parts.length - 1; i++) {
    const p = parts[i];
    if (node[p] === undefined) node[p] = typeof parts[i + 1] === 'number' ? [] : {};
    node = node[p];
  }
  node[parts[parts.length - 1]] = value;
};

for (const lang of langs) {
  const file = `.i18n-cache/i18n-${lang}.json`;
  if (!existsSync(file)) {
    console.log(`${lang}: no cache`);
    continue;
  }
  const raw = JSON.parse(readFileSync(file, 'utf8'));
  const cache = Object.fromEntries(Object.entries(raw).filter(([path]) => translatable(path, leaves.get(path))));
  const tree = {};
  for (const [path, value] of Object.entries(cache)) setPath(tree, path, value);
  const body = JSON.stringify(tree, null, 2);
  const out = `/* ${HEAD[lang] ?? lang}: dictionary generated from the English source. Keys not listed here fall back to English. */\nexport const ${lang} = ${body};\n`;
  writeFileSync(`src/locales/${lang}.ts`, out);
  console.log(`${lang}: ${Object.keys(cache).length} keys -> src/locales/${lang}.ts`);
}
