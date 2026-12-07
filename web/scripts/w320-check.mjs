import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev44'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn=JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars','--force-device-scale-factor=1'] });
for (const [w,vh] of [[320,780],[390,844]]) {
  const p = await b.newPage(); await p.setViewport({width:w,height:vh,deviceScaleFactor:1});
  await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
  await p.goto('http://127.0.0.1:5180/',{waitUntil:'networkidle2'}); await wait(1000);
  const info = await p.evaluate(()=>{
    const seg=[...document.querySelectorAll('.seg button')].map(b=>{const r=b.getBoundingClientRect(); return {t:b.textContent.trim(), w:Math.round(r.width), h:Math.round(r.height), lines: Math.round(r.height/14)};});
    const ta=document.querySelector('textarea'); const tr=ta.getBoundingClientRect();
    return {seg, ta:{h:Math.round(tr.height), clipped: ta.scrollHeight-ta.clientHeight>2}, overflowX:document.documentElement.scrollWidth-innerWidth};
  });
  console.log(w+' '+JSON.stringify(info));
  await p.screenshot({ path:`${OUT}/home-${w}.png` });
  await p.close();
}
await b.close();
