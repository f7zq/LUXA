import puppeteer from 'puppeteer-core';
import { readFileSync } from 'node:fs';
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const inn=JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const LIVE='https://luxa-d8f786ba04.surge.sh';
const ROUTES=['/','/landing','/login','/register','/verify','/reset','/reset/new','/learn','/lesson','/lesson/new-word','/unit/3','/review','/flashcards','/speed','/practice','/questions','/mistakes','/placement','/level-test','/daily-assessment','/dictionary','/library','/library/story','/sessions','/security','/your-data','/subscription','/subscription/done','/sitemap','/rooms','/rooms/r1','/rooms/r2','/orders','/welcome','/onboarding','/search','/community/hub','/profile','/profile/achievements','/settings','/notifications','/admin','/admin/reports','/messages','/messages/thread','/messages/reply','/messages/emoji','/communities','/games','/terms','/privacy','/support'];
const b = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars','--force-device-scale-factor=1'] });
for (const [w,vh] of [[320,780],[768,1024]]) {
  const p = await b.newPage(); await p.setViewport({width:w,height:vh,deviceScaleFactor:1});
  await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
  let bad=0;
  for (const r of ROUTES) {
    await p.goto(LIVE+r,{waitUntil:'networkidle2'}); await wait(450);
    const info = await p.evaluate(()=>{
      const vw=innerWidth;
      const wide=[...document.querySelectorAll('body *')].filter(el=>{
        const rect=el.getBoundingClientRect();
        if(!rect.width||rect.height<2) return false;
        const st=getComputedStyle(el);
        if(st.position==='fixed'||st.visibility==='hidden'||st.display==='none') return false;
        return rect.right>vw+1.5 || rect.left<-1.5;
      }).slice(0,3).map(el=>el.tagName.toLowerCase()+'.'+(el.className||'').toString().split(' ').slice(0,3).join('.'));
      return { overflowX: document.documentElement.scrollWidth-innerWidth, wide, len: document.getElementById('root').innerText.replace(/\s+/g,' ').trim().length };
    });
    if (info.overflowX>0 || info.wide.length || info.len<40) { bad++; console.log(w+' '+r+' '+JSON.stringify(info)); }
  }
  console.log('== '+w+' problems='+bad+' of '+ROUTES.length);
  await p.close();
}
await b.close();
