import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const seed = readFileSync('scripts/qa-seed.json','utf8');
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--hide-scrollbars']});
const page = await browser.newPage();
await page.setViewport({width:390,height:900,deviceScaleFactor:1});
await page.evaluateOnNewDocument((s)=>{try{localStorage.setItem('luxa-theme','dark');localStorage.setItem('luxa-lang','en');localStorage.setItem('luxa.store.v1',s);localStorage.setItem('luxa.consent.terms',JSON.stringify({at:'2026-12-01T00:00:00Z',version:'2026-12'}));}catch{}},seed);
await page.goto('http://127.0.0.1:5180/verify',{waitUntil:'load',timeout:30000});
await sleep(400);
console.log(await page.evaluate(()=>({
  url: location.pathname,
  h1: document.querySelector('h1')?.textContent?.slice(0,40),
  stories: [...document.querySelectorAll('button')].filter(b=>/h-\[118px\]/.test(b.className||'')).length,
  bodyStart: document.body.innerText.slice(0,120),
})));
await browser.close();
