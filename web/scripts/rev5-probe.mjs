import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT = '/tmp/rev5'; mkdirSync(OUT, { recursive: true });
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w, h] of [[1280, 900], [390, 844]]) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h });
  await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
  for (const [name, r] of [['learn','/learn'], ['games','/games'], ['library','/library'], ['security','/security'], ['questions','/questions']]) {
    await page.goto('http://127.0.0.1:5180' + r, { waitUntil: 'networkidle2' });
    await wait(600);
    const info = await page.evaluate(() => {
      const pairs = [...document.querySelectorAll('b')].filter((b) => b.parentElement && b.parentElement.tagName === 'SPAN' && b.parentElement.querySelector('[dir="ltr"]')).slice(0, 4).map((b) => [b.textContent.trim(), b.nextElementSibling.textContent.trim()]);
      return { pairs, overflowX: document.documentElement.scrollWidth - innerWidth };
    });
    console.log(w, name, JSON.stringify(info));
    await page.screenshot({ path: `${OUT}/${name}-${w}.png` });
  }
  await page.close();
}
// english sanity: the Arabic line must be empty and the label must render once
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','en'); localStorage.setItem('luxa-theme','dark'); }, store);
await page.goto('http://127.0.0.1:5180/library', { waitUntil: 'networkidle2' });
await wait(500);
console.log('en', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('header span')].map((s) => s.textContent.trim()).filter(Boolean).slice(0, 4))));
await page.screenshot({ path: `${OUT}/library-en-1280.png` });
await browser.close();
