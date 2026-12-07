/* Checks for the data paths that can lose a reader's work: the delete guard, an unreadable stored value, two tabs
   on the same account, and an older stored shape being brought forward.

   Run it against a production build:  npm run build && npm run check:data
   It starts its own server on the built dist, so nothing else has to be running. */

import puppeteer from 'puppeteer-core';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const DIST = join(ROOT, 'dist');
const PORT = 4184;
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
};

const server = createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  let file = join(DIST, normalize(url));
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(DIST, 'index.html');
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const BASE = `http://127.0.0.1:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* The same derivation the app uses, so a test account can be built with a known password. */
const PASSWORD = 'Right-Pass-123!';
async function credential(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 210000, hash: 'SHA-256' }, key, 256);
  return { salt: btoa(String.fromCharCode(...salt)), hash: btoa(String.fromCharCode(...new Uint8Array(bits))) };
}

const account = { ...(await credential(PASSWORD)), contact: 'mostafa@example.com', kind: 'email', code: '', expiresAt: 0, contactConfirmed: true, profileComplete: true, guardianConsentAt: null, createdAt: new Date().toISOString() };
const SEED = {
  account,
  signedIn: true,
  points: 420,
  profile: { name: 'مصطفى الجوهري', firstName: 'مصطفى', familyName: 'الجوهري', username: 'mostafa', email: 'mostafa@example.com', phone: '', bio: '', birthDate: '2003-07-01', gender: 'male', country: 'EG', governorate: 'قنا', avatar: '', leaderboard: false },
};

const results = [];
const check = (name, pass, detail = '') => {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};

const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--lang=ar'] });

/* 1 and 2 — the delete guard */
{
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.evaluateOnNewDocument((raw) => {
    localStorage.setItem('luxa.store.v1', raw);
    localStorage.setItem('luxa-lang', 'ar');
  }, JSON.stringify(SEED));
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(BASE + '/your-data', { waitUntil: 'domcontentloaded' });
  await sleep(1500);

  const fill = (password) =>
    page.evaluate((pw) => {
      const set = (el, v) => {
        const d = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
        d.set.call(el, v);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      const inputs = Array.from(document.querySelectorAll('input'));
      const pass = inputs.find((i) => i.type === 'password');
      const word = inputs.find((i) => i.type === 'text' && i.placeholder === 'DELETE');
      if (pass) set(pass, pw);
      if (word) set(word, 'DELETE');
    }, password);

  const clickDelete = () =>
    page.evaluate(() => {
      const btn = Array.from(document.querySelectorAll('button')).find((b) => /حذف|DELETE/.test(b.textContent || ''));
      if (!btn) return false;
      btn.click();
      return true;
    });

  await fill('definitely-not-the-password');
  await clickDelete();
  await sleep(900);
  const refused = await page.evaluate(() => ({
    said: document.body.innerText.includes('كلمة المرور غير مطابقة'),
    kept: Boolean(JSON.parse(localStorage.getItem('luxa.store.v1') || '{}').account),
  }));
  check('حذف الحساب يرفض كلمة المرور الخطأ', refused.said && refused.kept, refused.said ? 'رسالة الرفض ظهرت والحساب باقٍ' : 'لا رسالة رفض أو الحساب اختفى');

  await fill(PASSWORD);
  await clickDelete();
  await sleep(1200);
  const accepted = await page.evaluate(() => Boolean(JSON.parse(localStorage.getItem('luxa.store.v1') || '{}').account));
  check('حذف الحساب يقبل كلمة المرور الصحيحة', accepted === false, accepted ? 'الحساب لم يُحذف' : 'الحساب حُذف فعليًا');
  await ctx.close();
}

/* 3 — an unreadable stored value */
{
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('luxa.store.v1', '{this is not json');
    localStorage.setItem('luxa-lang', 'ar');
  });
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  const out = await page.evaluate(() => {
    const kept = Object.keys(localStorage).filter((k) => k.startsWith('luxa.store.v1.unreadable'));
    return {
      copies: kept.length,
      body: kept.length ? localStorage.getItem(kept[0]) : '',
      bar: document.body.innerText.includes('تعذّرت قراءة بيانات هذا المتصفح'),
      works: document.body.innerText.length > 100,
    };
  });
  check('البيانات غير المقروءة تُحفظ ولا تُمحى', out.copies === 1 && out.body === '{this is not json', `${out.copies} نسخة محفوظة`);
  check('الرسالة تظهر للمستخدم والموقع يعمل', out.bar && out.works, out.bar ? 'الرسالة ظاهرة' : 'لا رسالة');
  await ctx.close();
}

/* 4 — two tabs on the same account */
{
  const ctx = await browser.createBrowserContext();
  const one = await ctx.newPage();
  const two = await ctx.newPage();
  for (const p of [one, two]) {
    await p.evaluateOnNewDocument((raw) => {
      localStorage.setItem('luxa.store.v1', raw);
      localStorage.setItem('luxa-lang', 'ar');
    }, JSON.stringify(SEED));
    await p.setViewport({ width: 390, height: 844 });
  }
  await one.goto(BASE + '/points', { waitUntil: 'domcontentloaded' });
  await two.goto(BASE + '/points', { waitUntil: 'domcontentloaded' });
  await sleep(1800);
  await one.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('luxa.store.v1'));
    raw.points = 9999;
    localStorage.setItem('luxa.store.v1', JSON.stringify(raw));
  });
  await sleep(1500);
  const shown = await two.evaluate(() => document.body.innerText.includes('9,999') || document.body.innerText.includes('9999'));
  check('التبويبان يتزامنان', shown, shown ? 'التغيير ظهر في التبويب الثاني' : 'لم يظهر');
  await ctx.close();
}

/* 5 — an older stored shape */
{
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  const old = {
    points: 'many',
    profile: null,
    plan: 'plus',
    futureThing: { kept: true },
    posts: [{ id: 'p1', body: 'قديم', at: new Date().toISOString(), likes: 1, comments: 0, liked: false, saved: false }],
  };
  await page.evaluateOnNewDocument((raw) => {
    localStorage.setItem('luxa.store.v1', raw);
    localStorage.setItem('luxa-lang', 'ar');
  }, JSON.stringify(old));
  await page.setViewport({ width: 390, height: 844 });
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await sleep(2500);
  const out = await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('luxa.store.v1') || '{}');
    return { version: raw.version, points: raw.points, plan: raw.plan, kept: raw.futureThing, profileName: typeof raw.profile?.name, posts: Array.isArray(raw.posts) ? raw.posts.length : -1 };
  });
  check('قيمة قديمة تُقرأ بلا فقدان', out.plan === 'plus' && out.kept?.kept === true && out.posts === 1, `الخطة ${out.plan}، حقل مستقبلي محفوظ، ${out.posts} منشور`);
  check('حقل بنوع خاطئ يرجع لقيمته الافتراضية', out.points === 0, `points = ${JSON.stringify(out.points)}`);
  check('رقم إصدار التخزين يُكتب', out.version === 2, `version = ${out.version}`);
  await ctx.close();
}

await browser.close();
server.close();

const failed = results.filter((r) => !r.pass).length;
console.log(`\n${results.length - failed}/${results.length} نجحت`);
process.exit(failed ? 1 : 0);
