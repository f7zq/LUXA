import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev43'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn=JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars','--force-device-scale-factor=1'] });
const p = await b.newPage(); await p.setViewport({width:320,height:780,deviceScaleFactor:1});
await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
for (const r of ['/','/messages/thread','/settings','/community/hub']) {
  await p.goto('https://luxa-d8f786ba04.surge.sh'+r,{waitUntil:'networkidle2'}); await wait(900);
  await p.screenshot({ path:`${OUT}/w320-${r.replace(/\W+/g,'_')}.png` });
}
await b.close();
