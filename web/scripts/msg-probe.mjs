import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev13'; mkdirSync(OUT,{recursive:true});
const store = readFileSync('/tmp/seeds/male.json','utf8');
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w,h] of [[1280,900],[390,844]]) {
  const page = await browser.newPage();
  await page.setViewport({ width:w, height:h });
  await page.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, store);
  await page.goto('http://127.0.0.1:5180/messages',{waitUntil:'networkidle2'});
  await wait(700);
  console.log(w, JSON.stringify(await page.evaluate(()=>({ overflowX: document.documentElement.scrollWidth-innerWidth, h: Math.round(document.documentElement.scrollHeight) }))));
  await page.screenshot({ path:`${OUT}/messages-${w}.png` });
  await page.close();
}
await browser.close();
