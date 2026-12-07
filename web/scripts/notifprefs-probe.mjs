import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev41'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn=JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const LIVE='https://luxa-d8f786ba04.surge.sh';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars','--force-device-scale-factor=1'] });
for (const [w,vh] of [[1280,900],[390,844]]) {
  const p = await b.newPage(); await p.setViewport({width:w,height:vh,deviceScaleFactor:1});
  await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
  await p.goto(LIVE+'/notifications',{waitUntil:'networkidle2'}); await wait(1200);
  const before = await p.evaluate(()=>({rows:document.querySelectorAll('section.card a').length, hasWorkshop:/ورشة النطق/.test(document.body.innerText)}));
  await p.screenshot({ path:`${OUT}/before-${w}.png` });
  // settings: turn the announcements switch off
  await p.goto(LIVE+'/settings',{waitUntil:'networkidle2'}); await wait(1200);
  const found = await p.evaluate(()=>{
    const rows=[...document.querySelectorAll('div')].filter(d=>/الإعلانات/.test(d.textContent)&&d.querySelector('button'));
    const row=rows[rows.length-1];
    if(!row) return false;
    row.scrollIntoView({block:'center'});
    const btn=[...row.querySelectorAll('button')].pop();
    btn.click();
    return true;
  });
  await wait(700);
  const note = await p.evaluate(()=>{const el=[...document.querySelectorAll('p')].find(x=>/محفوظة على الجهاز/.test(x.textContent)); return el? el.textContent.trim():null;});
  await p.screenshot({ path:`${OUT}/settings-${w}.png` });
  await p.evaluate(()=>{const a=[...document.querySelectorAll('a[href="/notifications"]')].pop(); a.click();});
  await wait(1400);
  const after = await p.evaluate(()=>({rows:document.querySelectorAll('section.card a').length, hasWorkshop:/ورشة النطق/.test(document.body.innerText), overflowX:document.documentElement.scrollWidth-innerWidth}));
  await p.screenshot({ path:`${OUT}/after-${w}.png` });
  console.log(w+' toggled='+found+' before='+JSON.stringify(before)+' after='+JSON.stringify(after)+' note='+JSON.stringify(note));
  await p.close();
}
await b.close();
