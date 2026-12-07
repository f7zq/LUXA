import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev22'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn = JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w,h] of [[1280,900],[390,844]]) {
  const p = await browser.newPage();
  await p.setViewport({ width:w, height:h, deviceScaleFactor:1 });
  await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
  await p.goto('http://127.0.0.1:5180/admin',{waitUntil:'networkidle2'});
  await wait(900);
  const info = await p.evaluate(()=>{
    const nav=[...document.querySelectorAll('nav')].find(n=>n.textContent.includes('نظرة عامة'));
    const clusters=[...nav.querySelectorAll(':scope > div')].map(d=>{const r=d.getBoundingClientRect();return {t:Math.round(r.top),l:Math.round(r.left),w:Math.round(r.width),cap:d.querySelector('span').textContent.trim(),n:d.querySelectorAll('button').length};});
    return {overflowX:document.documentElement.scrollWidth-innerWidth, clusters, pills:nav.querySelectorAll('button').length};
  });
  console.log('admin '+w+'x'+h, JSON.stringify(info));
  await p.screenshot({ path:`${OUT}/admin-${w}-s1.png` });
  await p.evaluate(()=>window.scrollTo(0, document.scrollingElement.scrollHeight));
  await wait(320);
  await p.screenshot({ path:`${OUT}/admin-${w}-s9.png` });
  await p.close();
}
await browser.close();
