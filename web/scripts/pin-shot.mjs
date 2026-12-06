// Pin-a-comment screenshots: the action on a comment under your own post, then the comment pinned at the top with
// the marker. Not part of the app build.
import puppeteer from 'puppeteer-core';
import { mkdirSync, readFileSync } from 'node:fs';
const OUT = '/downloads/luxa-acct';
mkdirSync(OUT, { recursive: true });
const ar = readFileSync('/tmp/seeds/male.json', 'utf8');
const en = readFileSync('/tmp/seeds/en-acct.json', 'utf8');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--font-render-hinting=none'] });
const page = await browser.newPage();

async function go(lang, store) {
  await page.setViewport({ width: 390, height: 900, deviceScaleFactor: 2 });
  await page.evaluateOnNewDocument((s, l) => { try { localStorage.setItem('luxa-theme', 'dark'); localStorage.setItem('luxa-lang', l); localStorage.setItem('luxa.store.v1', s); localStorage.setItem('luxa.consent.terms', JSON.stringify({ at: '2026-12-01T00:00:00Z', version: '2026-12' })); } catch { /* first document */ } }, store, lang);
  await page.goto('http://127.0.0.1:5180/profile', { waitUntil: 'networkidle2', timeout: 30000 });
  await sleep(900);
}
/* The first post card that has comments under it. */
async function postWithComments() {
  const h = await page.evaluateHandle(() => {
    const art = [...document.querySelectorAll('article')].find((a) => a.querySelector('ul li'));
    return art ?? null;
  });
  const el = h.asElement();
  if (el) { await el.scrollIntoView(); await sleep(250); }
  return el;
}
const pin = (label) => page.evaluate((l) => {
  const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === l);
  if (!btn) return null;
  btn.click();
  return btn.getAttribute('aria-pressed');
}, label);

await go('ar', ar);
let card = await postWithComments();
await card.screenshot({ path: `${OUT}/pin-action-ar.png` });
console.log('ar action', await pin('تثبيت'));
await sleep(500);
card = await postWithComments();
await card.screenshot({ path: `${OUT}/pin-pinned-ar.png` });
console.log('ar state', await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => /تثبيت/.test(b.textContent)).map((b) => b.textContent.trim() + ':' + b.getAttribute('aria-pressed'))));

await go('en', en);
card = await postWithComments();
await card.screenshot({ path: `${OUT}/pin-action-en.png` });
console.log('en action', await pin('Pin'));
await sleep(500);
card = await postWithComments();
await card.screenshot({ path: `${OUT}/pin-pinned-en.png` });
console.log('en state', await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => /Pin/.test(b.textContent)).map((b) => b.textContent.trim() + ':' + b.getAttribute('aria-pressed'))));
await browser.close();
