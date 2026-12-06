import puppeteer from 'puppeteer-core';
const URL = 'https://luxa-d8f786ba04.surge.sh';
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--hide-scrollbars','--lang=ar'] });
const page = await browser.newPage();
await page.evaluateOnNewDocument(() => { localStorage.setItem('luxa.store.v1','{}'); localStorage.setItem('luxa-lang','ar'); localStorage.setItem('luxa-theme','dark'); });
for (const [w,h] of [[390,844],[1280,800],[1440,900],[1920,1080]]) {
  await page.setViewport({ width: w, height: h });
  await page.goto(URL + '/', { waitUntil: 'networkidle2', timeout: 45000 });
  await new Promise(r => setTimeout(r, 700));
  const geo = await page.evaluate(() => {
    const main = document.querySelector('main');
    const rows = [...main.children].map(el => { const r = el.getBoundingClientRect(); return { top: Math.round(r.top + scrollY), h: Math.round(r.height) }; });
    const f = document.querySelector('footer').getBoundingClientRect();
    return { docH: document.documentElement.scrollHeight, rows, gaps: rows.slice(1).map((r,i) => r.top - (rows[i].top + rows[i].h)), footerBottom: Math.round(f.bottom + scrollY), vh: innerHeight };
  });
  console.log(w + 'x' + h, JSON.stringify(geo));
  if (w === 1280) await page.screenshot({ path: '/downloads/luxa-landing/live-1280-dark.png' });
  if (w === 1920) await page.screenshot({ path: '/downloads/luxa-landing/live-1920x1080-dark.png' });
}
await browser.close();
