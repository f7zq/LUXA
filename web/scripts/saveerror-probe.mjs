import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev36'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn = JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars','--force-device-scale-factor=1'] });
for (const [w,vh] of [[1280,900],[390,844]]) {
  const p = await browser.newPage();
  await p.setViewport({width:w,height:vh,deviceScaleFactor:1});
  await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
  await p.evaluateOnNewDocument(()=>{ window.__realSet = Storage.prototype.setItem; Storage.prototype.setItem = function(k,v){ if(String(k).indexOf('luxa.store')===0) throw new Error('blocked'); return window.__realSet.call(this,k,v); }; });
  await p.goto('http://127.0.0.1:5180/',{waitUntil:'networkidle2'});
  await wait(1000);
  const shown = await p.evaluate(()=>{ const a=document.querySelector('[role="alert"]'); if(!a) return {shown:false}; const r=a.getBoundingClientRect(); return {shown:true, text:a.innerText.replace(/\s+/g,' ').trim(), rect:{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width)}, inView:r.x>=0&&r.right<=innerWidth+1, overflowX:document.documentElement.scrollWidth-innerWidth}; });
  console.log(w+' error-bar '+JSON.stringify(shown));
  await p.screenshot({ path:`${OUT}/saveerror-${w}.png` });
  const el = await p.$('[role="alert"]');
  if (el) await el.screenshot({ path:`${OUT}/saveerror-bar-${w}.png` });
  // storage works again, then the retry button
  await p.evaluate(()=>{ Storage.prototype.setItem = window.__realSet; });
  await p.evaluate(()=>{ const a=document.querySelector('[role="alert"] button'); if(a) a.click(); });
  await wait(700);
  const after = await p.evaluate(()=>({ stillThere: !!document.querySelector('[role="alert"]'), stored: (localStorage.getItem('luxa.store.v1')||'').length }));
  console.log(w+' after-retry '+JSON.stringify(after));
  await p.close();
}
await browser.close();
