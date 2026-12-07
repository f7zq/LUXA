import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev14'; mkdirSync(OUT,{recursive:true});
const store = readFileSync('/tmp/seeds/male.json','utf8');
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w,h] of [[1280,900],[390,844]]) {
  const page = await browser.newPage();
  await page.setViewport({ width:w, height:h });
  await page.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, store);
  await page.goto('http://127.0.0.1:5180/rooms/r1',{waitUntil:'networkidle2'});
  await wait(800);
  const geo = await page.evaluate(()=>{
    const form=document.querySelector('form');
    const spans=[...document.querySelectorAll('p')].filter(p=>p.textContent.length>3);
    const last=spans[spans.length-1];
    const clipped=[...document.querySelectorAll('section,button,a,h1,h2')].filter(el=>{
      const r=el.getBoundingClientRect();
      return r.width>0 && (r.right>innerWidth+1 || r.left<-1);
    }).map(el=>el.tagName+':'+(el.textContent||'').trim().slice(0,18));
    return {
      overflowX: document.documentElement.scrollWidth-innerWidth,
      pageH: Math.round(document.documentElement.scrollHeight),
      formTop: form?Math.round(form.getBoundingClientRect().top):null,
      chatGap: (form&&last)?Math.round(form.getBoundingClientRect().top-last.getBoundingClientRect().bottom):null,
      clipped, links: [...document.querySelectorAll('a')].map(a=>a.getAttribute('href')),
      buttons: [...document.querySelectorAll('button')].length,
    };
  });
  console.log(w, JSON.stringify(geo));
  await page.screenshot({ path:`${OUT}/room-${w}.png` });
  // send test
  await page.type('form input','تجربة إرسال');
  await page.$eval('form button[type=submit]', b=>b.click());
  await wait(400);
  console.log(w,'after-send', JSON.stringify(await page.evaluate(()=>({ bubbles:[...document.querySelectorAll('p')].filter(p=>p.textContent==='تجربة إرسال').length, count:document.querySelector('header span')?.textContent }))));
  await page.screenshot({ path:`${OUT}/room-${w}-sent.png` });
  await page.close();
}
await browser.close();
