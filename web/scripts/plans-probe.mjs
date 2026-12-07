import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev21'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const out = JSON.stringify({...seed, signedIn:false});
const inn = JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w,h] of [[1280,900],[390,844]]) {
  const p1 = await browser.newPage();
  await p1.setViewport({ width:w, height:h });
  await p1.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, out);
  await p1.goto('http://127.0.0.1:5180/login',{waitUntil:'networkidle2'});
  await wait(600);
  console.log('login '+w+'x'+h, JSON.stringify(await p1.evaluate(()=>({path:location.pathname, overflowX:document.documentElement.scrollWidth-innerWidth, demoBox: document.body.innerText.includes('تجريبي')}))));
  await p1.screenshot({ path:`${OUT}/login-${w}x${h}.png` });
  await p1.close();

  const p2 = await browser.newPage();
  await p2.setViewport({ width:w, height:h });
  await p2.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
  await p2.goto('http://127.0.0.1:5180/subscription',{waitUntil:'networkidle2'});
  await wait(700);
  console.log('subs '+w+'x'+h, JSON.stringify(await p2.evaluate(()=>{
    const cards=[...document.querySelectorAll('button[aria-pressed]')].filter(b=>/شهر|سنة/.test(b.textContent));
    return {overflowX:document.documentElement.scrollWidth-innerWidth, cards: cards.length, boxes: cards.map(c=>{const r=c.getBoundingClientRect(); return {w:Math.round(r.width),h:Math.round(r.height),top:Math.round(r.top)};})};
  })));
  await p2.screenshot({ path:`${OUT}/subs-${w}x${h}.png` });
  await p2.close();
}
await browser.close();
