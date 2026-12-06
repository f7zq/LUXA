// QA sweep: every route, both widths, both themes, both languages. Captures a full-page shot and measures the
// things a person would otherwise have to eyeball one screen at a time. Not part of the app build.
import puppeteer from 'puppeteer-core';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';

const routes = readFileSync(new URL('./qa-routes.txt', import.meta.url), 'utf8').split('\n').filter(Boolean);
const out = process.env.QA_OUT || '/downloads/luxa-qa';
mkdirSync(out, { recursive: true });
const only = process.env.QA_ROUTES ? process.env.QA_ROUTES.split(',') : routes;
const combos = (process.env.QA_COMBOS || 'dark-ar-390,light-ar-390,dark-en-390,light-en-390,dark-ar-1440,light-ar-1440,dark-en-1440,light-en-1440').split(',');
const SEED = readFileSync(new URL('./qa-seed.json', import.meta.url), 'utf8');

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none', '--hide-scrollbars'],
});
const page = await browser.newPage();
let consoleErrors = [];
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 300)); });
page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + String(e.message).slice(0, 300)));

const probe = () => {
  const W = window.innerWidth;
  const txt = (el) => (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const name = (el) => el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(/\s+/).slice(0, 2).join('.') : '');
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(',').map((x) => parseFloat(x));
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const bgOf = (el) => {
    let n = el;
    while (n && n !== document.documentElement) {
      const c = parse(getComputedStyle(n).backgroundColor);
      if (c && c.a > 0.5) return c;
      n = n.parentElement;
    }
    const bodyBg = parse(getComputedStyle(document.body).backgroundColor);
    return bodyBg && bodyBg.a > 0.5 ? bodyBg : { r: 255, g: 255, b: 255, a: 1 };
  };
  const isAr = /[\u0600-\u06FF]/;

  const overflow = [];
  const small = [];
  const nameless = [];
  const lowContrast = [];
  const broken = [];
  const arabic = [];
  const clipped = [];

  const all = Array.from(document.querySelectorAll('body *'));
  for (const el of all) {
    const st = getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden' || st.opacity === '0') continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    const inScroller = (() => {
      let n = el.parentElement;
      while (n && n !== document.body) {
        const ox = getComputedStyle(n).overflowX;
        if (ox === 'auto' || ox === 'scroll') return true;
        n = n.parentElement;
      }
      return false;
    })();
    if ((r.right > W + 2 || r.left < -2) && !inScroller) {
      if (overflow.length < 25) overflow.push({ el: name(el), text: txt(el), left: Math.round(r.left), right: Math.round(r.right) });
    }
    const interactive = el.matches('button, a, input, select, textarea, [role="button"], [role="tab"], [role="switch"]');
    if (interactive) {
      if ((r.width < 32 || r.height < 32) && r.width > 0 && small.length < 15) small.push({ el: name(el), text: txt(el), w: Math.round(r.width), h: Math.round(r.height) });
      const labelledByWrapper = el.closest('label') !== null || (el.labels && el.labels.length > 0);
      const label = (el.getAttribute('aria-label') || el.getAttribute('title') || txt(el)).trim();
      if (!label && labelledByWrapper) continue;
      if (!label && nameless.length < 15) nameless.push({ el: name(el), html: el.outerHTML.slice(0, 120) });
    }
    // text node contrast
    const hasOwnText = Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
    if (hasOwnText) {
      const fg = parse(st.color);
      if (fg) {
        const bg = bgOf(el);
        const L1 = lum(fg), L2 = lum(bg);
        const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
        const size = parseFloat(st.fontSize);
        const bold = parseInt(st.fontWeight, 10) >= 700;
        const large = size >= 24 || (bold && size >= 18.66);
        const need = large ? 3 : 4.5;
        if (ratio < need - 0.01 && lowContrast.length < 20) {
          lowContrast.push({ el: name(el), text: txt(el), ratio: Math.round(ratio * 100) / 100, need, size, color: st.color, bg: `rgb(${bg.r},${bg.g},${bg.b})` });
        }
      }
    }
    if (el.tagName === 'IMG' && el.complete && el.naturalWidth === 0 && broken.length < 10) broken.push(el.getAttribute('src'));
    if (!/sr-only/.test(el.className || '') && el.scrollWidth > el.clientWidth + 2 && st.overflowX !== 'auto' && st.overflowX !== 'scroll' && st.textOverflow !== 'ellipsis' && el.children.length === 0 && clipped.length < 15) {
      clipped.push({ el: name(el), text: txt(el), scrollW: el.scrollWidth, clientW: el.clientWidth });
    }
  }
  // Arabic leaks in the English UI
  if (document.documentElement.lang === 'en' || document.documentElement.dir === 'ltr') {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode()) && arabic.length < 20) {
      const t = n.textContent.trim();
      if (t.length > 1 && isAr.test(t)) arabic.push({ text: t.slice(0, 60), parent: n.parentElement ? name(n.parentElement) : '' });
    }
  }
  return {
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: W,
    docHeight: document.documentElement.scrollHeight,
    lang: document.documentElement.lang,
    dir: document.documentElement.dir,
    overflow, small, nameless, lowContrast, broken, arabic, clipped,
  };
};

const report = [];
for (const combo of combos) {
  const [theme, lang, width] = combo.split('-');
  for (const route of only) {
    consoleErrors = [];
    await page.setViewport({ width: Number(width), height: 900, deviceScaleFactor: 1 });
    await page.evaluateOnNewDocument((t, l, s) => {
      try {
        localStorage.setItem('luxa-theme', t);
        localStorage.setItem('luxa-lang', l);
        localStorage.setItem('luxa.store.v1', s);
        localStorage.setItem('luxa.consent.terms', JSON.stringify({ at: '2026-12-01T00:00:00Z', version: '2026-12' }));
      } catch { /* first document */ }
    }, theme, lang, SEED);
    let err = '';
    try {
      await page.goto('http://127.0.0.1:5180' + route, { waitUntil: 'load', timeout: 25000 });
      await new Promise((r) => setTimeout(r, 160));
    } catch (e) { err = String(e.message).slice(0, 200); }
    const metrics = await page.evaluate(probe);
    const slug = (route === '/' ? 'root' : route.replace(/\//g, '_').replace(/^_/, ''));
    const file = `${out}/${slug}-${width}-${theme}-${lang}.png`;
    const box = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }));
    const client = await page.createCDPSession();
    await client.send('Emulation.setDeviceMetricsOverride', { width: Number(width), height: Math.min(box.h, 6000), deviceScaleFactor: 1, mobile: Number(width) < 500 });
    await page.screenshot({ path: file, captureBeyondViewport: true });
    await client.send('Emulation.clearDeviceMetricsOverride');
    report.push({ route, combo, file, navError: err, consoleErrors: [...new Set(consoleErrors)], ...metrics });
    console.log(route, combo, 'h=' + box.h, 'err=' + consoleErrors.length);
  }
}
writeFileSync(`${out}/report-${combos[0]}.json`, JSON.stringify(report, null, 1));
await browser.close();
