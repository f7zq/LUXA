import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev24'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn = JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w,h] of [[1280,900],[390,844]]) {
  const p = await browser.newPage();
  await p.setViewport({ width:w, height:h, deviceScaleFactor:1 });
  await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
  await p.goto('http://127.0.0.1:5180/profile',{waitUntil:'networkidle2'});
  await wait(700);
  const btn = await p.$('button[class*="bg-goldgrad"], a[class*="bg-goldgrad"]');
  const box = btn ? await btn.boundingBox() : null;
  if (box) await p.mouse.move(box.x + box.width/2, box.y + box.height/2);
  await wait(350);
  const info = await p.evaluate(()=>{
    const el=document.activeElement;
    const b=[...document.querySelectorAll('button,a')].find(x=>/تعديل الملف|اكتب منشور/.test(x.textContent));
    return {path:location.pathname, overflowX:document.documentElement.scrollWidth-innerWidth,
      hoverFilter: b? getComputedStyle(b).filter : null,
      focusRing: (()=>{const f=document.querySelector('button'); f.focus(); const cs=getComputedStyle(f); return cs.outlineStyle+' '+cs.outlineWidth+' '+cs.outlineColor;})()};
  });
  console.log(w+' '+JSON.stringify(info));
  await p.screenshot({ path:`${OUT}/profile-hover-${w}.png` });
  await p.close();
}
await browser.close();
