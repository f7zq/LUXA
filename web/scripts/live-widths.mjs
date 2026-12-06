// Width sweep against the deployed build: horizontal overflow, elements past the viewport edge, and clipped
// text on five screens at every width the owner asked about. Not part of the app build.
import puppeteer from 'puppeteer-core';
import { mkdirSync, readFileSync } from 'node:fs';

const URL = process.env.LIVE_URL;
const OUT = process.env.WIDTH_OUT || '/tmp/widths';
const ROUTES = (process.env.WIDTH_ROUTES || '/,/review,/community/hub,/settings,/notifications').split(',');
const WIDTHS = (process.env.WIDTHS || '320,360,390').split(',').map(Number);
mkdirSync(OUT, { recursive: true });
const store = process.env.LUXA_STORE || readFileSync('/tmp/seeds/male.json', 'utf8');

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--lang=ar', '--font-render-hinting=none', '--hide-scrollbars'],
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.evaluateOnNewDocument((v) => {
  localStorage.setItem('luxa.store.v1', v);
  localStorage.setItem('luxa-lang', 'ar');
}, store);

const probe = () => {
  const vw = window.innerWidth;
  const doc = document.documentElement;
  const over = doc.scrollWidth - vw;
  const label = (el) => el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(/\s+/).slice(0, 2).join('.') : '');
  const outside = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    if (r.right > vw + 1.5 || r.left < -1.5) outside.push({ el: label(el), left: Math.round(r.left), right: Math.round(r.right), text: (el.textContent || '').trim().slice(0, 24) });
    if (outside.length > 6) break;
  }
  const clipped = [];
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    if (!/hidden|clip/.test(cs.overflowX) || el.children.length) continue;
    if (el.scrollWidth > el.clientWidth + 2 && (el.textContent || '').trim()) clipped.push({ el: label(el), sw: el.scrollWidth, cw: el.clientWidth, text: (el.textContent || '').trim().slice(0, 24) });
    if (clipped.length > 4) break;
  }
  return { vw, over, outside, clipped, height: doc.scrollHeight };
};

for (const w of WIDTHS) {
  await page.setViewport({ width: w, height: w < 700 ? 844 : 900 });
  for (const r of ROUTES) {
    await page.goto(URL + r, { waitUntil: 'networkidle2', timeout: 45000 });
    await new Promise((res) => setTimeout(res, 650));
    const res = await page.evaluate(probe);
    const slug = r === '/' ? 'root' : r.replace(/\//g, '_').replace(/^_/, '');
    await page.screenshot({ path: `${OUT}/${slug}-${w}.png` });
    console.log(JSON.stringify({ w, route: r, ...res }));
  }
}
console.log('errors: ' + JSON.stringify(errors.slice(0, 4)));
await browser.close();
