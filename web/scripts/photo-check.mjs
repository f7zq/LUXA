// Checks the profile-photo step: a picked photo keeps its own shape, and nothing is stored until the
// reader types the word on the confirmation panel. Not part of the app build.
import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';

const base = process.env.BASE || 'http://127.0.0.1:5180';
const OUT = process.env.OUT || '/tmp/photo';
mkdirSync(OUT, { recursive: true });
const store = readFileSync('/tmp/seeds/male.json', 'utf8');

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--lang=ar', '--font-render-hinting=none', '--hide-scrollbars'],
});
const results = [];
const shot = async (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

for (const [w, h, tag] of [[390, 844, '390'], [1280, 800, '1280']]) {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h });
  await page.evaluateOnNewDocument((v) => {
    localStorage.setItem('luxa.store.v1', v);
    localStorage.setItem('luxa-lang', 'ar');
    localStorage.setItem('luxa-theme', 'dark');
  }, store);
  await page.goto(base + '/settings', { waitUntil: 'networkidle2' });
  await wait(600);

  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'أضف صورة');
    b?.scrollIntoView({ block: 'center' });
  });
  await wait(300);
  await shot(page, `row-before-${tag}`);

  const input = await page.$('input[type=file]');
  await input.uploadFile('/tmp/photo-tall.jpg');
  await page.waitForSelector('[role=dialog]', { timeout: 5000 });
  await wait(300);

  const shape = await page.evaluate(() => {
    const d = document.querySelector('[role=dialog]');
    const img = d.querySelector('img');
    const r = img.getBoundingClientRect();
    const btn = [...d.querySelectorAll('button')].find((b) => b.textContent.includes('ارفع'));
    const field = d.querySelector('input');
    return {
      natural: [img.naturalWidth, img.naturalHeight],
      rendered: [Math.round(r.width), Math.round(r.height)],
      ratioError: Number(Math.abs(r.width / r.height - img.naturalWidth / img.naturalHeight).toFixed(4)),
      uploadDisabled: btn.disabled,
      uploadBg: getComputedStyle(btn).backgroundColor,
      uploadGold: getComputedStyle(btn).backgroundImage !== 'none',
      ask: d.querySelector('p').textContent.trim(),
      fieldDir: field.getAttribute('dir'),
      storedBefore: (JSON.parse(localStorage.getItem('luxa.store.v1') || '{}').profile || {}).avatar?.length ?? 0,
    };
  });
  await shot(page, `confirm-${tag}`);

  await page.type('[role=dialog] input', 'no');
  const afterWrong = await page.evaluate(() => {
    const d = document.querySelector('[role=dialog]');
    return [...d.querySelectorAll('button')].find((b) => b.textContent.includes('ارفع')).disabled;
  });
  await page.evaluate(() => { const i = document.querySelector('[role=dialog] input'); i.value = ''; });
  await page.type('[role=dialog] input', 'ok');
  await wait(150);
  const afterOk = await page.evaluate(() => {
    const d = document.querySelector('[role=dialog]');
    return [...d.querySelectorAll('button')].find((b) => b.textContent.includes('ارفع')).disabled;
  });
  await shot(page, `confirm-ok-${tag}`);

  await page.evaluate(() => {
    const d = document.querySelector('[role=dialog]');
    [...d.querySelectorAll('button')].find((b) => b.textContent.includes('ارفع')).click();
  });
  await wait(700);
  const after = await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('luxa.store.v1') || '{}');
    return { dialogGone: !document.querySelector('[role=dialog]'), avatarLen: (st.profile?.avatar || '').length };
  });
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'أزل الصورة');
    b?.scrollIntoView({ block: 'center' });
  });
  await wait(300);
  await shot(page, `row-after-${tag}`);

  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'أضف صورة');
    b?.click();
  });
  await wait(200);
  const input2 = await page.$('input[type=file]');
  await input2.uploadFile('/tmp/photo-wide.jpg');
  await page.waitForSelector('[role=dialog]', { timeout: 5000 });
  await wait(300);
  const wide = await page.evaluate(() => {
    const img = document.querySelector('[role=dialog] img');
    const r = img.getBoundingClientRect();
    return { natural: [img.naturalWidth, img.naturalHeight], rendered: [Math.round(r.width), Math.round(r.height)] };
  });
  await shot(page, `confirm-wide-${tag}`);
  const before = await page.evaluate(() => (JSON.parse(localStorage.getItem('luxa.store.v1') || '{}').profile?.avatar || '').length);
  await page.evaluate(() => {
    const d = document.querySelector('[role=dialog]');
    [...d.querySelectorAll('button')].find((b) => b.textContent.trim() === 'إلغاء').click();
  });
  await wait(400);
  const cancelled = await page.evaluate(() => ({
    dialogGone: !document.querySelector('[role=dialog]'),
    avatarLen: (JSON.parse(localStorage.getItem('luxa.store.v1') || '{}').profile?.avatar || '').length,
  }));

  results.push({ tag, shape, afterWrong, afterOk, after, wide, before, cancelled });
  await page.close();
}

console.log(JSON.stringify(results, null, 1));
await browser.close();
