import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev35'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn = JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars','--force-device-scale-factor=1'] });
for (const [w,vh] of [[1280,900],[390,844]]) {
  for (const [room,label] of [['r2','seat'],['r1','viewer']]) {
    const p = await browser.newPage();
    await p.setViewport({width:w,height:vh,deviceScaleFactor:1});
    await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
    await p.goto('http://127.0.0.1:5180/rooms/'+room,{waitUntil:'networkidle2'});
    await wait(900);
    const info = await p.evaluate(()=>{
      const mic=[...document.querySelectorAll('button[aria-pressed]')].filter(b=>b.getAttribute('aria-pressed')!==null);
      const stage=[...document.querySelectorAll('.stage-avatar')].map(s=>s.innerText.trim());
      const chat=!!document.querySelector('form input[placeholder]');
      return { micButtons: mic.length, micLabels: mic.map(b=>b.getAttribute('aria-label')), stage, chat, overflowX: document.documentElement.scrollWidth-innerWidth };
    });
    console.log(w+' '+label+' '+JSON.stringify(info));
    await p.screenshot({ path:`${OUT}/${label}-${w}.png` });
    const card = await p.$('section.card');
    if (card) await card.screenshot({ path:`${OUT}/${label}-card-${w}.png` });
    await p.close();
  }
}
await browser.close();
