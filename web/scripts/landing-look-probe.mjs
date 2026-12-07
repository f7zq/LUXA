import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev40'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/empty.json','utf8'));
const inn=JSON.stringify({...seed, signedIn:false});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars','--force-device-scale-factor=1'] });
for (const theme of ['light','dark']) {
  for (const [w,vh] of [[1920,1080],[1280,900],[390,844]]) {
    const p = await browser.newPage();
    await p.setViewport({width:w,height:vh,deviceScaleFactor:1});
    await p.evaluateOnNewDocument((v,t)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme',t);}, inn, theme);
    await p.goto('http://127.0.0.1:5180/landing',{waitUntil:'networkidle2'});
    await wait(1100);
    const info = await p.evaluate(()=>{
      const cards=[...document.querySelectorAll('.land-card')].map(c=>{const r=c.getBoundingClientRect(); return {w:Math.round(r.width),h:Math.round(r.height),x:Math.round(r.x)};});
      const hero=document.querySelector('main section');
      const orbit=document.querySelector('.orbit-ring--3');
      const sub=document.querySelector('.land-card p');
      const body=document.querySelector('main p');
      const lum=(c)=>{const m=c.match(/[\d.]+/g).map(Number).slice(0,3).map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)});return 0.2126*m[0]+0.7152*m[1]+0.0722*m[2];};
      const ratio=(a,b)=>{const l1=lum(a),l2=lum(b);return Math.round(((Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05))*100)/100;};
      const page=getComputedStyle(document.querySelector('.landing')).backgroundColor;
      return {
        cards,
        equalHeights: cards.length===3 && new Set(cards.map(c=>c.h)).size===1,
        equalWidths: cards.length===3 && new Set(cards.map(c=>c.w)).size===1,
        orbitBox: orbit? {x:Math.round(orbit.getBoundingClientRect().x), w:Math.round(orbit.getBoundingClientRect().width)}:null,
        textCol: (()=>{const r=document.querySelector('main section > div').getBoundingClientRect(); return {x:Math.round(r.x),w:Math.round(r.width)};})(),
        cardSubContrast: sub? ratio(getComputedStyle(sub).color, getComputedStyle(sub.closest('a')).backgroundColor):null,
        heroBodyContrast: body? ratio(getComputedStyle(body).color, page):null,
        overflowX: document.documentElement.scrollWidth-innerWidth,
        teaser: [...document.querySelectorAll('.land-card')].map(a=>a.getAttribute('href')),
      };
    });
    console.log(theme+' '+w+' '+JSON.stringify(info));
    await p.screenshot({ path:`${OUT}/${theme}-${w}.png`, fullPage: w===1280 });
    await p.close();
  }
}
await browser.close();
