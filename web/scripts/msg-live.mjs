import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const base = 'https://luxa-d8f786ba04.surge.sh';
const OUT = '/downloads/luxa-msg';
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--font-render-hinting=none','--hide-scrollbars'] });

// desktop: two columns side by side, page itself does not scroll
const d = await browser.newPage();
await d.setViewport({ width: 1280, height: 800 });
await d.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
await d.goto(base + '/messages/thread', { waitUntil: 'networkidle2' });
await wait(1200);
console.log('desktop', JSON.stringify(await d.evaluate(() => {
  const list = document.querySelector('.card').getBoundingClientRect();
  const thread = document.querySelector('input[data-send-input]').closest('section').getBoundingClientRect();
  return { pageScroll: document.documentElement.scrollHeight - innerHeight, list: { x: Math.round(list.x), w: Math.round(list.width), h: Math.round(list.height) }, thread: { x: Math.round(thread.x), w: Math.round(thread.width), h: Math.round(thread.height) } };
})));
await d.screenshot({ path: `${OUT}/desktop-thread-1280.png` });
await d.goto(base + '/messages', { waitUntil: 'networkidle2' });
await wait(900);
await d.screenshot({ path: `${OUT}/desktop-list-1280.png` });
await d.close();

// phone: the thread as its own screen, opened at the last message, and a sent message clear of the writing box
const p = await browser.newPage();
await p.setViewport({ width: 390, height: 844 });
await p.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
await p.goto(base + '/messages/thread', { waitUntil: 'networkidle2' });
await wait(1200);
const open = await p.evaluate(() => { const s = document.querySelector('input[data-send-input]').closest('section').querySelector('.overflow-y-auto'); return { top: s.scrollTop, gap: Math.round(s.scrollHeight - s.clientHeight - s.scrollTop) }; });
console.log('phone open', JSON.stringify(open));
await p.screenshot({ path: `${OUT}/phone-thread-390.png` });
await p.type('input[data-send-input]', 'رسالة تجربة للسكرول');
await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((el) => el.textContent.trim() === 'إرسال' && !el.disabled); b.click(); });
await wait(600);
const sent = await p.evaluate(() => {
  const s = document.querySelector('input[data-send-input]').closest('section').querySelector('.overflow-y-auto');
  const last = [...s.querySelectorAll('[class*="rounded"]')].pop();
  const box = document.querySelector('input[data-send-input]').getBoundingClientRect();
  const lb = s.lastElementChild.getBoundingClientRect();
  return { gap: Math.round(s.scrollHeight - s.clientHeight - s.scrollTop), lastBottom: Math.round(lb.bottom), composerTop: Math.round(box.top), clear: lb.bottom <= box.top + 1 };
});
console.log('phone sent', JSON.stringify(sent));
await p.screenshot({ path: `${OUT}/phone-sent-390.png` });
await p.close();
await browser.close();
