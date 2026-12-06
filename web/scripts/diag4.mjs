import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--font-render-hinting=none','--lang=ar','--hide-scrollbars'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: false, hasTouch: false });
await p.goto('http://127.0.0.1:5180/login', { waitUntil: 'networkidle2' });
await new Promise(r=>setTimeout(r,700));
const m = await p.evaluate(()=>{
  const vv = window.visualViewport;
  const inp = document.querySelector('#login-email').getBoundingClientRect();
  return { iw: innerWidth, scrollW: document.documentElement.scrollWidth, dpr: devicePixelRatio,
    vv: vv ? { scale: vv.scale, w: Math.round(vv.width), h: Math.round(vv.height), offLeft: Math.round(vv.offsetLeft), pageLeft: Math.round(vv.pageLeft) } : null,
    input: { x: Math.round(inp.x), w: Math.round(inp.width) } };
});
console.log(JSON.stringify(m));
await p.screenshot({ path: '/downloads/shots/probe.png', fullPage: true });
await b.close();
