import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev19'; mkdirSync(OUT,{recursive:true});
const store = readFileSync('/tmp/seeds/male.json','utf8');
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w,h] of [[1280,900],[390,844]]) {
  const page = await browser.newPage();
  await page.setViewport({ width:w, height:h });
  await page.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, store);
  await page.goto('http://127.0.0.1:5180/notifications',{waitUntil:'networkidle2'});
  await wait(700);
  const geo = await page.evaluate(()=>{
    const rows=[...document.querySelectorAll('section a')];
    return {overflowX:document.documentElement.scrollWidth-innerWidth, pageScroll:document.documentElement.scrollHeight-innerHeight,
      icons: rows.map(r=>{const svg=r.querySelector('svg'); const box=r.querySelector('svg')?.parentElement; return {label:r.textContent.trim().slice(0,10), icon: svg? svg.getAttribute('class')?.slice(0,0)||'svg':null, tone: box? getComputedStyle(box).color : null};}).slice(0,8)};
  });
  console.log(w+'x'+h, JSON.stringify(geo));
  await page.screenshot({ path:`${OUT}/notif-${w}x${h}.png` });
  await page.close();
}
await browser.close();
