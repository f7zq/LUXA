import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev26'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn = JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars','--force-device-scale-factor=1'] });
for (const [w,h] of [[1280,900],[390,844]]) {
  const p = await browser.newPage();
  await p.setViewport({ width:w, height:h, deviceScaleFactor:1 });
  await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
  await p.goto('http://127.0.0.1:5180/this-page-does-not-exist',{waitUntil:'networkidle2'});
  await wait(700);
  const info = await p.evaluate(()=>({path:location.pathname, overflowX:document.documentElement.scrollWidth-innerWidth,
    hasSearch: !!document.querySelector('input[placeholder]'), chips:[...document.querySelectorAll('a')].map(a=>a.textContent.trim()).filter(Boolean).slice(0,8),
    pageH: document.scrollingElement.scrollHeight}));
  console.log(w+' '+JSON.stringify(info));
  await p.screenshot({ path:`${OUT}/404-${w}.png` });
  // type + submit
  await p.click('input[placeholder]');
  await p.type('input[placeholder]','gather');
  await p.keyboard.press('Enter');
  await wait(900);
  const after = await p.evaluate(()=>({path:location.pathname+location.search, field:document.querySelector('input[placeholder]')?.value, results:document.body.innerText.includes('gather')}));
  console.log(w+' after-submit '+JSON.stringify(after));
  await p.close();
}
await browser.close();
