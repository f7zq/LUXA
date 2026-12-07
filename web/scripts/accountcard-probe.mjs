import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev35'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn = JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars','--force-device-scale-factor=1'] });
for (const [w,vh] of [[1280,900],[390,844],[320,780]]) {
  const p = await browser.newPage();
  await p.setViewport({width:w,height:vh,deviceScaleFactor:1});
  await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
  await p.goto('http://127.0.0.1:5180/',{waitUntil:'networkidle2'});
  await wait(900);
  const tapTrigger = () => p.evaluate(()=>{const b=document.querySelector('button[aria-label="حسابك"]'); if(b) b.click();});
  const nameInBar = await p.evaluate(()=>{const b=document.querySelector('button[aria-label="حسابك"]'); return b? b.innerText.trim(): null;});
  await tapTrigger();
  await wait(500);
  const card = await p.evaluate(()=>{
    const d=document.querySelector('[role="dialog"][aria-label="حسابك"]');
    if(!d) return {open:false};
    const r=d.getBoundingClientRect();
    return { open:true, text:d.innerText.replace(/\s+/g,' ').trim(), rect:{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)},
      inView: r.x>=0 && r.right<=innerWidth+1, overflowX: document.documentElement.scrollWidth-innerWidth,
      buttons: [...d.querySelectorAll('button')].map(b=>b.getAttribute('aria-label')||b.textContent.trim()) };
  });
  console.log(w+' bar='+JSON.stringify(nameInBar)+' card='+JSON.stringify(card));
  await p.screenshot({ path:`${OUT}/card-${w}.png` });
  const dlg = await p.$('[role="dialog"][aria-label="حسابك"]');
  if (dlg) await dlg.screenshot({ path:`${OUT}/card-only-${w}.png` });
  console.log(w+' bar-text='+JSON.stringify(await p.evaluate(()=>document.querySelector('button[aria-label="حسابك"]').innerText.trim())));
  // Escape closes
  await p.keyboard.press('Escape'); await wait(300);
  const afterEsc = await p.evaluate(()=>!!document.querySelector('[role="dialog"][aria-label="حسابك"]'));
  // reopen, click outside
  await tapTrigger(); await wait(300);
  await p.mouse.click(5, vh-40); await wait(300);
  const afterOut = await p.evaluate(()=>!!document.querySelector('[role="dialog"][aria-label="حسابك"]'));
  // reopen, gold button goes to the account
  await tapTrigger(); await wait(300);
  await p.evaluate(()=>{const d=document.querySelector('[role="dialog"][aria-label="حسابك"]'); const b=[...d.querySelectorAll('button')].find(x=>/افتح الحساب/.test(x.textContent)); b.click();});
  await wait(900);
  const url = p.url();
  console.log(w+' esc-closed='+(!afterEsc)+' outside-closed='+(!afterOut)+' open-button->'+url);
  await p.close();
}
await browser.close();
