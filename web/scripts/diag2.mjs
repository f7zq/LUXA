import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage'] });
const p = await b.newPage();
for (const [w,h] of [[390,844],[1440,900]]) {
  await p.setViewport({width:w,height:h,deviceScaleFactor:1});
  await p.goto('http://127.0.0.1:5180/login',{waitUntil:'networkidle2'});
  await new Promise(r=>setTimeout(r,400));
  const info = await p.evaluate(() => {
    const iw = window.innerWidth;
    const out = { iw, scrollW: document.documentElement.scrollWidth, bodyW: Math.round(document.body.getBoundingClientRect().width), items: [], wide: [] };
    for (const sel of ['main','form','h1','input#login-email']) {
      const el = document.querySelector(sel);
      if (el) { const r = el.getBoundingClientRect(); out.items.push({ sel, x: Math.round(r.x), w: Math.round(r.width), right: Math.round(r.right) }); }
    }
    out.wide = [...document.querySelectorAll('*')].map(el=>{const r=el.getBoundingClientRect();return {t:el.tagName+'.'+(typeof el.className==='string'?el.className.split(' ').slice(0,2).join('.'):''),w:Math.round(r.width),x:Math.round(r.x)}}).filter(o=>o.w>iw+1).slice(0,8);
    return out;
  });
  console.log(JSON.stringify(info));
}
await b.close();
