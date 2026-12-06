// Mention screenshots: open the comment field on the home feed, type @, capture the suggestion list, pick a
// member, post the comment and capture the result. Not part of the app build.
// usage: LUXA_STORE="$(cat /tmp/seeds/male.json)" node scripts/mention-shot.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

const OUT = process.env.MENTION_OUT ?? '/downloads/luxa-acct';
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none', '--hide-scrollbars'],
});
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });

async function open(lang) {
  await page.evaluateOnNewDocument(
    (store, consent, l) => {
      try {
        localStorage.setItem('luxa.store.v1', store);
        localStorage.setItem('luxa.consent.terms', consent);
        localStorage.setItem('luxa-lang', l);
        localStorage.setItem('luxa-theme', 'dark');
      } catch {
        /* first document */
      }
    },
    process.env.LUXA_STORE ?? '{}',
    JSON.stringify({ at: new Date().toISOString(), version: '2026-12' }),
    lang,
  );
  await page.goto('http://127.0.0.1:5180/', { waitUntil: 'networkidle2', timeout: 30000 });
  await sleep(800);
}

const shoot = async (name) => {
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log(name);
};

/* The comment button on a post is labelled "<n> comments" in the current language, so find it by its label. */
async function openCommentField(word) {
  const y = await page.evaluate((w) => {
    const btn = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? '').includes(w));
    if (!btn) return null;
    btn.click();
    return btn.getBoundingClientRect().y + window.scrollY;
  }, word);
  if (y === null) throw new Error('comment button not found');
  await sleep(500);
  await page.evaluate((top) => window.scrollTo(0, Math.max(0, top - 260)), y);
  await sleep(300);
}

await open('ar');
await openCommentField('تعليق');
await page.keyboard.type('@sa', { delay: 60 });
await sleep(600);
await shoot('mention-list-ar');

await page.keyboard.press('Enter');
await sleep(300);
await page.keyboard.type(' شكرًا على الملاحظة، الفكرة وصلت.', { delay: 12 });
await sleep(200);
await page.keyboard.press('Enter');
await sleep(700);
await shoot('mention-posted-ar');

/* The posted mention is a button, so the chip itself is what opens the member page. */
const tapped = await page.evaluate(() => {
  const chip = [...document.querySelectorAll('button')].find((b) => (b.textContent ?? '').trim() === 'UR_salma_r');
  if (!chip) return false;
  chip.click();
  return true;
});
if (!tapped) throw new Error('mention chip not found');
await sleep(800);
await shoot('mention-profile-ar');

await open('en');
await openCommentField('comment');
await page.keyboard.type('@ma', { delay: 60 });
await sleep(600);
await shoot('mention-list-en');
await page.keyboard.press('Enter');
await sleep(200);
await page.keyboard.type(' thanks for the note.', { delay: 12 });
await sleep(200);
await page.keyboard.press('Enter');
await sleep(700);
await shoot('mention-posted-en');

await browser.close();
