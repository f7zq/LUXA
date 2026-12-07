import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev12'; mkdirSync(OUT,{recursive:true});
const store = readFileSync('/tmp/seeds/male.json','utf8');
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width:1280, height:900 });
await page.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, store);
for (const [name,r] of [['hub','/community/hub'],['sitemap','/sitemap'],['landing','/landing']]) {
  await page.goto('http://127.0.0.1:5180'+r,{waitUntil:'networkidle2'});
  await wait(500);
  const hits = await page.evaluate(()=>[...document.querySelectorAll('a')].filter(a=>a.getAttribute('href')==='/rooms').length);
  console.log(name, 'links to /rooms:', hits);
}
// sidebar link
await page.goto('http://127.0.0.1:5180/games',{waitUntil:'networkidle2'});
await wait(500);
const side = await page.evaluate(()=>[...document.querySelectorAll('nav a, aside a')].filter(a=>a.getAttribute('href')==='/rooms').length);
console.log('sidebar /rooms links:', side);
// community card crop
await page.setViewport({ width:390, height:844 });
await page.goto('http://127.0.0.1:5180/community/hub',{waitUntil:'networkidle2'});
await wait(600);
await page.screenshot({ path:`${OUT}/hub-entry-390.png`, fullPage:true });
await browser.close();
