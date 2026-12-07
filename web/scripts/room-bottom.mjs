import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev13'; mkdirSync(OUT,{recursive:true});
const store = readFileSync('/tmp/seeds/male.json','utf8');
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w,h] of [[1280,900],[390,844]]) {
  const page = await browser.newPage();
  await page.setViewport({ width:w, height:h });
  await page.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, store);
  await page.goto('http://127.0.0.1:5180/rooms/r1',{waitUntil:'networkidle2'});
  await wait(800);
  const geo = await page.evaluate(()=>{
    const scroller = [...document.querySelectorAll('div')].find(d=>d.className.includes('overflow-y-auto') && d.textContent.includes('مريم')===false && d.querySelector('form')===null && d.className.includes('flex-1'));
    const form = document.querySelector('form');
    const lines = [...document.querySelectorAll('span.block.text-\\[10\\.5px\\]')];
    const last = lines[lines.length-1];
    return {
      overflowX: document.documentElement.scrollWidth-innerWidth,
      formTop: form? Math.round(form.getBoundingClientRect().top):null,
      lastBottom: last? Math.round(last.getBoundingClientRect().bottom):null,
      gap: (form&&last)? Math.round(form.getBoundingClientRect().top-last.getBoundingClientRect().bottom):null,
      firstTop: lines[0]? Math.round(lines[0].getBoundingClientRect().top):null,
      scrollerTop: scroller? Math.round(scroller.getBoundingClientRect().top):null,
      scrollerBottom: scroller? Math.round(scroller.getBoundingClientRect().bottom):null,
      lines: lines.length,
    };
  });
  console.log(w, JSON.stringify(geo));
  await page.screenshot({ path:`${OUT}/room-${w}b.png` });
  // send test
  const input = await page.$('form input');
  await input.type('تجربة إرسال');
  await page.$eval('form button[type=submit]', b=>b.click());
  await wait(500);
  const after = await page.evaluate(()=>{
    const form=document.querySelector('form');
    const spans=[...document.querySelectorAll('span.block.text-\\[10\\.5px\\]')];
    const last=spans[spans.length-1];
    return { lines: spans.length, gap: Math.round(form.getBoundingClientRect().top-last.getBoundingClientRect().bottom), text: last.textContent };
  });
  console.log(w, 'after-send', JSON.stringify(after));
  await page.screenshot({ path:`${OUT}/room-${w}c.png` });
  await page.close();
}
await browser.close();
