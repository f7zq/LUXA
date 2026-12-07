import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev8'; mkdirSync(OUT,{recursive:true});
const store = readFileSync('/tmp/seeds/male.json','utf8');
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width:390, height:844 });
await page.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, store);
for (const [name,r] of [['learn','/learn'],['games','/games'],['hub','/community/hub']]) {
  await page.goto('http://127.0.0.1:5180'+r,{waitUntil:'networkidle2'});
  await wait(600);
  const info = await page.evaluate(()=>{
    const main=document.querySelector('main');
    const head=main && [...main.children].find(el=>el.tagName==='HEADER');
    const slot=document.querySelector('[data-more-slot]');
    const h=head&&head.getBoundingClientRect(), s=slot&&slot.getBoundingClientRect();
    return { headTop: h&&Math.round(h.top), headBottom: h&&Math.round(h.bottom), slotTop: s&&Math.round(s.top), slotH: s&&Math.round(s.height), inMain: !!(main&&slot&&main.contains(slot)), parent: slot&&slot.parentElement&&slot.parentElement.tagName };
  });
  console.log(name, JSON.stringify(info));
  await page.screenshot({ path:`${OUT}/${name}-390.png` });
}
await browser.close();
