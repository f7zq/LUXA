// Walks the live build the way the owner will: open the URL, sign up, take the code the screen shows, then
// look at the signed-in pages on a phone and on a desktop. Not part of the app build.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

const URL = process.env.LIVE_URL;
const OUT = process.env.LIVE_OUT || '/tmp/live';
mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--lang=ar', '--font-render-hinting=none'],
});

const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 160)); });
await page.setViewport({ width: 390, height: 844 });
await page.evaluateOnNewDocument(() => localStorage.setItem('luxa-lang', 'ar'));
await page.goto(URL + '/', { waitUntil: 'networkidle2', timeout: 45000 });
await new Promise((r) => setTimeout(r, 700));

const filled = await page.evaluate(() => {
  const setVal = (el, v, ev = 'input') => {
    if (!el) return false;
    Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value').set.call(el, v);
    el.dispatchEvent(new Event(ev, { bubbles: true }));
    return true;
  };
  const done = {};
  const fs = document.querySelector('form fieldset');
  const genderBtn = fs && fs.querySelectorAll('button')[1];
  if (genderBtn) genderBtn.click();
  done.first = setVal(document.querySelector('input[autocomplete="given-name"]'), 'Mostafa');
  done.family = setVal(document.querySelector('input[autocomplete="family-name"]'), 'El Gohary');
  const sels = [...document.querySelectorAll('form select')];
  done.day = setVal(sels[1], '15', 'change');
  done.month = setVal(sels[2], '6', 'change');
  done.year = setVal(sels[3], '2003', 'change');
  done.username = setVal(document.querySelector('input[autocomplete="username"]'), 'mgohary7');
  done.email = setVal(document.querySelector('input[type="email"]'), 'mostafa.gohary@example.com');
  const pw = [...document.querySelectorAll('input[type="password"]')];
  done.pw1 = setVal(pw[0], 'Luxa2026Pass!');
  done.pw2 = setVal(pw[1], 'Luxa2026Pass!');
  const country = document.querySelector('input[autocomplete="country-name"]');
  done.country = setVal(country, 'مصر');
  const gov = country && country.parentElement.parentElement.querySelectorAll('input')[1];
  done.gov = setVal(gov, 'قنا');
  const cb = document.querySelector('form input[type="checkbox"]');
  if (cb) cb.click();
  done.terms = !!cb;
  return done;
});
console.log('filled: ' + JSON.stringify(filled));
await new Promise((r) => setTimeout(r, 400));
await page.screenshot({ path: `${OUT}/signup-filled-390.png` });
await page.click('form button[type="submit"]');
await new Promise((r) => setTimeout(r, 1400));
console.log('after submit: ' + JSON.stringify(await page.evaluate(() => ({ url: location.pathname, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 140) }))));
await page.screenshot({ path: `${OUT}/verify-390.png` });

const code = await page.evaluate(() => document.querySelector('[data-demo-code]')?.textContent?.trim() || '');
console.log('demo code: ' + JSON.stringify(code));
if (code) {
  await page.evaluate((v) => {
    const el = document.querySelector('form input') || document.querySelector('input');
    Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value').set.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, code);
  await new Promise((r) => setTimeout(r, 300));
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) => b.type === 'submit');
    if (btn) btn.click();
  });
  await new Promise((r) => setTimeout(r, 1600));
}
console.log('after code: ' + JSON.stringify(await page.evaluate(() => ({ url: location.pathname, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 140) }))));
// the last step asks only whether the member shows up on the leaderboard
if (await page.evaluate(() => location.pathname === '/welcome')) {
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('main button')];
    btns[btns.length - 1].click();
  });
  await new Promise((r) => setTimeout(r, 1200));
  console.log('after welcome: ' + JSON.stringify(await page.evaluate(() => ({ url: location.pathname, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 120) }))));
}
await page.screenshot({ path: `${OUT}/after-signup-390.png` });

for (const [path, w, h, name] of [
  ['/', 390, 844, 'home-390'],
  ['/', 1440, 900, 'home-1440'],
  ['/learn', 1440, 900, 'learn-1440'],
  ['/settings', 1440, 900, 'settings-1440'],
  ['/community/hub', 390, 844, 'hub-390'],
]) {
  await page.setViewport({ width: w, height: h });
  await page.goto(URL + path, { waitUntil: 'networkidle2', timeout: 45000 });
  await new Promise((r) => setTimeout(r, 900));
  const state = await page.evaluate(() => ({ url: location.pathname, nodes: document.body.querySelectorAll('*').length, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 90) }));
  await page.screenshot({ path: `${OUT}/live-${name}.png` });
  console.log(name + ' ' + JSON.stringify(state));
}
console.log('errors: ' + JSON.stringify(errors.slice(0, 6)));
await browser.close();
