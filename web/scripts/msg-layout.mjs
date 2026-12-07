import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const base = process.env.BASE || 'http://127.0.0.1:5180';
const OUT = process.env.OUT || '/tmp/msglay';
mkdirSync(OUT, { recursive: true });
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--font-render-hinting=none','--hide-scrollbars'] });
for (const [w, h, tag] of [[1920, 1000, '1920'], [1440, 900, '1440'], [1280, 800, '1280'], [1024, 768, '1024'], [390, 844, '390']]) {
  for (const route of ['/messages/thread', '/messages']) {
    const page = await browser.newPage();
    await page.setViewport({ width: w, height: h });
    await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); }, store);
    await page.goto(base + route, { waitUntil: 'networkidle2' });
    await wait(800);
    const geo = await page.evaluate(() => {
      const b = (el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; };
      const main = document.querySelector('main');
      const wrap = main.firstElementChild && main.firstElementChild.matches('.card') ? main.firstElementChild : main.querySelector(':scope > div');
      const card = document.querySelector('.card');
      const ul = document.querySelector('ul');
      const thread = [...document.querySelectorAll('section.card')].find((el) => el.querySelector('input[data-send-input]'));
      return {
        vw: innerWidth, vh: innerHeight,
        pageScroll: document.documentElement.scrollHeight - innerHeight,
        main: b(main),
        wrap: wrap ? { ...b(wrap), disp: getComputedStyle(wrap).display } : null,
        listCard: card ? b(card) : null,
        listScroll: ul ? { ch: ul.clientHeight, sh: ul.scrollHeight } : null,
        thread: thread ? b(thread) : null,
        sideCol: !!document.querySelector('aside:last-of-type'),
        navCols: getComputedStyle(main.parentElement).gridTemplateColumns,
      };
    });
    await page.screenshot({ path: `${OUT}/${route.replace(/\//g, '_')}-${tag}.png` });
    console.log(tag, route, JSON.stringify(geo));
    await page.close();
  }
}
await browser.close();
