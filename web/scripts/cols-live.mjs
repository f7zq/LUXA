import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const base = 'https://luxa-d8f786ba04.surge.sh';
const OUT = '/downloads/luxa-cols';
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
await page.goto(base + '/', { waitUntil: 'networkidle2' });
await wait(1000);
console.log('home', JSON.stringify(await page.evaluate(() => {
  const grid = document.querySelector('main').parentElement;
  return { cols: getComputedStyle(grid).gridTemplateColumns, mainW: Math.round(document.querySelector('main').getBoundingClientRect().width) };
})));
await page.screenshot({ path: `${OUT}/home-1280.png` });
const nav = await page.evaluate(() => { const el = document.querySelector('aside'); const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; });
await page.screenshot({ path: `${OUT}/nav-admin-1280.png`, clip: { x: nav.x - 6, y: Math.max(nav.y - 6, 0), width: nav.w + 12, height: Math.min(nav.h + 12, 800) } });
await page.goto(base + '/profile', { waitUntil: 'networkidle2' });
await wait(900);
console.log('profile', JSON.stringify(await page.evaluate(() => {
  const cards = [...document.querySelectorAll('article.card')].map((el) => { const b = el.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; });
  return { cards, mainW: Math.round(document.querySelector('main').getBoundingClientRect().width) };
})));
await page.screenshot({ path: `${OUT}/profile-1280.png` });
await browser.close();
