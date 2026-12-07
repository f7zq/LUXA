import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev20'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const signedOut = JSON.stringify({...seed, signedIn:false});
const signedIn = JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w,h] of [[1280,900],[390,844]]) {
  const page = await browser.newPage();
  await page.setViewport({ width:w, height:h });
  // 1) no session, deep link
  await page.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, signedOut);
  await page.goto('http://127.0.0.1:5180/rooms/r1',{waitUntil:'networkidle2'});
  await wait(800);
  const g1 = await page.evaluate(()=>({path:location.pathname, from: history.state?.usr?.from ?? null, overflowX:document.documentElement.scrollWidth-innerWidth}));
  console.log('guest '+w+'x'+h, JSON.stringify(g1));
  await page.screenshot({ path:`${OUT}/login-${w}x${h}.png` });
  // also the home page must not open
  await page.goto('http://127.0.0.1:5180/',{waitUntil:'networkidle2'});
  await wait(500);
  console.log('guest-home '+w+'x'+h, JSON.stringify(await page.evaluate(()=>({path:location.pathname}))));
  await page.close();

  // 2) session present: deep link opens, and survives a reload
  const p2 = await browser.newPage();
  await p2.setViewport({ width:w, height:h });
  await p2.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, signedIn);
  await p2.goto('http://127.0.0.1:5180/rooms/r1',{waitUntil:'networkidle2'});
  await wait(700);
  const a1 = await p2.evaluate(()=>location.pathname);
  await p2.reload({waitUntil:'networkidle2'});
  await wait(700);
  const a2 = await p2.evaluate(()=>({path:location.pathname, signedIn: JSON.parse(localStorage.getItem('luxa.store.v1')).signedIn}));
  console.log('member '+w+'x'+h, JSON.stringify({first:a1, afterReload:a2}));
  // 3) sign out from settings
  await p2.goto('http://127.0.0.1:5180/profile/settings',{waitUntil:'networkidle2'});
  await wait(700);
  const clicked = await p2.evaluate(()=>{
    const b=[...document.querySelectorAll('button')].find(x=>/تسجيل الخروج|خروج/.test(x.textContent));
    if(!b) return false; b.click(); return true;
  });
  await wait(500);
  const confirmed = await p2.evaluate(()=>{
    const d=document.querySelector('[role=dialog]');
    const b=d?[...d.querySelectorAll('button')].find(x=>/تسجيل الخروج|خروج/.test(x.textContent)):null;
    if(!b) return false; b.click(); return true;
  });
  await wait(800);
  console.log('signout '+w+'x'+h, JSON.stringify({clicked, confirmed, ...(await p2.evaluate(()=>({path:location.pathname, signedIn: JSON.parse(localStorage.getItem('luxa.store.v1')).signedIn})))}));
  await p2.screenshot({ path:`${OUT}/after-signout-${w}x${h}.png` });
  await p2.close();
}
await browser.close();
