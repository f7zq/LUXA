// The profile page's «المزيد» rows live behind a ⋮ in the page header, and the page body no longer carries the card.
import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const base = process.env.BASE || 'http://127.0.0.1:5180';
const OUT = process.env.OUT || '/tmp/profmenu';
mkdirSync(OUT, { recursive: true });
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--font-render-hinting=none','--hide-scrollbars'] });
const out = [];
for (const [w, h, tag] of [[390, 844, '390'], [1280, 800, '1280']]) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h });
  await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
  await page.goto(base + '/profile', { waitUntil: 'networkidle2' });
  await wait(700);
  const cardGone = await page.evaluate(() => ![...document.querySelectorAll('main section, aside section')].some((s) => s.querySelector('b')?.textContent.trim() === 'المزيد'));
  const page1 = await page.screenshot({ path: `${OUT}/profile-${tag}.png` });
  await page.click('button[aria-label="المزيد"]');
  await wait(400);
  const menu = await page.evaluate(() => {
    const items = [...document.querySelectorAll('[role=menuitem]')];
    return {
      count: items.length,
      rows: items.map((i) => ({ label: i.textContent.trim(), href: i.getAttribute('href') })),
      bodyCard: [...document.querySelectorAll('main section')].some((s) => s.querySelector('b')?.textContent.trim() === 'المزيد'),
    };
  });
  await page.screenshot({ path: `${OUT}/menu-${tag}.png` });
  out.push({ tag, cardGone, menu });
  await page.close();
}
console.log(JSON.stringify(out, null, 1));
await browser.close();
