import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const base = process.env.BASE || 'http://127.0.0.1:5180';
const OUT = process.env.OUT || '/tmp/postmenu';
mkdirSync(OUT, { recursive: true });
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--font-render-hinting=none','--hide-scrollbars'] });
const out = [];
for (const [w, h, tag] of [[390, 844, '390'], [1280, 800, '1280']]) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h });
  await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
  await page.goto(base + '/', { waitUntil: 'networkidle2' });
  await wait(800);
  // comments
  const btn = await page.evaluateHandle(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.getAttribute('aria-label')?.includes('تعليق'));
    b?.scrollIntoView({ block: 'center' });
    return b;
  });
  await wait(300);
  await page.evaluate(() => [...document.querySelectorAll('button')].find((x) => x.getAttribute('aria-label')?.includes('تعليق')).click());
  await wait(500);
  const modal = await page.evaluate(() => {
    const d = document.querySelector('[role=dialog]');
    if (!d) return { open: false };
    const card = d.firstElementChild.getBoundingClientRect();
    return {
      open: true,
      title: d.querySelector('h2')?.textContent.trim(),
      hasField: !!d.querySelector('input, textarea'),
      cardH: Math.round(card.height),
      vh: innerHeight,
      inlineThreadsOutside: [...document.querySelectorAll('main')].map((m) => m.querySelectorAll('li').length),
    };
  });
  await page.screenshot({ path: `${OUT}/comments-${tag}.png` });
  await page.keyboard.press('Escape');
  await wait(300);
  const closed = await page.evaluate(() => !document.querySelector('[role=dialog]'));
  // post menu
  const trig = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === '···');
    if (!b) return null;
    b.scrollIntoView({ block: 'center' });
    const r = b.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await wait(300);
  if (trig) await page.mouse.click(trig.x, trig.y);
  await wait(500);
  const menu = await page.evaluate(() => {
    const items = [...document.querySelectorAll('[role=menuitem]')];
    return { count: items.length, rows: items.map((i) => i.textContent.trim()) };
  });
  await page.screenshot({ path: `${OUT}/menu-${tag}.png` });
  out.push({ tag, modal, closed, menu });
  await page.close();
}
console.log(JSON.stringify(out, null, 1));
await browser.close();
