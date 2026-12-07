import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT = '/tmp/rev3'; mkdirSync(OUT, { recursive: true });
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w, h] of [[1280, 900], [390, 844]]) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h });
  await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
  for (const r of ['/', '/games']) {
    await page.goto('http://127.0.0.1:5180' + r, { waitUntil: 'networkidle2' });
    await wait(700);
    const rects = await page.evaluate(() => {
      const box = (el) => el ? { x: Math.round(el.getBoundingClientRect().x), y: Math.round(el.getBoundingClientRect().y), w: Math.round(el.getBoundingClientRect().width), h: Math.round(el.getBoundingClientRect().height) } : null;
      const aside = [...document.querySelectorAll('aside')].filter((a) => a.offsetWidth > 0).map(box);
      const sec = document.querySelector('section.card-warm');
      const daily = [...document.querySelectorAll('section.card')][0];
      return { aside, learning: box(sec), daily: box(daily), overflowX: document.documentElement.scrollWidth - innerWidth };
    });
    console.log(w, r, JSON.stringify(rects));
    await page.screenshot({ path: `${OUT}/${r === '/' ? 'home' : 'games'}-${w}.png` });
  }
  await page.close();
}
await browser.close();
