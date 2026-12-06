// Opens the story viewer and takes one shot, so the header can be checked at a phone and a desktop width.
// usage: node scripts/story-shot.mjs <width> [baseUrl]
import puppeteer from 'puppeteer-core';
import { mkdirSync, readFileSync } from 'node:fs';

const w = Number(process.argv[2] ?? 390);
const base = process.argv[3] ?? 'http://127.0.0.1:5180';
const out = process.env.STORY_OUT || '/tmp/story-shots';
mkdirSync(out, { recursive: true });
const store = readFileSync('/tmp/seeds/male.json', 'utf8');

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--lang=ar', '--hide-scrollbars'],
});
const page = await browser.newPage();
await page.setViewport({ width: w, height: w < 700 ? 844 : 900, deviceScaleFactor: 2 });
await page.evaluateOnNewDocument((v) => {
  localStorage.setItem('luxa.store.v1', v);
  localStorage.setItem('luxa-lang', 'ar');
}, store);
await page.goto(base + '/', { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 800));
await page.evaluate(() => {
  const row = document.querySelector('.overflow-x-auto');
  row?.querySelector('button')?.click();
});
await new Promise((r) => setTimeout(r, 1400));
await page.screenshot({ path: `${out}/story-header-${w}.png` });
console.log(`story-header-${w}.png`);
await browser.close();
