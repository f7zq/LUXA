import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev28'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn = JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars','--force-device-scale-factor=1'] });
for (const [w,h] of [[1920,1080],[1440,900],[1280,900],[390,844]]) {
  const p = await browser.newPage();
  await p.setViewport({ width:w, height:h, deviceScaleFactor:1 });
  await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
  await p.goto('http://127.0.0.1:5180/',{waitUntil:'networkidle2'});
  await wait(700);
  const info = await p.evaluate(()=>{
    const grid=document.querySelector('main').parentElement;
    const kids=[...grid.children].filter(c=>c.tagName!=='MAIN');
    const main=document.querySelector('main').getBoundingClientRect();
    const boxes=kids.map(k=>{const r=k.getBoundingClientRect();return {tag:k.tagName,left:Math.round(r.left),right:Math.round(innerWidth-r.right),w:Math.round(r.width)};});
    return {innerWidth, mainW:Math.round(main.width), mainLeft:Math.round(main.left), mainRight:Math.round(innerWidth-main.right), sides:boxes, overflowX:document.documentElement.scrollWidth-innerWidth};
  });
  console.log(w+' '+JSON.stringify(info));
  if (w===1920||w===1280) await p.screenshot({ path:`${OUT}/home-${w}.png` });
  await p.close();
}
await browser.close();
