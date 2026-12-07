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
  const card=[...document.querySelectorAll('section.card')].find(s=>/متتالية/.test(s.textContent||''));
  const cells=[...card.querySelectorAll('span')].filter(s=>s.className.includes('place-items-center')).map(s=>({d:s.textContent.trim(), lit:s.className.includes('goldgrad')}));
  return { head: card.querySelector('b').textContent.trim(), cells };
})));
await browser.close();
