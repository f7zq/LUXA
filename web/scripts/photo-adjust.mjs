// Checks the adjust step: dragging and zooming inside the circle, and that the saved avatar is exactly the
// framed square. Not part of the app build.
import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';

const base = process.env.BASE || 'http://127.0.0.1:5180';
const OUT = process.env.OUT || '/tmp/adjust';
mkdirSync(OUT, { recursive: true });
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--lang=ar', '--font-render-hinting=none', '--hide-scrollbars'],
});
const out = [];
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
  const input = await page.$('input[type=file]');
  await input.uploadFile('/tmp/photo-tall.jpg');
  await page.waitForSelector('[role=dialog]', { timeout: 5000 });
  await wait(400);

  const style = () => page.evaluate(() => {
    const img = document.querySelector('[role=dialog] img');
    const f = document.querySelector('[role=dialog] [role=application]');
    return {
      css: img.getAttribute('style'),
      frame: f ? [Math.round(f.getBoundingClientRect().width), Math.round(f.getBoundingClientRect().height)] : null,
      circle: f ? getComputedStyle(f).borderRadius : null,
    };
  });
  const before = await style();

  // drag the picture down inside the frame
  const box = await page.evaluate(() => {
    const f = document.querySelector('[role=dialog] [role=application]').getBoundingClientRect();
    return { cx: f.x + f.width / 2, cy: f.y + f.height / 2 };
  });
  await page.mouse.move(box.cx, box.cy);
  await page.mouse.down();
  for (let i = 1; i <= 6; i++) await page.mouse.move(box.cx, box.cy + i * 12);
  await page.mouse.up();
  await wait(200);
  const dragged = await style();

  // zoom in with the slider
  await page.evaluate(() => {
    const el = document.querySelector('[role=dialog] input[type=range]');
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    set.call(el, '2.2');
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await wait(250);
  const zoomed = await style();
  const zoomValue = await page.$eval('[role=dialog] input[type=range]', (el) => el.value);

  const dlg = await page.evaluate(() => {
    const d = document.querySelector('[role=dialog] > div').getBoundingClientRect();
    return { x: Math.round(d.x), y: Math.round(d.y), width: Math.round(d.width), height: Math.round(d.height) };
  });
  await page.screenshot({ path: `${OUT}/adjust-${tag}.png`, clip: dlg });

  await page.type('[role=dialog] input:not([type=range])', 'ok');
  await page.evaluate(() => {
    const d = document.querySelector('[role=dialog]');
    [...d.querySelectorAll('button')].find((b) => b.textContent.includes('ارفع')).click();
  });
  await wait(800);
  const saved = await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('luxa.store.v1') || '{}');
    const a = st.profile?.avatar || '';
    return { len: a.length, head: a.slice(0, 30) };
  });
  const dataUrl = await page.evaluate(() => JSON.parse(localStorage.getItem('luxa.store.v1') || '{}').profile?.avatar || '');
  if (dataUrl.startsWith('data:image/jpeg;base64,')) {
    writeFileSync(`${OUT}/saved-${tag}.jpg`, Buffer.from(dataUrl.split(',')[1], 'base64'));
  }
  const dims = await page.evaluate(async () => {
    const src = JSON.parse(localStorage.getItem('luxa.store.v1') || '{}').profile?.avatar;
    const img = new Image();
    await new Promise((r) => { img.onload = r; img.src = src; });
    return [img.naturalWidth, img.naturalHeight];
  });
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'أزل الصورة');
    b?.scrollIntoView({ block: 'center' });
  });
  await wait(300);
  await page.screenshot({ path: `${OUT}/saved-row-${tag}.png` });
  out.push({ tag, before, dragged, zoomed, zoomValue, saved, dims });
  await page.close();
}
console.log(JSON.stringify(out, null, 1));
await browser.close();
