import puppeteer from 'puppeteer-core';
const html = '<!doctype html><html dir="rtl"><body style="margin:0;background:#0c0c0d"><div style="position:absolute;left:25px;top:100px;width:340px;height:48px;background:#191a1e"></div><div style="position:absolute;right:0;top:0;width:60px;height:60px;background:#d8b15e"></div></body></html>';
for (const flags of [[], ['--hide-scrollbars'], ['--font-render-hinting=none']]) {
  const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage',...flags] });
  const p = await b.newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: false, hasTouch: false });
  await p.setContent(html);
  await p.screenshot({ path: '/downloads/shots/mini' + flags.length + '.png', fullPage: true });
  const m = await p.evaluate(()=>{const r=document.querySelector('div').getBoundingClientRect();return {x:r.x,w:r.width,sw:document.documentElement.scrollWidth}});
  console.log(JSON.stringify(flags), JSON.stringify(m));
  await b.close();
}
