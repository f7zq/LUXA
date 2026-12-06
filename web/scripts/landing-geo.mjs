import puppeteer from 'puppeteer-core';
const base = process.env.BASE || 'http://127.0.0.1:5180';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--hide-scrollbars'] });
const page = await browser.newPage();
await page.evaluateOnNewDocument(() => { localStorage.setItem('luxa.store.v1','{}'); localStorage.setItem('luxa-lang','ar'); });
for (const [w,h] of [[390,844],[1280,800],[1440,900],[1920,1080]]) {
  await page.setViewport({ width: w, height: h });
  await page.goto(base + '/', { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 700));
  const geo = await page.evaluate(() => {
    const main = document.querySelector('main');
    const rows = [...main.children].map((el) => { const r = el.getBoundingClientRect(); return { tag: el.tagName.toLowerCase(), top: Math.round(r.top + window.scrollY), h: Math.round(r.height) }; });
    const gaps = rows.slice(1).map((r, i) => r.top - (rows[i].top + rows[i].h));
    return { docH: document.documentElement.scrollHeight, rows, gaps, footerH: Math.round(document.querySelector('footer').getBoundingClientRect().height) };
  });
  console.log(w + 'x' + h, JSON.stringify(geo));
}
await browser.close();
