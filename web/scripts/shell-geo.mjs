import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const base = process.env.BASE || 'http://127.0.0.1:5180';
const routes = (process.env.ROUTES || '/,/learn').split(',');
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
const page = await browser.newPage();
await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
for (const w of [1280, 1600, 1920]) {
  for (const r of routes) {
    await page.setViewport({ width: w, height: 900 });
    await page.goto(base + r, { waitUntil: 'networkidle2' });
    await new Promise(x => setTimeout(x, 600));
    const geo = await page.evaluate(() => {
      const main = document.querySelector('main');
      const grid = main.parentElement;
      const gr = grid.getBoundingClientRect();
      const aside = document.querySelector('aside');
      const nav = document.querySelector('nav.lg\\:block, nav[class*="lg:block"]') || document.querySelectorAll('nav')[0];
      const kids = [...grid.children].map((el) => { const b = el.getBoundingClientRect(); return { tag: el.tagName.toLowerCase(), x: Math.round(b.x), w: Math.round(b.width) }; });
      return { vw: innerWidth, grid: { x: Math.round(gr.x), w: Math.round(gr.width) }, main: Math.round(main.getBoundingClientRect().width), kids, asideW: aside ? Math.round(aside.getBoundingClientRect().width) : null, navW: nav ? Math.round(nav.getBoundingClientRect().width) : null };
    });
    console.log(w, r, JSON.stringify(geo));
  }
}
await browser.close();
