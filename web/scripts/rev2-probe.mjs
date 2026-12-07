import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT = '/tmp/rev2'; mkdirSync(OUT, { recursive: true });
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w, h] of [[1280, 900], [390, 844]]) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h });
  await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
  for (const r of ['/games', '/admin']) {
    await page.goto('http://127.0.0.1:5180' + r, { waitUntil: 'networkidle2' });
    await wait(800);
    const info = await page.evaluate(() => {
      const ul = document.querySelector('ul.card');
      const over = [...document.querySelectorAll('main *')].filter((el) => el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0).slice(0, 4).map((el) => ({ tag: el.tagName, cls: (el.className || '').toString().slice(0, 40), sw: el.scrollWidth, cw: el.clientWidth }));
      return { overflowX: document.documentElement.scrollWidth - innerWidth, over, board: ul ? { w: Math.round(ul.getBoundingClientRect().width), h: Math.round(ul.getBoundingClientRect().height) } : null };
    });
    console.log(w, r, JSON.stringify(info));
    await page.screenshot({ path: `${OUT}/${r.replace(/\//g, '_')}-${w}.png` });
  }
  await page.close();
}
await browser.close();
