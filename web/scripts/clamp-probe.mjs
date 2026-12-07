import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const OUT='/tmp/rev38'; mkdirSync(OUT,{recursive:true});
const seed = JSON.parse(readFileSync('/tmp/seeds/male.json','utf8'));
const long = 'النهاردة جربت طريقة جديدة في المراجعة: أكتب الكلمة في جملة من حياتي، وبعدها أسمعها بصوت عالي قبل ما أنام. الفرق إن الكلمة بقت مربوطة بموقف حصل فعلًا، مش بس بترجمة على الورق. جربتها سبع أيام على التوالي، ولقيت نفسي بافتكر ٩ من ١٠ كلمات من غير ما أرجع للقايمة. الحاجة اللي ساعدتني أكتر إني أسجل الجمل بصوتي وأسمعها في الطريق، لأن الأذن بتثبت أسرع من العين. لو حد بيجرب حاجة شبه كده يحكيلي عملها إزاي.';
seed.posts=[{id:'p-long', body: long, at:new Date().toISOString(), likes:3, comments:0, liked:false, saved:false}];
const inn=JSON.stringify({...seed, signedIn:true});
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
const browser = await puppeteer.launch({ executablePath:'/usr/bin/google-chrome', headless:true, args:['--no-sandbox','--disable-dev-shm-usage','--lang=ar','--hide-scrollbars','--force-device-scale-factor=1'] });
for (const [w,vh] of [[1280,900],[390,844]]) {
  const p = await browser.newPage();
  await p.setViewport({width:w,height:vh,deviceScaleFactor:1});
  await p.evaluateOnNewDocument((v)=>{localStorage.setItem('luxa.store.v1',v);localStorage.setItem('luxa-lang','ar');localStorage.setItem('luxa-theme','dark');}, inn);
  await p.goto('http://127.0.0.1:5180/',{waitUntil:'networkidle2'});
  await wait(1200);
  await p.evaluate(()=>{const a=[...document.querySelectorAll('article')].find(x=>/طريقة جديدة في المراجعة/.test(x.innerText)); a.setAttribute('data-probe','1'); a.scrollIntoView({block:'center'});});
  await wait(300);
  const read = async () => p.evaluate(()=>{const a=document.querySelector('article[data-probe]'); const b=[...a.querySelectorAll('button')].find(x=>/عرض/.test(x.textContent)); const para=a.querySelector('p'); return {btn:b?b.textContent.trim():null, h:Math.round(para.getBoundingClientRect().height), clipped: para.scrollHeight - para.clientHeight > 2, overflowX:document.documentElement.scrollWidth-innerWidth};});
  const closed = await read();
  const art = await p.$('article[data-probe]');
  await art.screenshot({ path:`${OUT}/closed-${w}.png` });
  await p.evaluate(()=>{const a=document.querySelector('article[data-probe]'); const b=[...a.querySelectorAll('button')].find(x=>/عرض المزيد/.test(x.textContent)); b.click();});
  await wait(500);
  const opened = await read();
  await art.screenshot({ path:`${OUT}/open-${w}.png` });
  console.log(w+' closed='+JSON.stringify(closed)+' open='+JSON.stringify(opened));
  await p.close();
}
await browser.close();
