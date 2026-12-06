// Geometry probe: the desktop shell's three columns at a set of widths, plus whatever makes a page wider than
// its viewport. Not part of the app build.
// usage: BASE=http://127.0.0.1:5180 node scripts/measure.mjs
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:5180';
const store = readFileSync(process.env.SEED || '/tmp/seeds/male.json', 'utf8');
const widths = (process.env.MW || '1280,1440,1920').split(',').map(Number);

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--lang=ar', '--hide-scrollbars'],
});
const page = await browser.newPage();
await page.evaluateOnNewDocument((v) => {
  localStorage.setItem('luxa.store.v1', v);
  localStorage.setItem('luxa-lang', 'ar');
}, store);

const geo = () =>
  page.evaluate(() => {
    const grid = document.querySelector('main')?.parentElement;
    if (!grid) return null;
    const r = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { x: Math.round(b.x), w: Math.round(b.width) };
    };
    const kids = [...grid.children].map((c) => ({ tag: c.tagName.toLowerCase(), ...r(c) }));
    const cs = getComputedStyle(grid);
    return {
      viewport: window.innerWidth,
      scrollW: document.documentElement.scrollWidth,
      grid: { ...r(grid), cols: cs.gridTemplateColumns, gap: cs.columnGap, maxW: cs.maxWidth, pad: cs.paddingInlineStart },
      kids,
      gutters: kids.length === 3 ? { start: kids[0].x, between: [kids[1].x - (kids[0].x + kids[0].w), kids[2].x - (kids[1].x + kids[1].w)], end: window.innerWidth - (kids[2].x + kids[2].w) } : null,
    };
  });

const wide = () =>
  page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const out = [];
    for (const el of document.querySelectorAll('*')) {
      const b = el.getBoundingClientRect();
      if (b.width === 0 || b.height === 0) continue;
      const overRight = b.right - vw;
      const overLeft = -b.left;
      if (overRight > 0.5 || overLeft > 0.5) {
        out.push({
          tag: el.tagName.toLowerCase(),
          cls: (el.className || '').toString().slice(0, 90),
          over: Math.round(Math.max(overRight, overLeft)),
          w: Math.round(b.width),
        });
      }
    }
    return { vw, scrollW: document.documentElement.scrollWidth, offenders: out.slice(0, 12) };
  });

for (const w of widths) {
  await page.setViewport({ width: w, height: 900 });
  await page.goto(BASE + '/', { waitUntil: 'networkidle2', timeout: 45000 });
  await new Promise((r) => setTimeout(r, 700));
  console.log('HOME ' + w + ' ' + JSON.stringify(await geo()));
}

const guest = await browser.newPage();
await guest.evaluateOnNewDocument(() => {
  localStorage.setItem('luxa.store.v1', '{}');
  localStorage.setItem('luxa-lang', 'ar');
});
const wideOn = (p) => p.evaluate(() => {
  const vw = document.documentElement.clientWidth;
  const out = [];
  for (const el of document.querySelectorAll('*')) {
    const b = el.getBoundingClientRect();
    if (b.width === 0 || b.height === 0) continue;
    const overRight = b.right - vw;
    const overLeft = -b.left;
    if (overRight > 0.5 || overLeft > 0.5) {
      out.push({ tag: el.tagName.toLowerCase(), cls: (el.className || '').toString().slice(0, 90), over: Math.round(Math.max(overRight, overLeft)), w: Math.round(b.width) });
    }
  }
  return { vw, scrollW: document.documentElement.scrollWidth, offenders: out.slice(0, 12) };
});
for (const w of (process.env.OW || '320,390,1024').split(',').map(Number)) {
  await guest.setViewport({ width: w, height: 900 });
  await guest.goto(BASE + '/', { waitUntil: 'networkidle2', timeout: 45000 });
  await new Promise((r) => setTimeout(r, 700));
  console.log('LANDING ' + w + ' ' + JSON.stringify(await wideOn(guest)));
}

await browser.close();
