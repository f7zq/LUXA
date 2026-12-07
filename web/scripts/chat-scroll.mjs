// The thread must open on its last message, follow a new one, and never leave the last bubble behind the
// writing box. Not part of the app build.
import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const base = process.env.BASE || 'http://127.0.0.1:5180';
const OUT = process.env.OUT || '/tmp/chat';
mkdirSync(OUT, { recursive: true });
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--font-render-hinting=none','--hide-scrollbars'] });
const out = [];
const metrics = () => {
  const sec = document.querySelector('input[data-send-input]').closest('section');
  const sc = [...sec.querySelectorAll('div')].find((d) => d.scrollHeight > d.clientHeight + 8 && getComputedStyle(d).overflowY === 'auto');
  if (!sc) return { found: false };
  const bubbles = [...sc.querySelectorAll('div.min-w-0.break-words')];
  const last = bubbles[bubbles.length - 1];
  const composer = sec.lastElementChild;
  const lb = last?.getBoundingClientRect();
  const cb = composer.getBoundingClientRect();
  const sb = sc.getBoundingClientRect();
  return {
    found: true,
    gap: Math.round(sc.scrollHeight - sc.scrollTop - sc.clientHeight),
    lastBottom: lb ? Math.round(lb.bottom) : null,
    scrollBottom: Math.round(sb.bottom),
    composerTop: Math.round(cb.top),
    lastClear: lb ? lb.bottom <= cb.top + 1 : null,
  };
};
for (const [w, h, tag] of [[390, 844, '390'], [1280, 800, '1280']]) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h });
  await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
  await page.goto(base + '/messages/thread', { waitUntil: 'networkidle2' });
  await wait(900);
  const opened = await page.evaluate(metrics);
  await page.screenshot({ path: `${OUT}/thread-${tag}.png` });
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('div')].find((d) => d.scrollHeight > d.clientHeight + 8 && getComputedStyle(d).overflowY === 'auto');
    if (el) el.scrollTop = 0;
  });
  await wait(400);
  const upThread = await page.evaluate(metrics);
  await page.screenshot({ path: `${OUT}/scrolled-up-${tag}.png` });
  await page.click('input[data-send-input]');
  await page.type('input[data-send-input]', 'رسالة تجربة', { delay: 10 });
  await page.keyboard.press('Enter');
  await wait(900);
  const afterSend = await page.evaluate(metrics);
  await page.screenshot({ path: `${OUT}/after-send-${tag}.png` });
  out.push({ tag, opened, upThread, afterSend });
  await page.close();
}
console.log(JSON.stringify(out, null, 1));
await browser.close();
