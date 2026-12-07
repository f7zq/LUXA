import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev42'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/empty.json','utf8'));
const inn=JSON.stringify({...seed, signedIn:false});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars','--force-device-scale-factor=1'] });
for (const [w,vh] of [[1920,1080],[1280,900],[390,844],[320,780]]) {
  const p = await b.newPage(); await p.setViewport({width:w,height:vh,deviceScaleFactor:1});
  await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
  await p.goto('http://127.0.0.1:5180/register',{waitUntil:'networkidle2'}); await wait(1100);
  const info = await p.evaluate(()=>{
    const card=document.querySelector('main > div');
    const r=card.getBoundingClientRect();
    const sels=[...document.querySelectorAll('select')].map(s=>s.options[0]?.textContent?.trim());
    const names=[...document.querySelectorAll('input[autocomplete="given-name"], input[autocomplete="family-name"]')].map(i=>Math.round(i.getBoundingClientRect().width));
    return {card:{x:Math.round(r.x),w:Math.round(r.width)}, dobPlaceholders:sels.slice(-3), nameWidths:names, overflowX:document.documentElement.scrollWidth-innerWidth, height:Math.round(document.body.scrollHeight)};
  });
  console.log(w+' '+JSON.stringify(info));
  await p.screenshot({ path:`${OUT}/signup-${w}.png`, fullPage: w!==390 });
  await p.close();
}
await b.close();
