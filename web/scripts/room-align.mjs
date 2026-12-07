import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const store = readFileSync('/tmp/seeds/male.json','utf8');
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w,h] of [[1280,900],[390,844]]) {
  const page = await browser.newPage();
  await page.setViewport({ width:w, height:h });
  await page.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, store);
  await page.goto('http://127.0.0.1:5180/rooms/r1',{waitUntil:'networkidle2'});
  await wait(700);
  console.log(w, JSON.stringify(await page.evaluate(()=>{
    const chat=[...document.querySelectorAll('section')].find(s=>s.querySelector('form'));
    const form=document.querySelector('form');
    const btns=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='خروج');
    const row=btns?btns.closest('div').parentElement.parentElement:null;
    return {
      overflowX: document.documentElement.scrollWidth-innerWidth,
      pageH: Math.round(document.documentElement.scrollHeight),
      chatBottom: chat?Math.round(chat.getBoundingClientRect().bottom):null,
      colBottom: btns?Math.round(btns.getBoundingClientRect().bottom):null,
      delta: (chat&&btns)?Math.round(chat.getBoundingClientRect().bottom-btns.getBoundingClientRect().bottom):null,
      formTop: form?Math.round(form.getBoundingClientRect().top):null,
    };
  })));
  await page.close();
}
await browser.close();
