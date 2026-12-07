import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev25'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn = JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const routes=['/','/learn','/community/hub','/games','/profile','/admin','/subscription'];
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w,h] of [[1920,1080],[1280,900],[390,844]]) {
  const p = await browser.newPage();
  await p.setViewport({ width:w, height:h, deviceScaleFactor:1 });
  await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
  for (const r of routes) {
    await p.goto('http://127.0.0.1:5180'+r,{waitUntil:'networkidle2'});
    await wait(500);
    const info = await p.evaluate(()=>{
      const m=document.querySelector('main'); const b=m.getBoundingClientRect();
      return {path:location.pathname, mainW:Math.round(b.width), left:Math.round(b.left), right:Math.round(innerWidth-b.right), overflowX:document.documentElement.scrollWidth-innerWidth};
    });
    console.log(w+' '+r+' '+JSON.stringify(info));
    if (['/','/learn','/games','/profile'].includes(r)) await p.screenshot({ path:`${OUT}/${r.replace(/\W/g,'_')}-${w}.png` });
  }
  await p.close();
}
await browser.close();
