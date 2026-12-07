import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev17'; mkdirSync(OUT,{recursive:true});
const store = readFileSync('/tmp/seeds/male.json','utf8');
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w,h] of [[1280,900],[1280,700]]) {
  const page = await browser.newPage();
  await page.setViewport({ width:w, height:h });
  await page.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, store);
  await page.goto('http://127.0.0.1:5180/learn',{waitUntil:'networkidle2'});
  await wait(700);
  const geo = await page.evaluate(()=>{
    const nav=document.querySelector('.side-nav');
    const links=nav?[...nav.querySelectorAll('a')]:[];
    const out=links.filter(a=>a.getBoundingClientRect().bottom>innerHeight+1).map(a=>a.textContent.trim().slice(0,14));
    return {pageScroll:document.documentElement.scrollHeight-innerHeight, navScroll: nav? nav.scrollHeight-nav.clientHeight:null, belowFold: out};
  });
  console.log(w+'x'+h, JSON.stringify(geo));
  await page.screenshot({ path:`${OUT}/learn-${w}x${h}.png` });
  await page.close();
}
await browser.close();
