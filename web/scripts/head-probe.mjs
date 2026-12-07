import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const store = readFileSync('/tmp/seeds/male.json','utf8');
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w,h] of [[1280,900],[1280,700],[390,844]]) {
  const page = await browser.newPage();
  await page.setViewport({ width:w, height:h });
  await page.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, store);
  await page.goto('http://127.0.0.1:5180/rooms/r1',{waitUntil:'networkidle2'});
  await wait(600);
  const out = await page.evaluate(()=>{
    const h1=document.querySelector('h1');
    const topic=h1.nextElementSibling;
    const box=(el)=>el?{text:el.textContent.trim(),w:Math.round(el.getBoundingClientRect().width),sw:el.scrollWidth,cw:el.clientWidth,top:Math.round(el.getBoundingClientRect().top),h:Math.round(el.getBoundingClientRect().height)}:null;
    const card=h1.closest('section');
    return {h1:box(h1), topic:box(topic), card:box(card), headerRow:box(h1.parentElement)};
  });
  console.log(w+'x'+h, JSON.stringify(out));
  await page.close();
}
await browser.close();
