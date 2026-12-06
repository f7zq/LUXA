import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage'] });
const p = await b.newPage();
for (const [w,h,m] of [[390,846,true],[1440,900,false]]) {
  await p.setViewport({width:w,height:h,deviceScaleFactor:1,isMobile:m,hasTouch:m});
  await p.goto('http://127.0.0.1:5180/',{waitUntil:'networkidle2'});
  await new Promise(r=>setTimeout(r,500));
  const info = await p.evaluate(() => {
    const iw = window.innerWidth;
    const wide = [...document.querySelectorAll('*')].map(el => {
      const r = el.getBoundingClientRect();
      return { t: el.tagName + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').slice(0,3).join('.') : ''), w: Math.round(r.width), x: Math.round(r.x) };
    }).filter(o => o.w > iw + 1).slice(0, 12);
    const main = document.querySelector('main');
    const nav = document.querySelector('aside');
    return { iw, scrollW: document.documentElement.scrollWidth, bodyW: document.body.getBoundingClientRect().width,
      main: main ? { w: Math.round(main.getBoundingClientRect().width), x: Math.round(main.getBoundingClientRect().x) } : null,
      nav: nav ? { w: Math.round(nav.getBoundingClientRect().width), x: Math.round(nav.getBoundingClientRect().x) } : null, wide };
  });
  console.log(JSON.stringify(info, null, 1));
}
await b.close();
