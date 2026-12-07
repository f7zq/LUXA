/* Fills the offline worker with the real build output.
   The screens are separate files with a hash in the name, so the list is only known after the build:
   this runs last and writes the file names and a version taken from them into dist/sw.js. */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const DIST = new URL('../dist/', import.meta.url);
/* Only what the first screen needs is downloaded up front: the entry chunk, the stylesheet, the fonts and the two
   dictionaries this build ships. Every other screen and language is a hashed file the worker keeps the moment it is
   first asked for, which is what the fetch handler already does for /assets/. */
const KEEP = [/^index-.*\.js$/, /\.css$/, /\.woff2?$/, /^ar-.*\.js$/, /^en-.*\.js$/];
const assets = readdirSync(new URL('assets/', DIST))
  .filter((name) => /\.(js|css|woff2?|png|svg|jpg|webp)$/.test(name))
  .filter((name) => KEEP.some((re) => re.test(name)))
  .sort()
  .map((name) => '/assets/' + name);

const workerPath = new URL('sw.js', DIST);
let source = readFileSync(workerPath, 'utf8');

const version = createHash('sha256').update(assets.join('\n')).digest('hex').slice(0, 12);
source = source.replace(/const VERSION = '[^']*';/, `const VERSION = 'luxa-shell-${version}';`);
source = source.replace(/const PRECACHE = \[[^\]]*\];/s, `const PRECACHE = ${JSON.stringify(assets)};`);

if (!source.includes(`luxa-shell-${version}`) || !source.includes(assets[0] ?? '\u0000')) {
  throw new Error('sw.js: the version or the file list was not written');
}

writeFileSync(workerPath, source);
console.log(`sw.js: ${assets.length} files cached under luxa-shell-${version}`);
