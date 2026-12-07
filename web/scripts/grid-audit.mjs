import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const base = process.env.BASE || 'http://127.0.0.1:5180';
const OUT = '/tmp/grids'; mkdirSync(OUT, { recursive: true });
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const routes = ['/', '/profile', '/learn', '/library', '/communities', '/games', '/notifications', '/profile/achievements', '/dictionary', '/practice'];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--font-render-hinting=none','--hide-scrollbars'] });
for (const [w, h] of [[1280, 800], [1920, 1000]]) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h });
  await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
  for (const r of routes) {
    await page.goto(base + r, { waitUntil: 'networkidle2' });
    await wait(600);
    const info = await page.evaluate(() => {
      const main = document.querySelector('main');
      const cards = [...document.querySelectorAll('.card')].map((el) => { const b = el.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height), x: Math.round(b.x) }; });
      const widest = cards.sort((a, b) => b.w - a.w).slice(0, 4);
      return { mainW: Math.round(main.getBoundingClientRect().width), count: cards.length, widest };
    });
    console.log(w, r, JSON.stringify(info));
    if (['/profile', '/'].includes(r)) await page.screenshot({ path: `${OUT}/${r.replace(/\//g, '_') || 'home'}-${w}.png`, fullPage: false });
  }
  await page.close();
}
await browser.close();
