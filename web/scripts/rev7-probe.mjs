import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev7'; mkdirSync(OUT,{recursive:true});
const store = readFileSync('/tmp/seeds/male.json','utf8');
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w,h] of [[1280,900],[390,844]]) {
  const page = await browser.newPage();
  await page.setViewport({ width:w, height:h });
  await page.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, store);
  await page.goto('http://127.0.0.1:5180/community/hub',{waitUntil:'networkidle2'});
  await wait(600);
  const info = await page.evaluate(()=>{
    const opts=[...document.querySelectorAll('[data-opt]')].map(b=>({i:b.dataset.opt, txt:(b.textContent||'').trim(), w:Math.round(b.getBoundingClientRect().width)}));
    return { opts, overflowX: document.documentElement.scrollWidth-innerWidth };
  });
  console.log(w, JSON.stringify(info));
  await page.screenshot({ path:`${OUT}/hub-${w}.png` });
  await page.close();
}
await browser.close();
