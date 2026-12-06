// Verification pass for the QA fixes: measures the gold buttons' real pixels, and captures the states that
// changed so they can be looked at. Not part of the app build.
// usage: node scripts/qa-verify.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const OUT = '/downloads/qa-fix';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const seed = readFileSync(new URL('./qa-seed.json', import.meta.url), 'utf8');
const enSeed = readFileSync('/tmp/seeds/en-acct.json', 'utf8');

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none', '--hide-scrollbars'],
});
const page = await browser.newPage();
const report = { goldButtons: [], unnamed: {}, crops: [], row: null };

async function go(route, { lang = 'ar', theme = 'dark', store = seed, width = 390 } = {}) {
  await page.setViewport({ width, height: 900, deviceScaleFactor: 2 });
  await page.evaluateOnNewDocument(
    (t, l, s) => {
      try {
        localStorage.setItem('luxa-theme', t);
        localStorage.setItem('luxa-lang', l);
        localStorage.setItem('luxa.store.v1', s);
        localStorage.setItem('luxa.consent.terms', JSON.stringify({ at: '2026-12-01T00:00:00Z', version: '2026-12' }));
      } catch {
        /* first document */
      }
    },
    theme,
    lang,
    store,
  );
  await page.goto('http://127.0.0.1:5180' + route, { waitUntil: 'networkidle2', timeout: 30000 });
  await sleep(700);
}

/* A gold-filled control: the class carries the gradient, so the computed background colour is transparent and
   only the rendered pixels say what the text sits on. */
async function measureGold(route, label) {
  await go(route);
  const box = await page.evaluate(() => {
    const all = [...document.querySelectorAll('button, a')].filter((n) => /bg-goldgrad/.test(n.className || ''));
    const el = all.find((n) => {
      const r = n.getBoundingClientRect();
      const st = getComputedStyle(n);
      return r.width >= 40 && r.height >= 20 && st.visibility !== 'hidden' && st.display !== 'none';
    });
    if (!el) return null;
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    const st = getComputedStyle(el);
    return {
      text: (el.textContent || '').trim().slice(0, 40),
      color: st.color,
      backgroundImage: st.backgroundImage.slice(0, 90),
      x: Math.round(r.x),
      y: Math.round(r.y),
      w: Math.round(r.width),
      h: Math.round(r.height),
    };
  });
  if (!box) {
    report.goldButtons.push({ route, label, error: 'no gold control found' });
    return;
  }
  await sleep(200);
  const file = `${OUT}/gold-${label}.png`;
  await page.screenshot({ path: file, clip: { x: box.x, y: box.y, width: box.w, height: box.h } });
  report.goldButtons.push({ route, label, ...box, file });
}

await measureGold('/landing', 'landing-cta');
await measureGold('/admin', 'admin-tab');
await measureGold('/', 'home-cta');

/* The home stories row: it should scroll instead of cutting the last tile off. */
await go('/');
report.row = await page.evaluate(() => {
  const row = [...document.querySelectorAll('div')].find((d) => /overflow-x-auto/.test(d.className || '') && d.querySelector('button'));
  if (!row) return { error: 'row not found' };
  const tiles = [...row.querySelectorAll('button')];
  return {
    overflowX: getComputedStyle(row).overflowX,
    clientWidth: row.clientWidth,
    scrollWidth: row.scrollWidth,
    tiles: tiles.length,
    lastTileText: (tiles[tiles.length - 1].textContent || '').trim(),
    lastTileLeft: Math.round(tiles[tiles.length - 1].getBoundingClientRect().left),
  };
});
await page.screenshot({ path: `${OUT}/home-row-ar.png` });
report.crops.push(`${OUT}/home-row-ar.png`);

/* Emoji panel: every emoji button must carry a name. */
await go('/messages/emoji');
report.unnamed.emoji = await page.evaluate(() => {
  const grid = [...document.querySelectorAll('div.grid')].find((d) => d.querySelectorAll('button').length >= 12);
  if (!grid) return { error: 'picker not found' };
  const btns = [...grid.querySelectorAll('button')];
  return {
    total: btns.length,
    named: btns.filter((b) => (b.getAttribute('aria-label') || '').trim().length > 0).length,
    sample: btns.slice(0, 4).map((b) => b.getAttribute('aria-label')),
  };
});
await page.screenshot({ path: `${OUT}/emoji-panel-ar.png` });
report.crops.push(`${OUT}/emoji-panel-ar.png`);

/* Register step labels at 390, both languages. */
for (const lang of ['ar', 'en']) {
  await go('/register', { lang, store: '{}' });
  const steps = await page.evaluate(() => {
    const ol = document.querySelector('ol');
    if (!ol) return { error: 'steps not found' };
    return [...ol.querySelectorAll('li')].map((li) => {
      const label = li.querySelector(':scope > span:last-child');
      return {
        text: (label.textContent || '').trim(),
        clipped: label.scrollWidth > label.clientWidth + 1,
        w: label.clientWidth,
        scrollW: label.scrollWidth,
      };
    });
  });
  report[`steps-${lang}`] = steps;
  const file = `${OUT}/register-steps-${lang}.png`;
  const ol = await page.$('ol');
  if (ol) await ol.screenshot({ path: file });
  report.crops.push(file);
}

/* English screens with the sample content in English. */
for (const [route, name] of [
  ['/profile', 'profile-en'],
  ['/community/hub', 'hub-en'],
  ['/lesson/new-word', 'newword-en'],
  ['/mistakes', 'mistakes-en'],
]) {
  await go(route, { lang: 'en', store: enSeed });
  const leaks = await page.evaluate(() => {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const out = [];
    let n;
    while ((n = walker.nextNode())) {
      const t = n.textContent.trim();
      if (t.length > 1 && /[\u0600-\u06FF]/.test(t)) out.push(t.slice(0, 50));
    }
    return [...new Set(out)];
  });
  report[`leaks-${name}`] = leaks;
  const file = `${OUT}/${name}.png`;
  await page.screenshot({ path: file });
  report.crops.push(file);
}

writeFileSync(`${OUT}/verify.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1).slice(0, 4000));
await browser.close();
