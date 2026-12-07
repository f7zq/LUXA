import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev23'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn = JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
const p = await browser.newPage();
await p.setViewport({ width:1920, height:1080, deviceScaleFactor:1 });
await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
for (const r of ['/','/games']) {
  await p.goto('http://127.0.0.1:5180'+r,{waitUntil:'networkidle2'});
  await wait(600);
  const info = await p.evaluate(()=>{
    const main=document.querySelector('main')||document.body;
    const grid=main.querySelector(':scope > div > div');
    const r=main.getBoundingClientRect();
    const cards=[...document.querySelectorAll('.card')].map(c=>c.getBoundingClientRect());
    const left=Math.min(...cards.map(c=>c.left)), right=Math.max(...cards.map(c=>c.right));
    return {path:location.pathname, mainW:Math.round(r.width), mainLeft:Math.round(r.left), cardsLeft:Math.round(left), cardsRight:Math.round(right), rightGap: Math.round(innerWidth-right), overflowX:document.documentElement.scrollWidth-innerWidth,
      gameNames: location.pathname==='/games' ? [...document.querySelectorAll('h3, b')].slice(0,14).map(e=>e.textContent.trim()).filter(Boolean) : null};
  });
  console.log(JSON.stringify(info));
  await p.screenshot({ path:`${OUT}/${r.replace(/\W/g,'_')}-1920.png` });
}
await browser.close();
