import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const store = readFileSync('/tmp/seeds/male.json','utf8');
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width:390, height:844 });
await page.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, store);
await page.goto('http://127.0.0.1:5180/learn',{waitUntil:'networkidle2'});
await wait(600);
console.log(JSON.stringify(await page.evaluate(()=>{
  const main=document.querySelector('main');
  return [...main.children].slice(0,5).map(el=>({tag:el.tagName, cls:(el.className||'').toString().slice(0,60), hasH1: !!el.querySelector('h1'), firstChild: el.firstElementChild && el.firstElementChild.tagName}));
}), null, 1));
await browser.close();
