import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev29'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn = JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars','--force-device-scale-factor=1'] });
for (const [w,h] of [[1280,900],[390,844]]) {
  const p = await browser.newPage();
  await p.setViewport({ width:w, height:h, deviceScaleFactor:1 });
  await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
  await p.goto('http://127.0.0.1:5180/onboarding',{waitUntil:'networkidle2'});
  await wait(700);
  const info = await p.evaluate(()=>({path:location.pathname, overflowX:document.documentElement.scrollWidth-innerWidth, pageH:document.scrollingElement.scrollHeight,
    interests:[...document.querySelectorAll('button[aria-pressed]')].length, hasStart:document.body.innerText.includes('يلا نبدأ')}));
  console.log(w+' '+JSON.stringify(info));
  await p.screenshot({ path:`${OUT}/onboarding-${w}.png` });
  // click an interest, pick level, then start
  await p.evaluate(()=>{const bs=[...document.querySelectorAll('button[aria-pressed]')]; bs[3]?.click(); bs[bs.length-1]?.click();});
  await wait(300);
  await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='يلا نبدأ'); b?.click();});
  await wait(800);
  console.log(w+' after-start '+JSON.stringify(await p.evaluate(()=>({path:location.pathname, stored: localStorage.getItem('luxa.onboarding.v1')?.slice(0,80)}))));
  await p.close();
}
await browser.close();
