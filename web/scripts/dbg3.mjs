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
await wait(1300);
const hnd = await p.evaluateHandle(()=>[...document.querySelectorAll('button[aria-label]')].find(x=>/تعليق/.test(x.getAttribute('aria-label'))));
try { await hnd.asElement().click(); } catch(e) { console.log('click err', e.message); }
await wait(900);
console.log('after handle click', JSON.stringify(await p.evaluate(()=>({d:document.querySelectorAll('[role="dialog"]').length, open:document.querySelectorAll('[aria-modal="true"]').length}))));
// try dispatching a raw event
await p.evaluate(()=>{const b=[...document.querySelectorAll('button[aria-label]')].find(x=>/تعليق/.test(x.getAttribute('aria-label'))); b.dispatchEvent(new MouseEvent('click',{bubbles:true}));});
await wait(900);
console.log('after dispatch', JSON.stringify(await p.evaluate(()=>({d:document.querySelectorAll('[role="dialog"]').length}))));
await browser.close();
