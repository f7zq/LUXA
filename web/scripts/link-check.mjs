import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const store = readFileSync('/tmp/seeds/male.json','utf8');
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const pages=(process.argv[2]||'/learn,/games,/community/hub').split(',');
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width:1280, height:900 });
await page.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, store);
const all=new Set();
for (const r of pages) {
  await page.goto('http://127.0.0.1:5180'+r,{waitUntil:'networkidle2'});
  await wait(500);
  const hrefs = await page.evaluate(()=>[...document.querySelectorAll('main a')].map(a=>a.getAttribute('href')).filter(Boolean));
  console.log(r, JSON.stringify(hrefs));
  hrefs.forEach(h=>all.add(h));
}
const bad=[];
for (const h of all) {
  await page.goto('http://127.0.0.1:5180'+h,{waitUntil:'domcontentloaded'});
  await wait(250);
  const ok = await page.evaluate(()=>!!document.querySelector('h1, textarea, button'));
  if (!ok) bad.push(h);
}
console.log('checked', all.size, 'bad', JSON.stringify(bad));
await browser.close();
