import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev17'; mkdirSync(OUT,{recursive:true});
const raw = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
raw.themeChoice = 'light';
const store = JSON.stringify(raw);
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w,h,theme] of [[1280,900,'light'],[390,844,'light']]) {
  const page = await browser.newPage();
  await page.setViewport({ width:w, height:h });
  await page.evaluateOnNewDocument((v,th)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme',th);}, store, theme);
  await page.goto('http://127.0.0.1:5180/',{waitUntil:'networkidle2'});
  await wait(700);
  console.log(w+'x'+h, JSON.stringify(await page.evaluate(()=>({pageScroll:document.documentElement.scrollHeight-innerHeight,overflowX:document.documentElement.scrollWidth-innerWidth}))));
  await page.screenshot({ path:`${OUT}/landing-${theme}-${w}x${h}.png` });
  await page.close();
}
await browser.close();
