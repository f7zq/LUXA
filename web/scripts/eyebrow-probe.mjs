import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev23'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn = JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const routes=['/dictionary','/library','/practice','/games','/learn','/lesson','/speed','/mistakes','/placement','/questions','/search','/security','/sessions','/your-data','/orders','/subscription','/community/hub','/notifications','/messages','/profile/achievements'];
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w,h] of [[1280,900],[390,844]]) {
  const p = await browser.newPage();
  await p.setViewport({ width:w, height:h, deviceScaleFactor:1 });
  await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
  for (const r of routes) {
    await p.goto('http://127.0.0.1:5180'+r,{waitUntil:'networkidle2'});
    await wait(450);
    const info = await p.evaluate(()=>{
      const eb=[...document.querySelectorAll('span')].filter(s=>s.firstElementChild&&s.firstElementChild.tagName==='B'&&s.lastElementChild&&s.lastElementChild.getAttribute('dir')==='ltr');
      const first=eb[0];
      return {path:location.pathname, overflowX:document.documentElement.scrollWidth-innerWidth,
        eyebrow: first? first.innerText.replace(/\n/g,' | ') : null,
        missingAr: eb.filter(s=>s.firstElementChild.textContent.trim()==='').length};
    });
    console.log(w+' '+r+' '+JSON.stringify(info));
    if (['/dictionary','/library','/practice','/community/hub','/speed','/search'].includes(r))
      await p.screenshot({ path:`${OUT}/${r.replace(/\W/g,'_')}-${w}.png` });
  }
  await p.close();
}
await browser.close();
