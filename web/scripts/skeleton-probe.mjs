import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev34'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn = JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars','--force-device-scale-factor=1'] });
for (const [w,vh] of [[1280,900],[390,844]]) {
  const p = await browser.newPage();
  await p.setViewport({width:w,height:vh,deviceScaleFactor:1});
  await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
  await p.setRequestInterception(true);
  p.on('request', (req)=>{
    const u = req.url();
    if (/\/assets\/(?!index-)[A-Za-z0-9_-]+\.js$/.test(u)) { setTimeout(()=>req.continue().catch(()=>{}), 2200); }
    else req.continue().catch(()=>{});
  });
  await p.goto('http://127.0.0.1:5180/',{waitUntil:'domcontentloaded'});
  await wait(2600);
  // now open a screen whose file is not loaded yet
  await p.evaluate(()=>{ history.pushState({}, '', '/communities'); dispatchEvent(new PopStateEvent('popstate')); });
  await wait(700);
  const during = await p.evaluate(()=>({ sk: document.querySelectorAll('.sk').length, busy: !!document.querySelector('[aria-busy="true"]'), text: document.getElementById('root').innerText.replace(/\s+/g,' ').slice(0,60) }));
  console.log(w+' loading '+JSON.stringify(during));
  await p.screenshot({ path:`${OUT}/loading-${w}.png` });
  await wait(3000);
  const after = await p.evaluate(()=>({ sk: document.querySelectorAll('.sk').length, head: (document.querySelector('h1,h2')||{}).textContent||null, len: document.getElementById('root').innerText.replace(/\s+/g,' ').trim().length }));
  console.log(w+' after  '+JSON.stringify(after));
  await p.screenshot({ path:`${OUT}/after-${w}.png` });
  await p.close();
}
await browser.close();
