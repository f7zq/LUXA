import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev11'; mkdirSync(OUT,{recursive:true});
const store = readFileSync('/tmp/seeds/male.json','utf8');
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w,h] of [[1280,900],[390,844]]) {
  const page = await browser.newPage();
  await page.setViewport({ width:w, height:h });
  await page.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, store);
  await page.goto('http://127.0.0.1:5180/games',{waitUntil:'networkidle2'});
  await wait(700);
  const base = await page.evaluate(()=>({overflowX: document.documentElement.scrollWidth-innerWidth, height: Math.round(document.documentElement.scrollHeight)}));
  // open the first game card
  const opened = await page.evaluate(()=>{
    const btn=[...document.querySelectorAll('button[aria-expanded]')][0];
    if(!btn) return false; btn.click(); return true;
  });
  await wait(350);
  const inv = await page.evaluate(()=>{
    const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='دعوة');
    if(!b) return null;
    const r=b.getBoundingClientRect();
    return { found:true, x:Math.round(r.x), y:Math.round(r.y), w:Math.round(r.width), h:Math.round(r.height) };
  });
  await page.screenshot({ path:`${OUT}/games-open-${w}.png`, fullPage:true });
  await page.evaluate(()=>{ const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='دعوة'); b && b.click(); });
  await wait(400);
  const dlg = await page.evaluate(()=>{
    const d=document.querySelector('[role="dialog"]');
    if(!d) return null;
    const r=d.getBoundingClientRect();
    const input=d.querySelector('input');
    return { w:Math.round(r.width), h:Math.round(r.height), link: input && input.value, members: d.querySelectorAll('li').length, buttons: [...d.querySelectorAll('li button')].length, overflowInside: d.querySelector('.overflow-y-auto') ? d.querySelector('.overflow-y-auto').scrollHeight > d.querySelector('.overflow-y-auto').clientHeight : null };
  });
  console.log(w, JSON.stringify({base, opened, inv, dlg, overflowX: await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)}));
  await page.screenshot({ path:`${OUT}/invite-${w}.png` });
  await page.close();
}
await browser.close();
