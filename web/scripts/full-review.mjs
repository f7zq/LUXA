import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev9'; mkdirSync(OUT,{recursive:true});
const store = readFileSync('/tmp/seeds/male.json','utf8');
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const pages = (process.argv[2] || '/learn,/games,/community/hub').split(',');
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w,h] of [[1280,900],[390,844]]) {
  const page = await browser.newPage();
  await page.setViewport({ width:w, height:h });
  await page.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, store);
  for (const r of pages) {
    await page.goto('http://127.0.0.1:5180'+r,{waitUntil:'networkidle2'});
    await wait(650);
    const info = await page.evaluate(()=>{
      const main=document.querySelector('main');
      const empty=[...main.querySelectorAll('*')].filter(el=>el.children.length===0 && !(el.textContent||'').trim() && !['IMG','SVG','PATH','I','INPUT','BR','HR'].includes(el.tagName) && el.getBoundingClientRect().width>40 && el.getBoundingClientRect().height>16).map(el=>({tag:el.tagName, cls:(el.className||'').toString().slice(0,40), w:Math.round(el.getBoundingClientRect().width), h:Math.round(el.getBoundingClientRect().height)})).slice(0,6);
      const clipped=[...main.querySelectorAll('*')].filter(el=>el.scrollWidth>el.clientWidth+2 && el.clientWidth>0).slice(0,4).map(el=>({tag:el.tagName, cls:(el.className||'').toString().slice(0,40)}));
      return { overflowX: document.documentElement.scrollWidth-innerWidth, height: Math.round(document.documentElement.scrollHeight), links: [...main.querySelectorAll('a')].map(a=>a.getAttribute('href')).filter(Boolean), empty, clipped };
    });
    console.log(w, r, JSON.stringify({overflowX:info.overflowX, height:info.height, linkCount:info.links.length, empty:info.empty, clipped:info.clipped}));
    await page.screenshot({ path:`${OUT}/${r.replace(/\W+/g,'_')}-${w}.png`, fullPage:true });
  }
  await page.close();
}
await browser.close();
