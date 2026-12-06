// Builds src/locales/<lang>.ts from .i18n-cache/<lang>.json. Keys that are not translated yet are left out,
// and the runtime merges the file over English so nothing renders empty.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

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
  const cache = JSON.parse(readFileSync(file, 'utf8'));
  const tree = {};
  for (const [path, value] of Object.entries(cache)) setPath(tree, path, value);
  const body = JSON.stringify(tree, null, 2);
  const out = `/* ${HEAD[lang] ?? lang}: dictionary generated from the English source. Keys not listed here fall back to English. */\nexport const ${lang} = ${body};\n`;
  writeFileSync(`src/locales/${lang}.ts`, out);
  console.log(`${lang}: ${Object.keys(cache).length} keys -> src/locales/${lang}.ts`);
}
