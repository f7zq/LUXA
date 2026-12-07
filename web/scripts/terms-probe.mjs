import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev18'; mkdirSync(OUT,{recursive:true});
const store = readFileSync('/tmp/seeds/male.json','utf8');
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w,h] of [[1280,900],[390,844]]) {
  const page = await browser.newPage();
  await page.setViewport({ width:w, height:h });
  await page.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');localStorage.removeItem('luxa.consent.terms');}, store);
  await page.goto('http://127.0.0.1:5180/register',{waitUntil:'networkidle2'});
  await wait(600);
  const before = await page.evaluate(()=>{
    const cb=document.querySelector('input[type=checkbox]');
    const btn=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('شروط الاستخدام'));
    return {boxDisabled: cb? cb.disabled : null, termsButton: !!btn, overflowX: document.documentElement.scrollWidth-innerWidth};
  });
  // tick the box: the terms open over the page
  await page.evaluate(()=>{ const cb=document.querySelector('input[type=checkbox]'); cb.click(); });
  await wait(600);
  const dlg = await page.evaluate(()=>{
    const d=document.querySelector('[role=dialog]');
    if(!d) return null;
    const r=d.getBoundingClientRect();
    const panel=d.firstElementChild.getBoundingClientRect();
    const accept=[...d.querySelectorAll('button')].find(b=>b.textContent.includes('أوافق'));
    const ar=accept?accept.getBoundingClientRect():null;
    return {panelW:Math.round(panel.width),panelH:Math.round(panel.height),top:Math.round(panel.top),bottom:Math.round(panel.bottom),acceptVisible: ar? (ar.top>=0 && ar.bottom<=innerHeight):null, vh:innerHeight};
  });
  console.log(w+'x'+h, JSON.stringify({before, dlg}));
  await page.screenshot({ path:`${OUT}/terms-${w}x${h}.png` });
  // accept and confirm the box is checked
  await page.evaluate(()=>{ const b=[...document.querySelectorAll('[role=dialog] button')].find(x=>x.textContent.includes('أوافق')); if(b) b.click(); });
  await wait(500);
  const after = await page.evaluate(()=>({checked: document.querySelector('input[type=checkbox]').checked, dialog: !!document.querySelector('[role=dialog]'), consent: !!localStorage.getItem('luxa.consent.terms')}));
  console.log('after '+w+'x'+h, JSON.stringify(after));
  await page.screenshot({ path:`${OUT}/terms-after-${w}x${h}.png` });
  await page.close();
}
await browser.close();
