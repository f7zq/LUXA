// Guest browsing check against the deployed build: a signed-out visitor gets the public landing page at /, can
// open the app's public screens, and is sent to sign-in from member-only ones. Not part of the app build.
// usage: LIVE_URL=https://... node scripts/live-guest.mjs
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const URL = process.env.LIVE_URL;
const OUT = process.env.GUEST_OUT || '/tmp/guest-shots';
mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--lang=ar', '--font-render-hinting=none', '--hide-scrollbars'],
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.evaluateOnNewDocument(() => {
  try {
    localStorage.setItem('luxa.store.v1', '{}');
    localStorage.setItem('luxa-lang', 'ar');
    localStorage.removeItem('luxa.consent.terms');
    localStorage.removeItem('luxa.terms.seen');
  } catch {
    /* first document */
  }
});

const out = [];
const check = (name, ok, extra = '') => out.push(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);

async function open(route, w = 390, h = 844) {
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 2 });
  await page.goto(URL + route, { waitUntil: 'networkidle2', timeout: 45000 });
  await new Promise((r) => setTimeout(r, 900));
  return page.url().replace(URL, '');
}

const overflow = () =>
  page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));

const shots = async (name, full = false) => {
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: full });
};

// 1. The front door is the public page, not the sign-up form.
let landed = await open('/');
const landing = await page.evaluate(() => {
  const h1 = document.querySelector('h1');
  return {
    h1: h1 ? h1.textContent.trim() : '',
    registerLinks: document.querySelectorAll('a[href="/register"]').length,
    loginLinks: document.querySelectorAll('a[href="/login"]').length,
    passwordFields: document.querySelectorAll('input[type="password"]').length,
    forms: document.querySelectorAll('form').length,
  };
});
check('signed-out / stays on /', landed === '/', landed);
check('signed-out / shows the landing headline', landing.h1.length > 8, landing.h1.slice(0, 60));
check('signed-out / is not the sign-up form', landing.passwordFields === 0 && landing.registerLinks > 0, JSON.stringify(landing));
check('landing offers sign in', landing.loginLinks > 0, String(landing.loginLinks));
await shots('landing-390', true);

// 2. A guest can open the public screens.
for (const route of ['/learn', '/community/hub', '/games', '/communities', '/dictionary']) {
  const after = await open(route);
  check(`guest can open ${route}`, after === route, after);
}
await shots('learn-390');
const guestBar = await page.evaluate(() => {
  const reg = [...document.querySelectorAll('a[href="/register"]')].map((a) => a.textContent.trim());
  const login = [...document.querySelectorAll('a[href="/login"]')].map((a) => a.textContent.trim());
  return { reg, login };
});
check('guest top bar carries sign-up', guestBar.reg.length > 0, JSON.stringify(guestBar));

// 3. Member-only screens send a guest to sign-in.
for (const route of ['/settings', '/profile', '/messages', '/notifications', '/orders', '/security', '/your-data', '/admin']) {
  const after = await open(route);
  check(`guest is sent to sign-in from ${route}`, after.startsWith('/login'), after);
}

// 4. Desktop widths.
await open('/', 1440, 900);
await shots('landing-1440');
await open('/learn', 1440, 900);
await shots('learn-1440');
const bar1440 = await page.evaluate(() => ({
  reg: [...document.querySelectorAll('a[href="/register"]')].map((a) => a.textContent.trim()),
  login: [...document.querySelectorAll('a[href="/login"]')].map((a) => a.textContent.trim()),
}));
check('1440 guest top bar carries both buttons', bar1440.reg.length > 0 && bar1440.login.length > 0, JSON.stringify(bar1440));

// 5. No sideways scroll at any width a phone or laptop uses.
for (const w of [320, 360, 390, 414, 768, 1024, 1440]) {
  for (const route of ['/', '/learn']) {
    await open(route, w, 844);
    const o = await overflow();
    check(`no sideways scroll ${route} at ${w}`, o.scroll <= o.client, JSON.stringify(o));
  }
}

check('no page errors', errors.length === 0, errors.join(' | '));
console.log(out.join('\n'));
writeFileSync(`${OUT}/report.txt`, out.join('\n') + '\n');
await browser.close();
