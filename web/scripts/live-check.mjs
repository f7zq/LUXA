// Live check for the deployed build. Not part of the app build.
// Opens the public URL, records what actually rendered, and dumps the register form's fields so a scripted
// sign-up can fill them by name instead of by guesswork.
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

async function open(width, height, path = '/', label = 'page') {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
  await page.setViewport({ width, height });
  await page.evaluateOnNewDocument(() => localStorage.setItem('luxa-lang', 'ar'));
  await page.goto(URL + path, { waitUntil: 'networkidle2', timeout: 45000 });
  await new Promise((r) => setTimeout(r, 900));
  const info = await page.evaluate(() => ({
    url: location.pathname,
    title: document.title,
    text: (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 220),
    nodes: document.body.querySelectorAll('*').length,
  }));
  await page.screenshot({ path: `${OUT}/${label}-${width}.png`, fullPage: false });
  console.log(JSON.stringify({ label, width, ...info, errors: errors.slice(0, 5) }));
  return page;
}

const phone = await open(390, 844, '/', 'live-root-phone');
const desktop = await open(1440, 900, '/', 'live-root-desktop');
const fields = await phone.evaluate(() =>
  [...document.querySelectorAll('form select, form input, form button[type=submit]')].map((el, i) => ({
    i,
    tag: el.tagName.toLowerCase(),
    type: el.getAttribute('type') || '',
    ac: el.getAttribute('autocomplete') || '',
    ph: el.getAttribute('placeholder') || '',
    aria: el.getAttribute('aria-label') || '',
    opts: el.tagName === 'SELECT' ? [...el.options].slice(0, 3).map((o) => o.value) : undefined,
  })),
);
console.log('FIELDS ' + JSON.stringify(fields));
await browser.close();
