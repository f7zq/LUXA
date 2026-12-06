// Throwaway probe for the terms-box rule: the box stays locked until the terms page has been opened.
// usage: node scripts/terms-check.mjs [baseUrl]
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const base = process.argv[2] ?? 'http://127.0.0.1:5180';
const out = process.env.TERMS_OUT || '/tmp/terms-shots';
mkdirSync(out, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--lang=ar', '--hide-scrollbars'],
});

const results = [];
const check = (name, ok, extra = '') => {
  results.push(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);
};

const ctx = browser.defaultBrowserContext();
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));

const box = async (p) =>
  p.evaluate(() => {
    const label = [...document.querySelectorAll('label')].find((l) => l.querySelector('a[href^="/terms"]'));
    const el = label?.querySelector('input[type="checkbox"]');
    if (!el) return null;
    const hint = document.getElementById('terms-locked');
    return { disabled: el.disabled, checked: el.checked, hint: hint ? hint.textContent.trim() : null };
  });

const shootRow = async (p, name) => {
  const rect = await p.evaluate(() => {
    const label = [...document.querySelectorAll('label')].find((l) => l.querySelector('a[href^="/terms"]'));
    const block = label?.parentElement ?? label;
    const r = block?.getBoundingClientRect();
    return r ? { x: r.x + window.scrollX, y: r.y + window.scrollY, w: r.width, h: r.height } : null;
  });
  await new Promise((r) => setTimeout(r, 400));
  const rect2 = await p.evaluate(() => {
    const label = [...document.querySelectorAll('label')].find((l) => l.querySelector('a[href^="/terms"]'));
    const block = label?.parentElement ?? label;
    const r = block?.getBoundingClientRect();
    return r ? { x: r.x + window.scrollX, y: r.y + window.scrollY, w: r.width, h: r.height } : null;
  });
  if (!rect || !rect2) return;
  const pad = 16;
  const clip = {
    x: Math.max(0, rect2.x - pad),
    y: Math.max(0, rect2.y - pad),
    width: Math.min(390, rect2.w + pad * 2),
    height: Math.max(20, rect2.h + pad * 2),
  };
  console.log('clip', name, JSON.stringify(clip));
  try {
    const data = await p.screenshot({ clip, captureBeyondViewport: true, encoding: 'base64' });
    writeFileSync(`${out}/${name}.png`, Buffer.from(data, 'base64'));
  } catch (e) {
    console.log('clip failed', name, String(e));
  }
};

// 1. First visit: the box is locked and says why.
await page.goto(base + '/register', { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 600));
let b = await box(page);
check('first visit: box locked', b?.disabled === true, JSON.stringify(b));
check('first visit: hint shown', typeof b?.hint === 'string' && b.hint.length > 0);
await shootRow(page, 'locked-390');
await page.screenshot({ path: `${out}/register-locked-390.png` });

// 2. Submitting while locked still stops at the box.
const before = page.url();
await page.evaluate(() => {
  const form = document.querySelector('form');
  const btn = form?.querySelector('button[type="submit"]');
  btn?.click();
});
await new Promise((r) => setTimeout(r, 400));
check('locked submit stays on the form', page.url() === before, page.url());

// 3. The terms opened in a second tab count.
const tab = await browser.newPage();
await tab.setViewport({ width: 390, height: 844 });
await tab.goto(base + '/terms', { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 500));
await tab.close();
await page.bringToFront();
await new Promise((r) => setTimeout(r, 600));
b = await box(page);
check('after a second tab opened the terms: box unlocked', b?.disabled === false, JSON.stringify(b));
check('after unlock: hint gone', b?.hint === null);

// 4. It is checkable, and stays unlocked after a reload.
await page.evaluate(() => {
  const label = [...document.querySelectorAll('label')].find((l) => l.querySelector('a[href^="/terms"]'));
  label?.querySelector('input[type="checkbox"]')?.click();
});
b = await box(page);
check('box checks', b?.checked === true, JSON.stringify(b));
await page.reload({ waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 600));
b = await box(page);
check('after reload: still unlocked', b?.disabled === false, JSON.stringify(b));
await shootRow(page, 'unlocked-390');

// 5. Fresh browser storage, the in-tab route through the terms page.
const page2 = await browser.newPage();
await page2.setViewport({ width: 390, height: 844 });
await page2.goto(base + '/register', { waitUntil: 'networkidle2' });
await page2.evaluate(() => {
  const a = [...document.querySelectorAll('a')].find((x) => (x.getAttribute('href') ?? '').startsWith('/terms'));
  a?.click();
});
await new Promise((r) => setTimeout(r, 900));
check('terms link opens the terms page', page2.url().includes('/terms'), page2.url());
await page2.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
await new Promise((r) => setTimeout(r, 800));
const accepted = await page2.evaluate(() => {
  const btn = document.querySelector('button[aria-describedby="consent-state"]');
  if (!btn || btn.disabled) return false;
  btn.click();
  return true;
});
await new Promise((r) => setTimeout(r, 900));
check('agreeing on the terms returns to the form', page2.url().endsWith('/register'), page2.url() + ' clicked=' + accepted);
b = await box(page2);
check('back on the form: box unlocked', b?.disabled === false, JSON.stringify(b));
await page2.screenshot({ path: `${out}/register-unlocked-390.png` });

check('no page errors', errs.length === 0, errs.join(' | '));
console.log(results.join('\n'));
await browser.close();
