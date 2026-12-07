import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
await page.goto('https://luxa-d8f786ba04.surge.sh/', { waitUntil: 'networkidle2' });
await wait(900);
const composer = await page.$('textarea[aria-label]');
await composer.type('منشور تجربة للتعديل والحذف');
await wait(200);
const pub = await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((el) => el.textContent.trim() === 'نشر' && !el.disabled); if (!b) return false; b.click(); return true; });
await wait(700);
const hasPost = await page.evaluate(() => document.body.textContent.includes('منشور تجربة للتعديل والحذف'));
console.log('published', pub, hasPost);
const openMenu = () => page.evaluate(() => {
  const art = [...document.querySelectorAll('article')].find((a) => a.textContent.includes('منشور تجربة'));
  if (!art) return 'no article';
  const btn = [...art.querySelectorAll('button')].find((b) => b.getAttribute('aria-label'));
  if (!btn) return 'no button';
  btn.click();
  return btn.getAttribute('aria-label');
});
const box = await page.evaluate(() => {
  const art = [...document.querySelectorAll('article')].find((a) => a.textContent.includes('منشور تجربة'));
  const btn = [...art.querySelectorAll('button')].find((b) => b.getAttribute('aria-label'));
  const r = btn.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
});
await page.mouse.click(box.x, box.y);
await wait(600);
const rows = await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"]')].map((el) => el.textContent.trim()));
console.log('rows', JSON.stringify(rows));
await page.screenshot({ path: '/downloads/luxa-cols2/post-menu-1280.png' });
const clickText = async (txt, sel = 'button') => {
  const box = await page.evaluate(({ txt, sel }) => {
    const el = [...document.querySelectorAll(sel)].find((e) => e.textContent.trim().includes(txt));
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, { txt, sel });
  if (!box) return false;
  await page.mouse.click(box.x, box.y);
  return true;
};
console.log('edit clicked', await clickText('تعديل المنشور', '[role="menuitem"]'));
await new Promise((r) => setTimeout(r, 500));
const editing = await page.evaluate(() => !!document.querySelector('article textarea'));
await page.screenshot({ path: '/downloads/luxa-cols2/post-editing-1280.png' });
await page.evaluate(() => {
  const ta = document.querySelector('article textarea');
  const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
  set.call(ta, 'منشور تجربة بعد التعديل');
  ta.dispatchEvent(new Event('input', { bubbles: true }));
});
await new Promise((r) => setTimeout(r, 300));
console.log('save clicked', await clickText('حفظ التعديل'));
await new Promise((r) => setTimeout(r, 600));
const afterEdit = await page.evaluate(() => document.body.textContent.includes('منشور تجربة بعد التعديل'));
// delete
const box2 = await page.evaluate(() => {
  const art = [...document.querySelectorAll('article')].find((a) => a.textContent.includes('منشور تجربة بعد التعديل'));
  const btn = [...art.querySelectorAll('button')].find((b) => b.getAttribute('aria-label'));
  const r = btn.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
});
await page.mouse.click(box2.x, box2.y);
await new Promise((r) => setTimeout(r, 500));
console.log('delete clicked', await clickText('حذف المنشور', '[role="menuitem"]'));
await new Promise((r) => setTimeout(r, 500));
const asked = await page.evaluate(() => document.body.textContent.includes('تحذف المنشور نهائيًا؟'));
await page.screenshot({ path: '/downloads/luxa-cols2/post-delete-ask-1280.png' });
console.log('confirm clicked', await clickText('حذف'));
await new Promise((r) => setTimeout(r, 600));
const gone = await page.evaluate(() => !document.body.textContent.includes('منشور تجربة بعد التعديل'));
console.log(JSON.stringify({ editing, afterEdit, asked, gone }));
await browser.close();
