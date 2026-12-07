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
    await p.setViewport({ width:w, height:h });
    await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
    await p.goto('http://127.0.0.1:5180'+path,{waitUntil:'networkidle2'});
    await wait(800);
    const info = await p.evaluate(()=>{
      const cover = document.querySelector('.profile-cover');
      const nav = document.querySelector('nav[aria-label]');
      const caps = nav ? [...nav.querySelectorAll(':scope > div > span')].map(s=>s.textContent.trim()) : [];
      const pills = nav ? [...nav.querySelectorAll('button')].map(b=>b.textContent.trim()) : [];
      const rows = new Set(nav ? [...nav.querySelectorAll(':scope > div')].map(d=>Math.round(d.getBoundingClientRect().top)) : []);
      return {
        path: location.pathname,
        overflowX: document.documentElement.scrollWidth - innerWidth,
        pageH: document.documentElement.scrollHeight,
        cover: cover ? {h: Math.round(cover.getBoundingClientRect().height), w: Math.round(cover.getBoundingClientRect().width), imgs: cover.querySelectorAll('img').length, text: cover.innerText.trim()} : null,
        coverBg: cover ? getComputedStyle(cover).backgroundImage.slice(0,60) : null,
        navCaps: caps, navPills: pills.length, navRows: rows.size,
        deadLinks: [...document.querySelectorAll('a')].filter(a=>!a.getAttribute('href')||a.getAttribute('href')==='#').length,
      };
    });
    console.log(name+' '+w+'x'+h, JSON.stringify(info));
    await p.screenshot({ path:`${OUT}/${name}-${w}x${h}.png`, fullPage:true });
    await p.close();
  }
}
await browser.close();
