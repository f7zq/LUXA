import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev30'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn = JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const routes=['/','/learn','/dictionary','/games','/profile','/subscription','/admin','/notifications','/settings','/sitemap','/onboarding','/messages'];
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars','--force-device-scale-factor=1'] });
for (const [w,h] of [[1280,900],[390,844]]) {
  const p = await browser.newPage();
  await p.setViewport({ width:w, height:h, deviceScaleFactor:1 });
  await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
  for (const r of routes) {
    await p.goto('http://127.0.0.1:5180'+r,{waitUntil:'networkidle2'});
    await wait(420);
    const info = await p.evaluate(()=>{
      const btns=[...document.querySelectorAll('main button')].filter(b=>b.textContent.trim()==='رجوع');
      const b=btns[0]; const main=document.querySelector('main').getBoundingClientRect();
      return {path:location.pathname, back: btns.length, top: b?Math.round(b.getBoundingClientRect().top):null,
        offsetFromMainStart: b? Math.round(b.getBoundingClientRect().top - main.top):null,
        rightAligned: b? Math.round(b.getBoundingClientRect().right):null, mainRight:Math.round(main.right),
        overflowX:document.documentElement.scrollWidth-innerWidth};
    });
    console.log(w+' '+r+' '+JSON.stringify(info));
  }
  // history test: home -> learn -> back
  await p.goto('http://127.0.0.1:5180/',{waitUntil:'networkidle2'});
  await wait(300);
  await p.goto('http://127.0.0.1:5180/learn',{waitUntil:'networkidle2'});
  await wait(400);
  await p.evaluate(()=>{const b=[...document.querySelectorAll('main button')].find(x=>x.textContent.trim()==='رجوع'); b.click();});
  await wait(700);
  console.log(w+' back-click -> '+await p.evaluate(()=>location.pathname));
  if (w===1280||w===390) { await p.goto('http://127.0.0.1:5180/learn',{waitUntil:'networkidle2'}); await wait(600); await p.screenshot({ path:`${OUT}/learn-${w}.png` }); }
  await p.close();
}
await browser.close();
