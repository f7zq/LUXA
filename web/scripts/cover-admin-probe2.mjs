import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev22'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn = JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w,h] of [[1280,900],[390,844]]) {
  for (const [name, path] of [['profile','/profile'],['admin','/admin']]) {
    const p = await browser.newPage();
    await p.setViewport({ width:w, height:h, deviceScaleFactor:1 });
    await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
    await p.goto('http://127.0.0.1:5180'+path,{waitUntil:'networkidle2'});
    await wait(900);
    const info = await p.evaluate(()=>{
      const navs=[...document.querySelectorAll('nav[aria-label]')];
      const nav = navs[navs.length-1];
      const isAdminNav = nav && [...nav.querySelectorAll('button')].some(b=>/نظرة عامة/.test(b.textContent));
      const caps = isAdminNav ? [...nav.querySelectorAll(':scope > div > span')].map(s=>s.textContent.trim()) : [];
      const pills = isAdminNav ? [...nav.querySelectorAll('button')].map(b=>b.textContent.trim()) : [];
      const rows = isAdminNav ? [...new Set([...nav.querySelectorAll(':scope > div')].map(d=>Math.round(d.getBoundingClientRect().top)))] : [];
      const scroller = document.scrollingElement;
      return {path:location.pathname, overflowX: document.documentElement.scrollWidth-innerWidth, pageH: scroller.scrollHeight, vh: innerHeight,
        navCaps: caps, pills: pills.length, clusterTops: rows,
        cover: document.querySelector('.profile-cover') ? Math.round(document.querySelector('.profile-cover').getBoundingClientRect().height) : null,
        imgsInHeader: document.querySelectorAll('section.card img').length};
    });
    console.log(name+' '+w+'x'+h, JSON.stringify(info));
    const steps = Math.ceil(info.pageH / h);
    for (let i=0;i<Math.min(steps,4);i++){
      await p.evaluate((y)=>window.scrollTo(0,y), i*h);
      await wait(320);
      await p.screenshot({ path:`${OUT}/${name}-${w}-s${i+1}.png` });
    }
    await p.close();
  }
}
await browser.close();
