import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev33'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn = JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars','--force-device-scale-factor=1'] });
for (const [w,vh] of [[1280,900],[390,844]]) {
  const p = await browser.newPage();
  await p.setViewport({ width:w, height:vh, deviceScaleFactor:1 });
  await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
  await p.goto('http://127.0.0.1:5180/',{waitUntil:'networkidle2'});
  await wait(1300);
  const hnd = await p.evaluateHandle(()=>[...document.querySelectorAll('button[aria-label]')].find(x=>/تعليق/.test(x.getAttribute('aria-label'))));
  await hnd.asElement().click();
  await wait(800);
  // reply to first comment twice so the count reads 2
  for (let i=0;i<2;i++){
    await p.evaluate(()=>{const b=[...document.querySelectorAll('[role="dialog"] button')].find(x=>x.textContent.trim()==='رد'); b?.click();});
    await wait(300);
    const f = await p.$('[role="dialog"] input, [role="dialog"] textarea');
    if (f) { await f.click(); await p.keyboard.type('رد رقم ' + (i+1)); await p.keyboard.press('Enter'); }
    await wait(600);
  }
  const collapsed = await p.evaluate(()=>{
    const dlg=document.querySelector('[role="dialog"]');
    const tog=[...(dlg?dlg.querySelectorAll('button'):[])].find(b=>/عرض الردود/.test(b.textContent));
    return {toggle: tog? tog.textContent.trim(): null, expanded: !!(dlg&&dlg.querySelector('ul ul')), rows: dlg? dlg.querySelectorAll('li').length:0};
  });
  console.log(w+' collapsed '+JSON.stringify(collapsed));
  await p.screenshot({ path:`${OUT}/collapsed-${w}.png` });
  await p.evaluate(()=>{const dlg=document.querySelector('[role="dialog"]'); const tog=[...dlg.querySelectorAll('button')].find(b=>/عرض الردود/.test(b.textContent)); tog?.click();});
  await wait(600);
  const expanded = await p.evaluate(()=>{
    const dlg=document.querySelector('[role="dialog"]');
    const tog=[...(dlg?dlg.querySelectorAll('button'):[])].find(b=>/إخفاء الردود/.test(b.textContent));
    const rail=dlg?dlg.querySelector('ul ul'):null;
    return {toggle: tog? tog.textContent.trim(): null, rail: !!rail, railBorder: rail? getComputedStyle(rail).borderInlineStartWidth+' '+getComputedStyle(rail).borderInlineStartColor:null, rows: dlg? dlg.querySelectorAll('li').length:0, overflowX:document.documentElement.scrollWidth-innerWidth};
  });
  console.log(w+' expanded '+JSON.stringify(expanded));
  await p.screenshot({ path:`${OUT}/expanded-${w}.png` });
  await p.close();
}
await browser.close();
