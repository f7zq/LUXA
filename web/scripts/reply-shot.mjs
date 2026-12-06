// Token-field verification and screenshots: the chip in the field, backspace removing it as one unit, and the
// posted reply. Not part of the app build.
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

const clickReply = (labelStart) => page.evaluate((l) => {
  const btn = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? '').startsWith(l));
  if (!btn) return null;
  btn.click();
  return btn.getAttribute('aria-label');
}, labelStart);

const fieldState = () => page.evaluate(() => {
  const input = document.querySelector('[data-fb-input]');
  if (!input) return { found: false };
  const box = input.parentElement;
  const chips = [...box.children].filter((c) => c.tagName !== 'INPUT' && c.tagName !== 'TEXTAREA');
  return {
    found: true,
    chips: chips.length,
    chipText: chips.map((c) => c.textContent.replace('×', '').trim()),
    rawHandleInField: (box.textContent || '').includes('UR_'),
    body: input.value,
  };
});

const shotField = async (name) => {
  const el = (await page.evaluateHandle(() => document.querySelector('[data-fb-input]').parentElement)).asElement();
  await el.scrollIntoView();
  await sleep(200);
  await el.screenshot({ path: `${OUT}/${name}.png` });
};
const shotArticle = async (name) => {
  const el = (await page.evaluateHandle(() => document.querySelector('article'))).asElement();
  await el.scrollIntoView();
  await sleep(200);
  await el.screenshot({ path: `${OUT}/${name}.png` });
};

const results = {};

/* Arabic */
await go('ar', seed);
results.arReplyTo = await clickReply('الرد على');
await sleep(400);
results.arBeforeBackspace = await fieldState();
await page.evaluate(() => { const i = document.querySelector('[data-fb-input]'); i.focus(); i.setSelectionRange(0, 0); });
await page.keyboard.press('Backspace');
await sleep(300);
results.arAfterBackspace = await fieldState();
await clickReply('الرد على');
await sleep(400);
await page.keyboard.type('شكرًا على التصحيح، سأراجع القاعدة.', { delay: 8 });
await sleep(300);
results.arMidTyping = await fieldState();
await shotField('chip-field-ar');
await shotArticle('chip-article-ar');
await page.click('[data-fb-send]');
await sleep(700);
await shotArticle('chip-posted-ar');
results.arPosted = await page.evaluate(() => {
  const art = document.querySelector('article');
  const chips = [...art.querySelectorAll('button')].filter((b) => (b.textContent || '').trim().startsWith('UR_'));
  return { postedChips: chips.map((b) => b.textContent.trim()), text: art.textContent.includes('سأراجع القاعدة') };
});

/* English */
await go('en', enSeed);
results.enReplyTo = await clickReply('Reply to');
await sleep(400);
await page.keyboard.type('thanks, that clears it up.', { delay: 8 });
await sleep(300);
results.enMidTyping = await fieldState();
await shotField('chip-field-en');
await shotArticle('chip-article-en');
await page.click('[data-fb-send]');
await sleep(700);
await shotArticle('chip-posted-en');
results.enPosted = await page.evaluate(() => {
  const art = document.querySelector('article');
  const chips = [...art.querySelectorAll('button')].filter((b) => (b.textContent || '').trim().startsWith('UR_'));
  return { postedChips: chips.map((b) => b.textContent.trim()), text: art.textContent.includes('thanks, that clears it up') };
});

console.log(JSON.stringify(results, null, 1));
await browser.close();
