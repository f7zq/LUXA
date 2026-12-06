// Screenshot harness for the mockup comparison. Not part of the app build.
// Chrome's own full-page capture shifts RTL documents sideways, so the page is measured first and then captured
// through CDP at the exact document size.
// usage: node scripts/shot.mjs <outdir> <width> [<height>] <route> [route...]
// LUXA_THEME=light|dark and LUXA_LANG=ar|en set the saved preference before the page loads, so the same
// harness captures every theme and language combination.
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const [outdir, w, ...rest] = args;
const routes = rest.filter((a) => a.startsWith('/'));
const baseHeight = Number(rest.find((a) => /^\d+$/.test(a)) ?? 844);
mkdirSync(outdir, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none', '--lang=ar', '--hide-scrollbars'],
});
const page = await browser.newPage();
const logs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
const client = await page.createCDPSession();
if (process.env.LUXA_REDUCED === '1') {
  await client.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
}
const theme = process.env.LUXA_THEME;
const lang = process.env.LUXA_LANG;
if (theme || lang) {
  await page.evaluateOnNewDocument(
    (t, l) => {
      if (t) localStorage.setItem('luxa-theme', t);
      if (l) localStorage.setItem('luxa-lang', l);
    },
    theme,
    lang,
  );
}

if (process.env.LUXA_STORE) {
  const seed = process.env.LUXA_STORE;
  await page.evaluateOnNewDocument((v) => { try { localStorage.setItem('luxa.store.v1', v); } catch { /* first document */ } }, seed);
}

const viewportOnly = process.env.LUXA_VIEWPORT === '1';
const scrollTo = process.env.LUXA_SCROLL;
const tag = process.env.LUXA_TAG ? '-' + process.env.LUXA_TAG : '';
if (process.env.LUXA_CONSENT) {
  const record = JSON.stringify({ at: new Date().toISOString(), version: '2026-12' });
  await page.evaluateOnNewDocument((v) => { try { localStorage.setItem('luxa.consent.terms', v); } catch { /* first document */ } }, record);
}

for (const r of routes) {
  await page.setViewport({ width: Number(w), height: baseHeight, deviceScaleFactor: 1 });
  await page.goto('http://127.0.0.1:5180' + r, { waitUntil: 'networkidle2', timeout: 30000 });
  await new Promise((res) => setTimeout(res, 700));
  const clicks = process.env.LUXA_CLICK;
  if (clicks) {
    for (const sel of clicks.split(',')) {
      await page.click(sel.trim());
      await new Promise((res) => setTimeout(res, 500));
    }
  }
  const h = await page.evaluate(() => Math.ceil(document.documentElement.scrollHeight));
  if (!viewportOnly) {
    await page.setViewport({ width: Number(w), height: Math.max(baseHeight, h), deviceScaleFactor: 1 });
    await new Promise((res) => setTimeout(res, 350));
  }
  if (scrollTo === 'bottom') {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await new Promise((res) => setTimeout(res, 600));
  }
  const { data } = await client.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const suffix = [theme, lang].filter(Boolean).join('-');
  const name =
    ((r.split('?')[0]) === '/' ? 'root' : r.split('?')[0].replace(/\//g, '_').replace(/^_/, '')) + '-' + w + (suffix ? '-' + suffix : '') + tag + '.png';
  writeFileSync(outdir + '/' + name, Buffer.from(data, 'base64'));
  console.log(name, JSON.stringify({ w: Number(w), h }));
}
for (const l of logs.slice(0, 20)) console.log(l);
await browser.close();
