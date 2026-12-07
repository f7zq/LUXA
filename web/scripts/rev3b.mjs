import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w, h] of [[1280, 900], [390, 844]]) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h });
  await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
  await page.goto('http://127.0.0.1:5180/games', { waitUntil: 'networkidle2' });
  await wait(700);
  const r = await page.evaluate(() => {
    const k = [...document.querySelectorAll('span,b')].find((e) => /DAILY CHALLENGE|تحدي اليوم/.test(e.textContent || '') && e.children.length === 0);
    const card = k && k.closest('section');
    const b = card && card.getBoundingClientRect();
    return b ? { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } : null;
  });
  console.log(w, JSON.stringify(r));
  await page.screenshot({ path: `/tmp/rev3/games2-${w}.png` });
  await page.close();
}
await browser.close();
