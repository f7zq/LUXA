import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars'] });
const page = await b.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
await page.evaluateOnNewDocument(() => { localStorage.setItem('luxa-theme','dark'); localStorage.setItem('luxa-lang','ar'); });
for (const [route, clickText, out] of [['/notifications','التفضيلات','/downloads/luxa-notif/toast-prefs-390.png'],['/profile/settings','التحقق بخطوتين','/downloads/luxa-notif/toast-settings-390.png']]) {
  await page.goto('http://localhost:5180' + route, { waitUntil: 'networkidle0' });
  await new Promise(r => setTimeout(r, 400));
  if (route === '/notifications') {
    await page.evaluate((t) => { [...document.querySelectorAll('button')].find(b => b.textContent.includes(t))?.click(); }, clickText);
    await new Promise(r => setTimeout(r, 250));
    await page.evaluate(() => { [...document.querySelectorAll('button')].find(b => b.textContent.includes('22:00'))?.click(); });
  } else {
    await page.evaluate((t) => { [...document.querySelectorAll('button')].find(b => b.textContent.includes(t))?.click(); }, clickText);
  }
  await new Promise(r => setTimeout(r, 300));
  const box = await page.evaluate(() => { const t = document.querySelector('[role="status"]'); if (!t) return null; const b = t.getBoundingClientRect(); const h1 = document.querySelector('main h1')?.getBoundingClientRect(); return { toast: [Math.round(b.top), Math.round(b.bottom)], title: h1 ? [Math.round(h1.top), Math.round(h1.bottom)] : null }; });
  console.log(route, JSON.stringify(box));
  await page.screenshot({ path: out });
}
await b.close();
