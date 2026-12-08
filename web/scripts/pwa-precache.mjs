/* Fills the offline worker with the real build output.
   The screens are separate files with a hash in the name, so the list is only known after the build:
   this runs last and writes the file names and a version taken from them into dist/sw.js. */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const DIST = new URL('../dist/', import.meta.url);
/* Only what the first screen needs is downloaded up front: the entry chunk, the stylesheet, the fonts and the two
   dictionaries a reader is most likely to open with, Arabic and English. Every other screen and every other
   language is a hashed file the worker keeps the moment it is first asked for, which is what the fetch handler
   already does for /assets/. Carrying all twenty-one dictionaries in the shell costs every first visit about
   two and a half megabytes, which is too much on a phone.
   The dictionary names are not fixed: an English one is strings.en-<hash>.js and the rest are <code>-<hash>.js. */
const LOCALES = [
  'en',
  ...readdirSync(new URL('../src/locales/', import.meta.url))
    .filter((name) => name.endsWith('.ts') && name !== 'index.ts')
    .map((name) => name.replace(/\.ts$/, '')),
];
const SHELL_LANGS = ['ar', 'en'];
const KEEP = [
  /^index-.*\.js$/,
  /\.css$/,
  /\.woff2?$/,
  ...SHELL_LANGS.flatMap((code) => [new RegExp(`^strings\\.${code}-.*\\.js$`), new RegExp(`^${code}-.*\\.js$`)]),
];
const assets = readdirSync(new URL('assets/', DIST))
  .filter((name) => /\.(js|css|woff2?|png|svg|jpg|webp)$/.test(name))
  .filter((name) => KEEP.some((re) => re.test(name)))
  .sort()
  .map((name) => '/assets/' + name);

/* The fonts are hashed into dist/fonts rather than dist/assets, so the list above never saw them: the worker
   fetched them on first use and lost them again whenever the cache was rebuilt. They are part of the shell. */
const fonts = readdirSync(new URL('fonts/', DIST))
  .filter((name) => /\.woff2?$/.test(name))
  .sort()
  .map((name) => '/fonts/' + name);
const precache = [...assets, ...fonts];

/* A dictionary that is not in the shell is fetched the moment it is first asked for, so it does not have to be in
   the list. What it does have to be is there at all: every dictionary the build refers to must exist in dist,
   otherwise a reader in that language meets a missing file instead of a screen. */
const referenced = new Set();
for (const name of readdirSync(new URL('assets/', DIST))) {
  if (!name.endsWith('.js')) continue;
  const body = readFileSync(new URL('assets/' + name, DIST), 'utf8');
  for (const hit of body.matchAll(/strings\.[a-z]{2,3}(?:-[A-Za-z]{2,4})?-[A-Za-z0-9_-]{6,}\.js/g)) referenced.add(hit[0]);
  for (const hit of body.matchAll(new RegExp(`(?:^|[/"'])(${LOCALES.join('|')})-[A-Za-z0-9_-]{6,}\\.js`, 'g'))) referenced.add(hit[1] + hit[0].slice(hit[0].indexOf(hit[1]) + hit[1].length));
}
const gone = [...referenced].filter((name) => !readdirSync(new URL('assets/', DIST)).includes(name));
if (gone.length) throw new Error('sw.js: dictionaries the build refers to are missing from dist: ' + gone.join(', '));

const workerPath = new URL('sw.js', DIST);
let source = readFileSync(workerPath, 'utf8');

const version = createHash('sha256').update(precache.join('\n')).digest('hex').slice(0, 12);
source = source.replace(/const VERSION = '[^']*';/, `const VERSION = 'luxa-shell-${version}';`);
source = source.replace(/const PRECACHE = \[[^\]]*\];/s, `const PRECACHE = ${JSON.stringify(precache)};`);

if (!source.includes(`luxa-shell-${version}`) || !source.includes(precache[0] ?? '\u0000')) {
  throw new Error('sw.js: the version or the file list was not written');
}

writeFileSync(workerPath, source);
console.log(`sw.js: ${precache.length} files cached under luxa-shell-${version}`);
