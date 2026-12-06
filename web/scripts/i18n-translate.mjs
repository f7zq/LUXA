import { writeFileSync, readFileSync, existsSync } from 'node:fs';

const [, , lang, concurrencyArg] = process.argv;
const apiLang = lang === 'he' ? 'iw' : lang;
const CONC = Number(concurrencyArg || 12);

const mod = await import('/tmp/en.mjs');
const en = mod.en;

const leaves = [];
const walk = (node, path) => {
  if (Array.isArray(node)) {
    node.forEach((v, i) => walk(v, `${path}[${i}]`));
    return;
  }
  if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k);
    return;
  }
  leaves.push([path, node]);
};
walk(en, '');

const cachePath = `/home/sandbox/luxa/web/.i18n-cache/i18n-${lang}.json`;
const cache = existsSync(cachePath) ? JSON.parse(readFileSync(cachePath, 'utf8')) : {};

const keep = (s) =>
  typeof s !== 'string' ||
  s.trim() === '' ||
  /^[\s\d\p{P}\p{S}]+$/u.test(s) ||
  /^LUXA/.test(s) ||
  s === 'LEARN · CONNECT · GROW';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function translate(text) {
  const url =
    'https://clients5.google.com/translate_a/single?client=dict-chrome-ex&sl=en&tl=' +
    apiLang +
    '&dt=t&q=' +
    encodeURIComponent(text);
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
      if (res.status === 429) {
        await sleep(4000 * (attempt + 1));
        continue;
      }
      const data = await res.json();
      const out = (data?.[0] ?? []).map((seg) => seg?.[0] ?? '').join('');
      if (out) return out;
    } catch {
      await sleep(300 * (attempt + 1));
    }
  }
  return null;
}

const todo = leaves.filter(([p, v]) => !keep(v) && cache[p] === undefined);
let done = 0;
let failed = 0;

async function worker() {
  for (;;) {
    const item = todo.shift();
    if (!item) return;
    const [path, value] = item;
    const out = await translate(value);
    if (out === null) failed++;
    else cache[path] = out;
    done++;
    if (done % 100 === 0) {
      writeFileSync(cachePath, JSON.stringify(cache));
      process.stderr.write(`${lang}: ${done}/${done + todo.length} (failed ${failed})\n`);
    }
  }
}

await Promise.all(Array.from({ length: CONC }, worker));
writeFileSync(cachePath, JSON.stringify(cache));
console.log(JSON.stringify({ lang, leaves: leaves.length, translated: Object.keys(cache).length, failed }));
