import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev32'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn = JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars','--force-device-scale-factor=1'] });
async function run(lang, shot) {
  const p = await browser.newPage();
  await p.setViewport({width:1280,height:900,deviceScaleFactor:1});
  await p.evaluateOnNewDocument((v,l)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang',l);localStorage.setItem('luxa-theme','dark');}, inn, lang);
  await p.goto('http://127.0.0.1:5180/',{waitUntil:'networkidle2'});
  await wait(1200);
  const info = await p.evaluate(()=>({
    lang:document.documentElement.lang, dir:document.documentElement.dir,
    js: performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.js')).map(r=>({f:r.name.split('/').pop().slice(0,12), kb:Math.round(r.transferSize/1024)})),
    sample: document.body.innerText.split('\n').filter(Boolean).slice(0,6).join(' | '),
  }));
  console.log(lang+' '+JSON.stringify(info));
  if (shot) await p.screenshot({ path:`${OUT}/home-${lang}.png` });
  await p.close();
}
await run('ar', true);
await run('fr', true);
await browser.close();
