// Reply-mention screenshots: click «رد» on a member's answer in «صحّح لي», then capture the composer with the
// author's handle already in it, and the posted reply. Not part of the app build.
import puppeteer from 'puppeteer-core';
import { mkdirSync, readFileSync } from 'node:fs';
const OUT = '/downloads/luxa-acct';
mkdirSync(OUT, { recursive: true });
const seed = readFileSync('/tmp/seeds/male.json', 'utf8');
const enSeed = readFileSync('/tmp/seeds/en-acct.json', 'utf8');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--font-render-hinting=none'] });
const page = await browser.newPage();

async function go(lang, store) {
  await page.setViewport({ width: 390, height: 900, deviceScaleFactor: 2 });
  await page.evaluateOnNewDocument((s, l) => { try { localStorage.setItem('luxa-theme', 'dark'); localStorage.setItem('luxa-lang', l); localStorage.setItem('luxa.store.v1', s); localStorage.setItem('luxa.consent.terms', JSON.stringify({ at: '2026-12-01T00:00:00Z', version: '2026-12' })); } catch { /* first document */ } }, store, lang);
  await page.goto('http://127.0.0.1:5180/community/hub', { waitUntil: 'networkidle2', timeout: 30000 });
  await sleep(900);
}

async function replyFirst(labelStart, body) {
  const hit = await page.evaluate((l) => {
    const btn = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? '').startsWith(l));
    if (!btn) return null;
    btn.click();
    const art = btn.closest('article') ?? btn.closest('section');
    const r = art.getBoundingClientRect();
    return { y: r.y + window.scrollY, label: btn.getAttribute('aria-label') };
  }, labelStart);
  if (!hit) throw new Error('reply button not found for ' + labelStart);
  await sleep(400);
  await page.evaluate((y) => window.scrollTo(0, Math.max(0, y - 40)), hit.y);
  await sleep(200);
  await page.keyboard.type(body, { delay: 8 });
  await sleep(300);
  return hit.label;
}

async function shotArticle(name) {
  const h = await page.evaluateHandle(() => document.querySelector('article'));
  const el = h.asElement();
  await el.scrollIntoView();
  await sleep(250);
  await el.screenshot({ path: `${OUT}/${name}.png` });
  console.log(name);
}

await go('ar', seed);
const labelAr = await replyFirst('الرد على', 'شكرًا على التصحيح، سأراجع القاعدة.');
await shotArticle('reply-chip-ar');
await page.keyboard.press('Enter');
await sleep(700);
await shotArticle('reply-posted-ar');

await go('en', enSeed);
const labelEn = await replyFirst('Reply to', 'thanks, that clears it up.');
await shotArticle('reply-chip-en');
await page.keyboard.press('Enter');
await sleep(700);
await shotArticle('reply-posted-en');
console.log('labels:', labelAr, '|', labelEn);
await browser.close();
