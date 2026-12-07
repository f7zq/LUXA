import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT = '/tmp/msglay'; mkdirSync(OUT, { recursive: true });
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--font-render-hinting=none','--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 520 });
await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
await page.goto('http://127.0.0.1:5180/messages/thread', { waitUntil: 'networkidle2' });
await wait(900);
const before = await page.evaluate(() => {
  const ul = document.querySelector('ul');
  const th = document.querySelector('input[data-send-input]').closest('section').querySelector('.overflow-y-auto');
  return { pageY: scrollY, list: { ch: ul.clientHeight, sh: ul.scrollHeight, top: ul.scrollTop }, thread: { ch: th.clientHeight, sh: th.scrollHeight, top: th.scrollTop } };
});
// scroll the list a little, the thread a lot, and check the page itself never moves
await page.evaluate(() => { document.querySelector('ul').scrollTop = 120; });
await wait(150);
const afterList = await page.evaluate(() => ({ pageY: scrollY, listTop: document.querySelector('ul').scrollTop, threadTop: document.querySelector('input[data-send-input]').closest('section').querySelector('.overflow-y-auto').scrollTop }));
await page.screenshot({ path: `${OUT}/scroll-list-1280x520.png` });
await page.evaluate(() => { const t = document.querySelector('input[data-send-input]').closest('section').querySelector('.overflow-y-auto'); t.scrollTop = 300; });
await wait(200);
const afterThread = await page.evaluate(() => ({ pageY: scrollY, listTop: document.querySelector('ul').scrollTop, threadTop: document.querySelector('input[data-send-input]').closest('section').querySelector('.overflow-y-auto').scrollTop }));
await page.screenshot({ path: `${OUT}/scroll-thread-1280x520.png` });
console.log('before', JSON.stringify(before));
console.log('afterList', JSON.stringify(afterList));
console.log('afterThread', JSON.stringify(afterThread));
await browser.close();
