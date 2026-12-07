import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev27'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn = JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars','--force-device-scale-factor=1'] });
for (const [w,h] of [[1280,900],[390,844]]) {
  const p = await browser.newPage();
  await p.setViewport({ width:w, height:h, deviceScaleFactor:1 });
  await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
  await p.goto('http://127.0.0.1:5180/nope-page',{waitUntil:'networkidle2'});
  await wait(700);
  const info = await p.evaluate(()=>{
    const chips=[...document.querySelectorAll('a')].filter(a=>/القاموس|المكتبة|الألعاب|المجتمع|التدريب/.test(a.textContent));
    const tops=new Set(chips.map(c=>Math.round(c.getBoundingClientRect().top)));
    return {overflowX:document.documentElement.scrollWidth-innerWidth, imgs:document.querySelectorAll('img').length, chips:chips.length, chipRows:tops.size};
  });
  console.log(w+' '+JSON.stringify(info));
  await p.screenshot({ path:`${OUT}/404-${w}.png` });
  await p.close();
}
await browser.close();
