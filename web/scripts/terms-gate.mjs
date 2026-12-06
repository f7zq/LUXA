// Checks the agreement bar on the terms page: shut at the top of the document, open once the reader reaches
// the end, and shut again on a later visit even when this device already has a record. Not part of the build.
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

const base = process.env.BASE || 'http://127.0.0.1:5180';
const OUT = process.env.OUT || '/tmp/terms';
mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--lang=ar', '--font-render-hinting=none', '--hide-scrollbars'],
});
const out = [];
const probe = () => {
  const bar = document.querySelector('.fixed.inset-x-0.bottom-0');
  const btn = bar?.querySelector('button');
  if (!btn) return { found: false };
  const cs = getComputedStyle(btn);
  return {
    found: true,
    disabled: btn.disabled,
    label: btn.textContent.trim(),
    stateLine: bar.querySelector('p')?.textContent.trim(),
    gold: cs.backgroundImage !== 'none',
    bg: cs.backgroundColor,
    color: cs.color,
  };
};

for (const [w, h, tag] of [[390, 844, '390'], [1280, 800, '1280']]) {
  for (const withRecord of [false, true]) {
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: h });
    await page.evaluateOnNewDocument((rec) => {
      localStorage.setItem('luxa-lang', 'ar');
      localStorage.setItem('luxa-theme', 'dark');
      localStorage.removeItem('luxa.consent.terms');
      if (rec) localStorage.setItem('luxa.consent.terms', JSON.stringify({ at: new Date().toISOString(), version: '2026-12' }));
    }, withRecord);
    await page.goto(base + '/terms?from=/register', { waitUntil: 'networkidle2' });
    await wait(700);
    const top = await page.evaluate(probe);
    const name = `terms-top-${tag}${withRecord ? '-record' : ''}`;
    await page.screenshot({ path: `${OUT}/${name}.png` });

    // a press while shut must not go anywhere
    await page.evaluate(() => document.querySelector('.fixed.inset-x-0.bottom-0 button')?.click());
    await wait(400);
    const afterPress = page.url();

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await wait(600);
    const bottom = await page.evaluate(probe);
    await page.screenshot({ path: `${OUT}/terms-bottom-${tag}${withRecord ? '-record' : ''}.png` });

    out.push({ tag, withRecord, top, urlAfterDisabledPress: afterPress.split('/terms')[1] || '/', bottom });
    await page.close();
  }
}

console.log(JSON.stringify(out, null, 1));
await browser.close();
