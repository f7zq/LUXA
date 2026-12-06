// Header crops for review: the top bar of the member home at a phone and a desktop width.
import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const base = process.env.BASE || 'http://127.0.0.1:5180';
const OUT = process.env.OUT || '/tmp/header';
const route = process.env.ROUTE || '/';
mkdirSync(OUT, { recursive: true });
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--font-render-hinting=none','--hide-scrollbars'] });
const page = await browser.newPage();
await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
for (const [w,h,tag] of [[390,844,'390'],[1280,800,'1280']]) {
  await page.setViewport({ width: w, height: h });
  await page.goto(base + route, { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 700));
  const box = await page.evaluate(() => { const h = document.querySelector('header'); const r = h.getBoundingClientRect(); return { x: 0, y: 0, width: Math.round(r.width), height: Math.round(r.height) }; });
  await page.screenshot({ path: `${OUT}/header-${tag}.png`, clip: box });
  await page.screenshot({ path: `${OUT}/screen-${tag}.png` });
  console.log(tag, JSON.stringify(box));
}
await browser.close();
