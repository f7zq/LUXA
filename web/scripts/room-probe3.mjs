import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev15'; mkdirSync(OUT,{recursive:true});
const store = readFileSync('/tmp/seeds/male.json','utf8');
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w,h] of [[1280,900],[390,844]]) {
  const page = await browser.newPage();
  await page.setViewport({ width:w, height:h });
  await page.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, store);
  await page.goto('http://127.0.0.1:5180/rooms/r1',{waitUntil:'networkidle2'});
  await wait(800);
  const base = await page.evaluate(()=>{
    const chat=[...document.querySelectorAll('section')].find(s=>s.querySelector('form'));
    const lastBtn=[...document.querySelectorAll('button,a')].find(b=>(b.getAttribute('aria-label')||'')==='خروج');
    return { overflowX: document.documentElement.scrollWidth-innerWidth, scrollY: Math.round(window.scrollY),
      chatH: chat?Math.round(chat.getBoundingClientRect().height):null,
      controlsBottom: lastBtn?Math.round(lastBtn.getBoundingClientRect().bottom):null,
      chatBottom: chat?Math.round(chat.getBoundingClientRect().bottom):null,
      buttons: [...document.querySelectorAll('button')].length };
  });
  console.log(w, JSON.stringify(base));
  await page.screenshot({ path:`${OUT}/room-${w}.png` });
  // open the viewers panel
  await page.evaluate(()=>{ const b=[...document.querySelectorAll('button')].find(x=>x.getAttribute('aria-label')==='المستمعون'); b&&b.click(); });
  await wait(400);
  console.log(w,'open', JSON.stringify(await page.evaluate(()=>{ const d=document.querySelector('[data-viewers]'); return { open: !!d, text: (d?.textContent||'').slice(0,80), circles: d? d.querySelectorAll('li').length : 0 }; })));
  await page.screenshot({ path:`${OUT}/room-${w}-viewers.png` });
  await page.keyboard.press('Escape');
  await wait(300);
  console.log(w,'after-esc', JSON.stringify(await page.evaluate(()=>({ open: !!document.querySelector('[data-viewers]') }))));
  // send a chat line
  await page.type('form input','تجربة إرسال');
  await page.$eval('form button[type=submit]', b=>b.click());
  await wait(400);
  console.log(w,'sent', JSON.stringify(await page.evaluate(()=>({ bubbles:[...document.querySelectorAll('p')].filter(p=>p.textContent==='تجربة إرسال').length }))));
  await page.screenshot({ path:`${OUT}/room-${w}-sent.png` });
  await page.close();
}
await browser.close();
