import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT = '/tmp/audit1'; mkdirSync(OUT, { recursive: true });
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
for (const r of ['/community/hub', '/games', '/profile', '/']) {
  await page.goto('http://127.0.0.1:5180' + r, { waitUntil: 'networkidle2' });
  await wait(700);
  const info = await page.evaluate(() => ({
    opts: [...document.querySelectorAll('[data-opt]')].map((el) => el.textContent.trim()),
    overflowX: document.documentElement.scrollWidth - innerWidth,
    moreSlot: (() => { const m = document.querySelector('[data-more-slot]'); if (!m) return null; const b = m.getBoundingClientRect(); const card = m.querySelector('.card'); return { y: Math.round(b.y), h: Math.round(b.height), kids: m.children.length, cardY: card ? Math.round(card.getBoundingClientRect().y) : null }; })(),
    firstCardY: (() => { const c = document.querySelector('main .card'); return c ? Math.round(c.getBoundingClientRect().y) : null; })(),
  }));
  console.log(r, JSON.stringify(info));
  await page.screenshot({ path: `${OUT}/${r.replace(/\//g, '_') || 'home'}.png` });
}
await browser.close();
