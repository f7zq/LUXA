// Story viewer probe: the segmented bars, the hold-to-pause and the two tap sides. Not part of the app build.
// usage: node scripts/story-check.mjs [baseUrl]
import puppeteer from 'puppeteer-core';
import { mkdirSync, readFileSync } from 'node:fs';

const base = process.argv[2] ?? 'http://127.0.0.1:5180';
const out = process.env.STORY_OUT || '/tmp/story-shots';
mkdirSync(out, { recursive: true });
const store = readFileSync('/tmp/seeds/male.json', 'utf8');

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--lang=ar', '--hide-scrollbars'],
});
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
await page.evaluateOnNewDocument((v) => {
  localStorage.setItem('luxa.store.v1', v);
  localStorage.setItem('luxa-lang', 'ar');
}, store);

const out2 = [];
const check = (n, ok, extra = '') => out2.push(`${ok ? 'PASS' : 'FAIL'} ${n}${extra ? ' — ' + extra : ''}`);

const state = () =>
  page.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]');
    if (!dialog) return null;
    const fills = [...dialog.querySelectorAll('span[style*="width"]')].map((s) => s.style.width);
    const name = dialog.querySelector('b')?.textContent?.trim() ?? '';
    /* the pause mark is the round overlay that carries the pause glyph; the author's disc shares the class */
    const paused = [...dialog.querySelectorAll('*')].some(
      (e) => (e.className || '').toString().includes('bg-black/45') && e.querySelector('svg'),
    );
    return { fills, name, paused };
  });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (n) => {
  await page.screenshot({ path: `${out}/${n}.png` });
  return n;
};

await page.goto(base + '/', { waitUntil: 'networkidle2' });
await wait(800);

// open the first story
const stories = await page.evaluate(() => {
  const row = document.querySelector('.overflow-x-auto');
  const buttons = row ? [...row.querySelectorAll('button')] : [];
  buttons[0]?.click();
  return buttons.length - 1; // the row also carries the reader's own story tile
});
await wait(500);
let s = await state();
check('viewer opens', s !== null, JSON.stringify(s?.fills));
check('one segment per story in the set', s?.fills.length === stories, `${s?.fills.length} of ${stories}`);
check('first story at the start', s?.fills[0] === '0%' || parseFloat(s?.fills[0] ?? '99') < 12, JSON.stringify(s?.fills));
check('later segments empty', s?.fills.slice(1).every((f) => f === '0%'), JSON.stringify(s?.fills));
await shot('story-start-390');
const firstName = s?.name ?? '';

// the current segment fills as the story plays
await wait(2000);
s = await state();
const mid = parseFloat(s?.fills[0] ?? '0');
check('current segment fills while playing', mid > 25 && mid < 75, JSON.stringify(s?.fills));
await shot('story-mid-390');

// a held finger stops the clock
await page.mouse.move(290, 420);
await page.mouse.down();
await wait(250);
const heldStart = await state();
await wait(1200);
const heldEnd = await state();
await shot('story-paused-390');
check('holding pauses the clock', heldStart?.fills[0] === heldEnd?.fills[0], `${heldStart?.fills[0]} -> ${heldEnd?.fills[0]}`);
check('paused state is marked on screen', heldEnd?.paused === true, String(heldEnd?.paused));
await page.mouse.up();
await wait(400);
s = await state();
check('a hold does not change the story', s?.name === firstName, `${firstName} -> ${s?.name}`);
check('releasing resumes', s?.paused === false, String(s?.paused));
const resumed = parseFloat(s?.fills[0] ?? '0');
await wait(600);
s = await state();
check('segment moves again after release', parseFloat(s?.fills[0] ?? '0') > resumed, `${resumed} -> ${s?.fills[0]}`);

// a tap on the right half moves forward
await page.mouse.move(290, 420);
await page.mouse.down();
await wait(60);
await page.mouse.up();
await wait(400);
s = await state();
check('right tap moves to the next story', s?.name !== firstName, `${firstName} -> ${s?.name}`);
check('the finished segment stays full', s?.fills[0] === '100%', JSON.stringify(s?.fills));
check('the next segment is filling', parseFloat(s?.fills[1] ?? '0') > 0 && s?.fills[2] === '0%', JSON.stringify(s?.fills));
await shot('story-next-390');

// a tap on the left half goes back
const secondName = s?.name ?? '';
await page.mouse.move(100, 420);
await page.mouse.down();
await wait(60);
await page.mouse.up();
await wait(400);
s = await state();
check('left tap goes back', s?.name === firstName, `${secondName} -> ${s?.name}`);
check('the segment restarts from the beginning', parseFloat(s?.fills[0] ?? '99') < 20, JSON.stringify(s?.fills));

// the whole set ends by closing
check('no page errors', errors.length === 0, errors.join(' | '));
console.log(out2.join('\n'));
await browser.close();
