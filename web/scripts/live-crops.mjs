import puppeteer from 'puppeteer-core';
import { readFileSync, mkdirSync } from 'node:fs';
const URL = process.env.LIVE_URL;
const store = readFileSync('/tmp/seeds/male.json', 'utf8');
mkdirSync('/tmp/crops', { recursive: true });
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--lang=ar', '--font-render-hinting=none'] });
const page = await browser.newPage();
await page.evaluateOnNewDocument((v) => { localStorage.setItem('luxa.store.v1', v); localStorage.setItem('luxa-lang', 'ar'); }, store);
for (const [w, h, route, name] of [[320, 844, '/', 'home-320-full'], [320, 844, '/settings', 'settings-320'], [768, 900, '/', 'home-768']]) {
  await page.setViewport({ width: w, height: h });
  await page.goto(URL + route, { waitUntil: 'networkidle2', timeout: 45000 });
  await new Promise((s) => setTimeout(s, 800));
  await page.screenshot({ path: `/tmp/crops/${name}.png`, fullPage: name.endsWith('full') });
  console.log(name + ' shot');
}
await browser.close();
