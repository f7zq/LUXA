import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const base = process.env.BASE || 'http://127.0.0.1:5180';
const OUT = '/tmp/cols'; mkdirSync(OUT, { recursive: true });
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--font-render-hinting=none','--hide-scrollbars'] });
for (const [w, h] of [[1280, 800], [1440, 900], [1920, 1000]]) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h });
  await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
  await page.goto(base + '/', { waitUntil: 'networkidle2' });
  await wait(700);
  const geo = await page.evaluate(() => {
    const grid = document.querySelector('main').parentElement;
    const cols = getComputedStyle(grid).gridTemplateColumns;
    const nav = document.querySelector('aside');
    const main = document.querySelector('main');
    const sides = [...grid.children].map((el) => Math.round(el.getBoundingClientRect().width));
    const admin = [...document.querySelectorAll('a')].find((a) => a.textContent.includes('لوحة التحكم'));
    return { vw: innerWidth, cols, sides, mainW: Math.round(main.getBoundingClientRect().width), adminRow: admin ? Math.round(admin.getBoundingClientRect().width) + 'x' + Math.round(admin.getBoundingClientRect().height) : null };
  });
  console.log(w, JSON.stringify(geo));
  if (w === 1280) {
    await page.screenshot({ path: `${OUT}/home-1280.png` });
    const nav = await page.evaluate(() => { const el = document.querySelector('aside'); const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; });
    await page.screenshot({ path: `${OUT}/nav-1280.png`, clip: { x: nav.x - 6, y: nav.y - 6, width: nav.w + 12, height: Math.min(nav.h + 12, 800) } });
  }
  await page.goto(base + '/profile', { waitUntil: 'networkidle2' });
  await wait(700);
  const prof = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('article.card')].map((el) => { const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; });
    const cover = document.querySelector('main .card');
    return { cards, coverW: cover ? Math.round(cover.getBoundingClientRect().width) : null };
  });
  console.log(w, 'profile', JSON.stringify(prof));
  await page.screenshot({ path: `${OUT}/profile-${w}.png` });
  await page.close();
}
await browser.close();
