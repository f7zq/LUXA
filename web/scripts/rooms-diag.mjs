import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const store = readFileSync('/tmp/seeds/male.json','utf8');
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width:390, height:844 });
await page.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, store);
await page.goto('http://127.0.0.1:5180/rooms',{waitUntil:'networkidle2'});
await wait(800);
console.log(JSON.stringify(await page.evaluate(()=>{
  const b=(el)=>{ if(!el) return null; const r=el.getBoundingClientRect(); return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width)}; };
  const main=document.querySelector('main');
  return { scrollX: window.scrollX, dir: document.documentElement.dir, main: b(main), mainCls: main.className.slice(0,90), first: b(main.firstElementChild), firstCls: main.firstElementChild.className.slice(0,80), head: b(main.querySelector('h1')), ul: b(main.querySelector('ul')), body: b(document.body), doc: { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth } };
})));
await page.screenshot({ path:'/tmp/rev12/rooms-390b.png' });
await browser.close();
