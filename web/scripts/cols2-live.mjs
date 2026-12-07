import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const OUT = '/downloads/luxa-cols2';
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w, h] of [[1280, 800], [1920, 1000], [2560, 1300]]) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h });
  await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
  await page.goto('https://luxa-d8f786ba04.surge.sh/', { waitUntil: 'networkidle2' });
  await wait(1000);
  const geo = await page.evaluate(() => {
    const grid = document.querySelector('main').parentElement;
    const kids = [...grid.children].map((el) => { const b = el.getBoundingClientRect(); return { tag: el.tagName.toLowerCase(), x: Math.round(b.x), w: Math.round(b.width), bottom: Math.round(b.bottom) }; });
    return { vw: innerWidth, vh: innerHeight, pageH: document.documentElement.scrollHeight, kids, leftGap: kids[2].x, rightGap: Math.round(innerWidth - (kids[0].x + kids[0].w)) };
  });
  console.log(w, JSON.stringify(geo));
  await page.screenshot({ path: `${OUT}/home-${w}.png` });
  await page.close();
}
await browser.close();
