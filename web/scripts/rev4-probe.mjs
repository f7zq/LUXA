import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT = '/tmp/rev4'; mkdirSync(OUT, { recursive: true });
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w, h] of [[1280, 900], [390, 844]]) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h });
  await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
  for (const [name, r] of [['privacy','/privacy'], ['support','/support'], ['landing','/landing']]) {
    await page.goto('http://127.0.0.1:5180' + r, { waitUntil: 'networkidle2' });
    await wait(600);
    const info = await page.evaluate(() => {
      const h1 = document.querySelector('h1');
      const links = [...document.querySelectorAll('footer a')].map((a) => ({ txt: (a.textContent || '').trim(), href: a.getAttribute('href') }));
      return { h1: h1 && h1.textContent.trim(), sections: document.querySelectorAll('main h2').length, links, overflowX: document.documentElement.scrollWidth - innerWidth };
    });
    console.log(w, name, JSON.stringify(info));
    await page.screenshot({ path: `${OUT}/${name}-${w}.png` });
  }
  await page.close();
}
await browser.close();
