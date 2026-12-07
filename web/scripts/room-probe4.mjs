import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev16'; mkdirSync(OUT,{recursive:true});
const store = readFileSync('/tmp/seeds/male.json','utf8');
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w,h] of [[1280,900],[1280,700],[390,844]]) {
  const page = await browser.newPage();
  await page.setViewport({ width:w, height:h });
  await page.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, store);
  await page.goto('http://127.0.0.1:5180/rooms/r1',{waitUntil:'networkidle2'});
  await wait(800);
  const geo = await page.evaluate(()=>{
    const chat=[...document.querySelectorAll('section')].find(s=>s.querySelector('form'));
    const form=document.querySelector('form');
    const scroller=[...document.querySelectorAll('div')].find(d=>d.className.includes('overflow-y-auto'));
    const ps=[...document.querySelectorAll('p')].filter(p=>p.textContent.trim().length>3);
    const last=ps[ps.length-1];
    const clipped=[...document.querySelectorAll('section,button,a,h1,h2,span')].filter(el=>{
      const r=el.getBoundingClientRect();
      return r.width>0 && (r.right>innerWidth+1 || r.left<-1 || r.bottom>innerHeight+1);
    }).map(el=>el.tagName+':'+(el.textContent||'').trim().slice(0,14));
    return {
      pageScroll: document.documentElement.scrollHeight-innerHeight,
      overflowX: document.documentElement.scrollWidth-innerWidth,
      chatH: chat?Math.round(chat.getBoundingClientRect().height):null,
      chatBottom: chat?Math.round(chat.getBoundingClientRect().bottom):null,
      controlsBottom: (()=>{const b=[...document.querySelectorAll('a')].find(x=>x.getAttribute('aria-label')==='خروج'); return b?Math.round(b.getBoundingClientRect().bottom):null;})(),
      chatInnerScroll: scroller? {sh: scroller.scrollHeight, ch: scroller.clientHeight, top: Math.round(scroller.scrollTop)} : null,
      gapLastToForm: (form&&last)?Math.round(form.getBoundingClientRect().top-last.getBoundingClientRect().bottom):null,
      clipped: clipped.slice(0,8),
    };
  });
  console.log(w+'x'+h, JSON.stringify(geo));
  await page.screenshot({ path:`${OUT}/room-${w}x${h}.png` });
  await page.close();
}
for (const [w,h] of [[1280,900],[390,844]]) {
  const page = await browser.newPage();
  await page.setViewport({ width:w, height:h });
  await page.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, store);
  await page.goto('http://127.0.0.1:5180/rooms/r1',{waitUntil:'networkidle2'});
  await wait(700);
  const btn = await page.$('button[aria-haspopup="dialog"]');
  if (btn) { await btn.click(); await wait(500); }
  const pop = await page.evaluate(()=>{const d=document.querySelector('[data-viewers]'); if(!d) return null; const r=d.getBoundingClientRect(); return {w:Math.round(r.width),h:Math.round(r.height),right:Math.round(r.right),bottom:Math.round(r.bottom),vw:innerWidth,vh:innerHeight};});
  console.log('viewers '+w+'x'+h, JSON.stringify(pop));
  await page.screenshot({ path:`${OUT}/room-viewers-${w}x${h}.png` });
  await page.close();
}
await browser.close();
