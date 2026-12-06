// Desktop container check: the three columns should fill the window at every width. Not part of the build.
import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const base = process.env.BASE || 'http://127.0.0.1:5180';
const OUT = process.env.OUT || '/tmp/layout';
mkdirSync(OUT, { recursive: true });
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--font-render-hinting=none','--hide-scrollbars'] });
const page = await browser.newPage();
await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
const routes = (process.env.ROUTES || '/,/learn,/communities').split(',');
for (const w of [1280, 1600, 1920]) {
  for (const r of routes) {
    await page.setViewport({ width: w, height: 900 });
    await page.goto(base + r, { waitUntil: 'networkidle2' });
    await new Promise(x => setTimeout(x, 650));
    const geo = await page.evaluate(() => {
      const main = document.querySelector('main');
      const grid = main.parentElement;
      const gr = grid.getBoundingClientRect();
      const kids = [...grid.children].map((el) => { const b = el.getBoundingClientRect(); return Math.round(b.width); });
      return { vw: innerWidth, gridX: Math.round(gr.x), gridW: Math.round(gr.width), cols: kids };
    });
    const name = r === '/' ? 'home' : r.replace(/\//g, '-').replace(/^-/, '');
    await page.screenshot({ path: `${OUT}/${name}-${w}.png` });
    console.log(w, r, JSON.stringify(geo));
  }
}
await browser.close();
