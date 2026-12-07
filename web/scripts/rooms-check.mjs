import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev12'; mkdirSync(OUT,{recursive:true});
const store = readFileSync('/tmp/seeds/male.json','utf8');
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars'] });
for (const [w,h] of [[1280,900],[390,844]]) {
  const page = await browser.newPage();
  await page.setViewport({ width:w, height:h });
  await page.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, store);

  await page.goto('http://127.0.0.1:5180/rooms',{waitUntil:'networkidle2'});
  await wait(700);
  const list = await page.evaluate(()=>{
    const cards=[...document.querySelectorAll('main li')].map(li=>li.textContent.replace(/\s+/g,' ').trim().slice(0,70));
    return { overflowX: document.documentElement.scrollWidth-innerWidth, height: Math.round(document.documentElement.scrollHeight), cards, links: [...document.querySelectorAll('main a')].map(a=>a.getAttribute('href')) };
  });
  console.log(w, '/rooms', JSON.stringify(list));
  await page.screenshot({ path:`${OUT}/rooms-${w}.png`, fullPage:true });

  await page.goto('http://127.0.0.1:5180/rooms/r1',{waitUntil:'networkidle2'});
  await wait(700);
  const room = await page.evaluate(()=>{
    const chat=[...document.querySelectorAll('section.card')].find(s=>/الشات/.test(s.textContent||''));
    const box=chat && chat.querySelector('.overflow-y-auto');
    return {
      overflowX: document.documentElement.scrollWidth-innerWidth,
      height: Math.round(document.documentElement.scrollHeight),
      title: (document.querySelector('h1')||{}).textContent,
      speakers: document.querySelectorAll('section.card ul li').length,
      chatLines: chat ? chat.querySelectorAll('b').length : 0,
      chatScroll: box ? { top: Math.round(box.scrollTop), h: box.scrollHeight, c: box.clientHeight } : null,
    };
  });
  console.log(w, '/rooms/r1', JSON.stringify(room));
  await page.screenshot({ path:`${OUT}/room-${w}.png` });

  // send a line
  await page.type('input[aria-label]', 'اختبار الشات');
  await page.keyboard.press('Enter');
  await wait(400);
  const after = await page.evaluate(()=>{
    const chat=[...document.querySelectorAll('section.card')].find(s=>/الشات/.test(s.textContent||''));
    const box=chat && chat.querySelector('.overflow-y-auto');
    return { hasNew: /اختبار الشات/.test(chat.textContent||''), top: box?Math.round(box.scrollTop):null, max: box?Math.round(box.scrollHeight-box.clientHeight):null };
  });
  console.log(w, 'send', JSON.stringify(after));

  // invite from the room
  await page.evaluate(()=>{ const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='دعوة'); b && b.click(); });
  await wait(350);
  const dlg = await page.evaluate(()=>{ const d=document.querySelector('[role=dialog]'); return d ? { link: d.querySelector('input').value, members: d.querySelectorAll('li').length } : null; });
  console.log(w, 'invite', JSON.stringify(dlg));
  await page.screenshot({ path:`${OUT}/room-invite-${w}.png` });
  await page.close();
}
await browser.close();
