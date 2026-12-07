import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev6'; mkdirSync(OUT,{recursive:true});
const store = readFileSync('/tmp/seeds/male.json','utf8');
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width:1280, height:900 });
await page.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, store);
await page.goto('http://127.0.0.1:5180/sitemap',{waitUntil:'networkidle2'});
await wait(600);
const links = await page.evaluate(()=>[...document.querySelectorAll('main a')].map(a=>a.getAttribute('href')));
console.log('links', links.length, 'overflowX', await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth));
await page.screenshot({ path:`${OUT}/sitemap-1280.png` });
const bad=[];
for (const href of links) {
  await page.goto('http://127.0.0.1:5180'+href,{waitUntil:'domcontentloaded'});
  await wait(280);
  const h1 = await page.evaluate(()=>{ const h=document.querySelector('h1'); return h?h.textContent.trim().slice(0,40):''; });
  if (!h1) bad.push(href);
}
console.log('missing h1:', JSON.stringify(bad));
await page.setViewport({ width:390, height:844 });
await page.goto('http://127.0.0.1:5180/sitemap',{waitUntil:'networkidle2'});
await wait(500);
console.log('390 overflowX', await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth));
await page.screenshot({ path:`${OUT}/sitemap-390.png` });
await browser.close();
