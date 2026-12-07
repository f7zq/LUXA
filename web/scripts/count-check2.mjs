import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const base = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const LIVE='https://luxa-d8f786ba04.surge.sh';
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar'] });
for (const n of [1]) {
  const seed = {...base, signedIn:true, posts: Array.from({length:n},(_,i)=>({ id:'p'+i, body:'منشور '+i, at:new Date().toISOString(), likes:0, comments:0, liked:false, saved:false }))};
  const p = await b.newPage(); await p.setViewport({width:1280,height:900,deviceScaleFactor:1});
  await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, JSON.stringify(seed));
  await p.goto(LIVE+'/profile',{waitUntil:'networkidle2'}); await wait(1200);
  const stat = await p.evaluate(()=>{const t=document.body.innerText.replace(/\s+/g,' '); const i=t.indexOf('منشور'); return t.slice(Math.max(0,i-40), i+12);});
  console.log('seeded='+n+' before='+JSON.stringify(stat));
  await p.goto(LIVE+'/',{waitUntil:'networkidle2'}); await wait(1200);
  await p.evaluate(()=>{const a=[...document.querySelectorAll('article')].find(x=>/منشور 0/.test(x.innerText)); a.setAttribute('data-probe','1'); a.scrollIntoView({block:'center'});});
  const t = await p.$('article[data-probe] button[aria-label="خيارات"]'); await t.click(); await wait(600);
  const d = await p.evaluateHandle(()=>[...document.querySelectorAll('[role="menuitem"]')].find(el=>el.textContent.includes('حذف المنشور'))); await d.asElement().click(); await wait(600);
  const y = await p.evaluateHandle(()=>{const a=[...document.querySelectorAll('article')].find(x=>/منشور 0/.test(x.innerText)); return [...a.querySelectorAll('button')].find(x=>x.textContent.trim()==='حذف');}); await y.asElement().click(); await wait(900);
  const stillThere = await p.evaluate(()=>/منشور 0/.test(document.body.innerText));
  await p.evaluate(()=>{const a=[...document.querySelectorAll('a[href="/profile"]')].pop(); a.click();}); await wait(1500);
  const stat2 = await p.evaluate(()=>{const t=document.body.innerText.replace(/\s+/g,' '); const i=t.indexOf('منشور'); return t.slice(Math.max(0,i-40), i+12);});
  console.log('after delete: stillThere='+stillThere+' stat='+JSON.stringify(stat2));
  await p.close();
}
await b.close();
