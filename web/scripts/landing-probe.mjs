import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev39'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/empty.json','utf8'));
const inn=JSON.stringify({...seed, signedIn:false});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars','--force-device-scale-factor=1'] });
for (const [w,vh] of [[1280,900],[390,844]]) {
  const p = await browser.newPage();
  await p.setViewport({width:w,height:vh,deviceScaleFactor:1});
  await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
  await p.goto('http://127.0.0.1:5180/',{waitUntil:'networkidle2'});
  await wait(1200);
  const first = p.url();
  await p.screenshot({ path:`${OUT}/landing-${w}.png`, fullPage:false });
  // a closed page bounces back to the welcome page
  await p.goto('http://127.0.0.1:5180/learn',{waitUntil:'networkidle2'});
  await wait(900);
  const bounced = p.url();
  await p.goto('http://127.0.0.1:5180/',{waitUntil:'networkidle2'});
  await wait(1000);
  const cta = await p.evaluateHandle(()=>[...document.querySelectorAll('a')].find(a=>/ابدأ رحلتك|ابدئي رحلتك|بدء الرحلة/.test(a.textContent)));
  await cta.asElement().click(); await wait(900);
  const ctaUrl = p.url();
  await p.goto('http://127.0.0.1:5180/landing',{waitUntil:'networkidle2'});
  await wait(900);
  const signIn = await p.evaluateHandle(()=>[...document.querySelectorAll('a')].find(a=>/تسجيل الدخول/.test(a.textContent)));
  await signIn.asElement().click(); await wait(900);
  console.log(w+' first='+first+' bouncedFromLearn='+bounced+' cta='+ctaUrl+' signin='+p.url()+' overflowX='+await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth));
  await p.close();
}
await browser.close();
