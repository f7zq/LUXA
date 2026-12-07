import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev31'; mkdirSync(OUT,{recursive:true});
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
  await wait(900);
  const opened = await p.evaluate(()=>!!document.querySelector('[role="dialog"]'));
  await p.evaluate(()=>{const b=[...document.querySelectorAll('[role="dialog"] button')].find(x=>x.textContent.trim()==='رد'); b?.click();});
  await wait(400);
  const field = await p.$('[role="dialog"] input, [role="dialog"] textarea, [role="dialog"] [contenteditable="true"]');
  if (field) { await field.click(); await p.keyboard.type('كلام رد على التعليق'); await p.keyboard.press('Enter'); }
  await wait(800);
  const stillOpen = await p.evaluate(()=>!!document.querySelector('[role="dialog"]'));
  if (!stillOpen) {
    const again = await p.evaluateHandle(()=>[...document.querySelectorAll('button[aria-label]')].find(x=>/تعليق/.test(x.getAttribute('aria-label'))));
    await again.asElement().click();
    await wait(800);
  }
  const info = await p.evaluate(()=>{
    const dlg=document.querySelector('[role="dialog"]');
    const rail=dlg?dlg.querySelector('ul ul')||dlg.querySelector('li ul'):null;
    const lis=[...(dlg?dlg.querySelectorAll('li'):[])];
    const nestedLi=rail?rail.querySelector('li'):null;
    const cs=rail?getComputedStyle(rail):null;
    return {opened:!!dlg, rows:lis.length, rail:!!rail,
      railBorder: cs? cs.borderInlineStartColor+' / '+cs.borderInlineStartWidth : null,
      railIndent: rail? Math.round(rail.getBoundingClientRect().left - rail.parentElement.getBoundingClientRect().left) : null,
      nestedBg: nestedLi? getComputedStyle(nestedLi).backgroundColor : null,
      nestedLabel: nestedLi? nestedLi.innerText.split('\n').slice(0,2).join(' | ') : null,
      overflowX:document.documentElement.scrollWidth-innerWidth};
  });
  console.log(w+' '+JSON.stringify(info));
  await p.screenshot({ path:`${OUT}/thread-${w}.png` });
  await p.close();
}
await browser.close();
