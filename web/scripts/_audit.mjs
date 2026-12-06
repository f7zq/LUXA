import puppeteer from 'puppeteer-core';
import { appendFileSync } from 'node:fs';
const [out, theme, lang, width, routesArg] = process.argv.slice(2);
const routes = routesArg.split(',');
const W = Number(width);
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars','--lang=ar'] });
const p = await browser.newPage();
await p.setViewport({ width: W, height: W === 390 ? 844 : 900 });
await p.evaluateOnNewDocument((t,l) => {
  localStorage.setItem('luxa-theme', t); localStorage.setItem('luxa-lang', l);
  localStorage.setItem('luxa.consent.terms', JSON.stringify({ at: '2026-12-01T00:00:00Z', version: '2026-12' }));
}, theme, lang);
const SEL = 'a[href], button, input:not([type=hidden]), select, textarea, [role="button"], [role="tab"]';
const fp = () => {
  const inputs = [...document.querySelectorAll('input')].map(i => i.type + ':' + i.checked).join(',');
  const pressed = [...document.querySelectorAll('[aria-pressed],[aria-expanded]')].map(e => (e.getAttribute('aria-pressed')||'') + '/' + (e.getAttribute('aria-expanded')||'')).join(',');
  return { url: location.pathname + location.search, textLen: document.body.innerText.length, inputs, pressed,
    overlay: !!document.querySelector('[role="dialog"],[aria-modal="true"]'),
    notice: (document.querySelector('[role="status"]')?.innerText || '').trim().replace(/\s+/g,' ').slice(0,70) };
};
for (const route of routes) {
  await p.goto('http://127.0.0.1:5180' + route, { waitUntil: 'domcontentloaded' });
  await new Promise(r => setTimeout(r, 350));
  const list = await p.evaluate((sel) => {
    const els = [...document.querySelectorAll(sel)].filter(e => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden'; });
    return els.map((e, i) => ({
      i, tag: e.tagName.toLowerCase(), type: e.getAttribute('type') || '', href: e.getAttribute('href') || '',
      aria: e.getAttribute('aria-label') || '', text: (e.innerText || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 48),
      disabled: e.disabled === true || e.getAttribute('aria-disabled') === 'true',
    }));
  }, SEL);
  const groups = new Map();
  for (const el of list) {
    const k = [el.tag, el.href, el.aria, el.text, el.type].join('|');
    if (!groups.has(k)) groups.set(k, { ...el, count: 1 }); else groups.get(k).count++;
  }
  for (const el of groups.values()) {
    let outcome = {};
    try {
      await p.goto('http://127.0.0.1:5180' + route, { waitUntil: 'domcontentloaded' });
      await new Promise(r => setTimeout(r, 200));
      const before = await p.evaluate(fp);
      const handle = await p.evaluateHandle((sel, idx) => {
        const els = [...document.querySelectorAll(sel)].filter(e => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== 'hidden'; });
        return els[idx];
      }, SEL, el.i);
      await handle.asElement().evaluate(e => e.scrollIntoView({ block: 'center' }));
      await handle.asElement().click({ delay: 5 });
      await new Promise(r => setTimeout(r, 300));
      const after = await p.evaluate(fp);
      outcome = { url: after.url, notice: after.notice, overlay: after.overlay,
        changed: after.url !== before.url || Math.abs(after.textLen - before.textLen) > 3 || after.inputs !== before.inputs || after.pressed !== before.pressed || after.overlay };
    } catch (e) { outcome = { error: String(e).slice(0, 90), changed: false }; }
    appendFileSync(out, JSON.stringify({ route, combo: `${theme}-${lang}-${W}`, tag: el.tag, type: el.type, href: el.href, aria: el.aria, text: el.text, disabled: el.disabled, count: el.count, outcome }) + '\n');
  }
}
await browser.close();
