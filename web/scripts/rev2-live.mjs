import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const OUT = '/downloads/luxa-review';
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w, h] of [[1280, 900], [390, 844]]) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h });
  await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
  await page.goto('https://luxa-d8f786ba04.surge.sh/admin', { waitUntil: 'networkidle2' });
  await wait(1000);
  const info = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.card')].slice(0, 7).map((el) => { const b = el.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height) }; });
    return { overflowX: document.documentElement.scrollWidth - innerWidth, cards: cards.length, today: document.body.textContent.includes('1,284') };
  });
  console.log(w, JSON.stringify(info));
  await page.screenshot({ path: `${OUT}/admin-${w}.png` });
  await page.close();
}
await browser.close();
