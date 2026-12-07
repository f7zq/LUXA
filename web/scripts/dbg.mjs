import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn = JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
const p = await browser.newPage();
await p.setViewport({width:1280,height:900});
await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
await p.goto('http://127.0.0.1:5180/',{waitUntil:'networkidle2'});
await wait(900);
console.log(JSON.stringify(await p.evaluate(()=>({
  labels:[...document.querySelectorAll('button[aria-label]')].map(b=>b.getAttribute('aria-label')).slice(0,20),
  dialogs:document.querySelectorAll('[role="dialog"]').length,
}))));
await browser.close();
