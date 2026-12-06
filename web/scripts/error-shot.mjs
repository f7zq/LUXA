// Error-page screenshots: the 404 in both frames and both widths, the crash fallback, and a reply on the questions
// screen. Not part of the app build.
import puppeteer from 'puppeteer-core';
import { mkdirSync, readFileSync } from 'node:fs';
const OUT = '/downloads/luxa-acct';
mkdirSync(OUT, { recursive: true });
const signedIn = readFileSync('/tmp/seeds/male.json', 'utf8');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--font-render-hinting=none'] });
const page = await browser.newPage();

async function go(route, { store = '{}', lang = 'ar', width = 390, height = 900 } = {}) {
  await page.setViewport({ width, height, deviceScaleFactor: 2 });
  await page.evaluateOnNewDocument((s, l) => { try { localStorage.setItem('luxa-theme', 'dark'); localStorage.setItem('luxa-lang', l); localStorage.setItem('luxa.store.v1', s); localStorage.setItem('luxa.consent.terms', JSON.stringify({ at: '2026-12-01T00:00:00Z', version: '2026-12' })); } catch { /* first document */ } }, store, lang);
  await page.goto('http://127.0.0.1:5180' + route, { waitUntil: 'networkidle2', timeout: 30000 });
  await sleep(800);
}
const shot = async (name) => { await page.screenshot({ path: `${OUT}/${name}.png` }); console.log(name); };

await go('/nope', { store: '{}' });
await shot('err-404-out-ar-390');
await go('/nope', { store: signedIn });
await shot('err-404-in-ar-390');
await go('/nope', { store: '{}', width: 1440, height: 900 });
await shot('err-404-out-ar-1440');
await go('/__crash', { store: signedIn });
await shot('err-crash-ar-390');

/* A reply on the questions screen: open the first question, reply to its first answer, then send. */
await go('/questions', { store: signedIn });
await page.evaluate(() => document.querySelector('article button')?.click());
await sleep(500);
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? '').startsWith('الرد على'));
  btn?.click();
});
await sleep(500);
await page.keyboard.type('شكرًا، الفرق واضح الآن.', { delay: 10 });
await sleep(300);
const art = (await page.evaluateHandle(() => document.querySelector('article'))).asElement();
await art.scrollIntoView();
await sleep(250);
await art.screenshot({ path: `${OUT}/q-reply-ar.png` });
console.log('q-reply-ar');
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'إرسال' && !b.disabled);
  btn?.click();
});
await sleep(600);
const art2 = (await page.evaluateHandle(() => document.querySelector('article'))).asElement();
await art2.screenshot({ path: `${OUT}/q-reply-posted-ar.png` });
console.log('q-reply-posted-ar');
await browser.close();
