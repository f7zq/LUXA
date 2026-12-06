// Reachability crawl for the wired navigation. Not part of the app build.
// Starts at the routes a visitor can open directly and follows every link the page draws, then reports the
// addresses this build has that nothing reached.
import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';

const app = readFileSync('src/App.tsx', 'utf8');
const built = [...app.matchAll(/^  '([^']+)': /gm)].map((m) => m[1]);
const mock = [...readFileSync('src/mockups.ts', 'utf8').matchAll(/route: '([^']+)'/g)].map((m) => m[1]);
const routes = [...new Set([...built, ...mock])];
const open = ['/register', '/login', '/verify', '/reset', '/reset/new', '/landing', '/terms', '/welcome'];

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--lang=ar'],
});
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844 });
const store = process.env.LUXA_STORE;
if (store) await page.evaluateOnNewDocument((v) => localStorage.setItem('luxa.store.v1', v), store);
const lang = process.env.LUXA_LANG;
if (lang) await page.evaluateOnNewDocument((l) => localStorage.setItem('luxa-lang', l), lang);

const seen = new Map(); // route -> where it was found
const queue = [...new Set([...open, ...(store ? ['/'] : [])])];
for (const r of queue) seen.set(r, 'entry');
const norm = (href) => {
  const u = new URL(href, 'http://x');
  return u.pathname;
};
const match = (p) => routes.find((r) => r === p) ?? (p.startsWith('/u/') ? '/u/:handle' : null);

while (queue.length) {
  const r = queue.shift();
  await page.goto('http://127.0.0.1:5180' + r, { waitUntil: 'domcontentloaded', timeout: 20000 });
  await new Promise((res) => setTimeout(res, 350));
  const hrefs = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')));
  for (const h of hrefs) {
    if (!h || !h.startsWith('/')) continue;
    const p = norm(h);
    const key = match(p);
    if (!key) continue;
    if (!seen.has(key)) {
      seen.set(key, r);
      queue.push(key === '/u/:handle' ? p : key);
    }
  }
}

const unreached = routes.filter((r) => !seen.has(r));
console.log('routes in this build:', routes.length);
console.log('reached:', routes.filter((r) => seen.has(r)).length);
console.log('UNREACHED:', unreached.map((r) => r + (built.includes(r) ? ' (built)' : ' (pending)')).join(', ') || 'none');
console.log('unbuilt-but-reached:', routes.filter((r) => seen.has(r) && !built.includes(r)).length);
await browser.close();
