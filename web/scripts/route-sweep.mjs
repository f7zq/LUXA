import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn = JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const ROUTES = ['/','/landing','/login','/register','/verify','/reset','/reset/new','/learn','/lesson','/lesson/new-word','/unit/3','/review','/flashcards','/speed','/practice','/questions','/mistakes','/placement','/level-test','/daily-assessment','/dictionary','/library','/library/story','/sessions','/security','/your-data','/subscription','/subscription/done','/sitemap','/rooms','/orders','/welcome','/onboarding','/search','/community/hub','/profile','/profile/achievements','/settings','/notifications','/admin','/admin/reports','/messages','/messages/thread','/messages/reply','/messages/emoji','/communities','/games','/terms','/privacy','/support','/points','/profile/settings','/rooms/1','/u/'+ (seed.profile?.username||'mostafa'),'/nope-404'];
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
const p = await browser.newPage();
await p.setViewport({width:1280,height:900,deviceScaleFactor:1});
await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
const errs=[];
p.on('pageerror', e=>errs.push('pageerror: '+e.message));
p.on('console', m=>{ if(m.type()==='error') errs.push('console: '+m.text().slice(0,200)); });
let bad=0;
for (const r of ROUTES) {
  errs.length=0;
  await p.goto('http://127.0.0.1:5180'+r,{waitUntil:'networkidle2'});
  await wait(500);
  const info = await p.evaluate(()=>{
    const root=document.getElementById('root');
    const h=document.querySelector('h1, h2');
    return { len: root? root.innerText.replace(/\s+/g,' ').trim().length:0, head: h? h.textContent.trim().slice(0,40):null, skeleton: !!document.querySelector('.sk'), overflowX: document.documentElement.scrollWidth-innerWidth };
  });
  const flag = info.len<40 || info.skeleton || errs.length || info.overflowX>0;
  if (flag) bad++;
  console.log((flag?'FAIL ':'ok   ')+r+' '+JSON.stringify({...info, errs}));
}
console.log('routes='+ROUTES.length+' problems='+bad);
await browser.close();
