import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev37'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
seed.posts = [{ id:'p-probe-1', body:'منشور تجريبي: هحذفه دلوقتي وأشوف العدد بيقل.', at:new Date().toISOString(), likes:2, comments:0, liked:false, saved:false }];
const inn = JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const LIVE='https://luxa-d8f786ba04.surge.sh';
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars','--force-device-scale-factor=1'] });
for (const [w,vh] of [[1280,900],[390,844]]) {
  const p = await browser.newPage();
  await p.setViewport({width:w,height:vh,deviceScaleFactor:1});
  await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
  await p.goto(LIVE+'/',{waitUntil:'networkidle2'});
  await wait(1200);
  const art = async () => (await p.evaluateHandle(()=>[...document.querySelectorAll('article')].find(a=>/منشور تجريبي/.test(a.innerText)))).asElement();
  const a1 = await art();
  if (!a1) { console.log(w+' no post found'); await p.close(); continue; }
  await p.evaluate(()=>{const a=[...document.querySelectorAll('article')].find(x=>/منشور تجريبي/.test(x.innerText)); a.setAttribute('data-probe','1'); a.scrollIntoView({block:'center'});});
  await wait(300);
  await a1.screenshot({ path:`${OUT}/before-${w}.png` });
  // open the menu on this post
  const trigger = await p.$('article[data-probe] button[aria-label="خيارات"]');
  if (trigger) await trigger.click();
  await wait(600);
  const menu = await p.evaluate(()=>[...document.querySelectorAll('[role="menuitem"]')].map(el=>el.textContent.trim()));
  const delItem = await p.evaluateHandle(()=>[...document.querySelectorAll('[role="menuitem"]')].find(el=>el.textContent.includes('حذف المنشور')));
  if (delItem.asElement()) await delItem.asElement().click();
  await wait(600);
  const ask = await p.evaluate(()=>{const a=[...document.querySelectorAll('article')].find(x=>/منشور تجريبي/.test(x.innerText)); return a? a.innerText.replace(/\s+/g,' ').match(/تحذف المنشور نهائيًا؟/)?.[0] ?? null : null;});
  await a1.screenshot({ path:`${OUT}/confirm-${w}.png` });
  const yesBtn = await p.evaluateHandle(()=>{const a=[...document.querySelectorAll('article')].find(x=>/منشور تجريبي/.test(x.innerText)); return a? [...a.querySelectorAll('button')].find(x=>x.textContent.trim()==='حذف') : null;});
  if (yesBtn.asElement()) await yesBtn.asElement().click();
  await wait(800);
  const gone = await p.evaluate(()=>!/منشور تجريبي/.test(document.body.innerText));
  await p.screenshot({ path:`${OUT}/after-${w}.png` });
  await p.goto(LIVE+'/profile',{waitUntil:'networkidle2'});
  await wait(900);
  const stat = await p.evaluate(()=>{const b=document.body.innerText.replace(/\s+/g,' '); const m=b.match(/(\d+)\s*منشور/); return m? m[0]:null;});
  console.log(w+' menu='+JSON.stringify(menu)+' confirmShown='+!!ask+' deleted='+gone+' profilePosts='+JSON.stringify(stat));
  await p.close();
}
await browser.close();
