// Long unbroken text must wrap inside its card, in the composer and in a published post. Not part of the build.
import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const base = process.env.BASE || 'http://127.0.0.1:5180';
const OUT = process.env.OUT || '/tmp/wrap';
mkdirSync(OUT, { recursive: true });
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const LONG = 'sdfsdfa' + 'a'.repeat(193);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--font-render-hinting=none','--hide-scrollbars'] });
const out = [];
for (const [w, h, tag] of [[390, 844, '390'], [1280, 800, '1280']]) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h });
  await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
  await page.goto(base + '/', { waitUntil: 'networkidle2' });
  await wait(700);
  await page.click('textarea');
  await page.type('textarea', LONG, { delay: 0 });
  await wait(300);
  const composer = await page.evaluate(() => {
    const el = document.querySelector('textarea');
    const card = el.closest('section').getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return {
      fieldScroll: [el.scrollWidth, el.clientWidth],
      fieldBox: [Math.round(r.x), Math.round(r.width), Math.round(r.height)],
      cardBox: [Math.round(card.x), Math.round(card.width)],
      pageOver: document.documentElement.scrollWidth - innerWidth,
      lines: Math.round(r.height / parseFloat(getComputedStyle(el).lineHeight)),
    };
  });
  await page.screenshot({ path: `${OUT}/composer-${tag}.png` });
  await page.evaluate(() => { const el = document.querySelector('textarea'); el.focus(); });
  await page.keyboard.press('Enter');
  await wait(800);
  const post = await page.evaluate(() => {
    const p = [...document.querySelectorAll('main p')].find((x) => x.textContent.includes('sdfsdfa'));
    if (!p) return { found: false };
    const card = p.closest('article') || p.closest('section');
    const cb = card.getBoundingClientRect();
    const pb = p.getBoundingClientRect();
    return {
      found: true,
      cardBox: [Math.round(cb.x), Math.round(cb.width)],
      textBox: [Math.round(pb.x), Math.round(pb.width), Math.round(pb.height)],
      inside: pb.x >= cb.x - 1 && pb.x + pb.width <= cb.x + cb.width + 1,
      pageOver: document.documentElement.scrollWidth - innerWidth,
    };
  });
  await page.evaluate(() => { const p = [...document.querySelectorAll('main p')].find((x) => x.textContent.includes('sdfsdfa')); p?.scrollIntoView({ block: 'center' }); });
  await wait(300);
  await page.screenshot({ path: `${OUT}/post-${tag}.png` });
  out.push({ tag, composer, post });
  await page.close();
}
console.log(JSON.stringify(out, null, 1));
await browser.close();
