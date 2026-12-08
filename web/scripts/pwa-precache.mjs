/* Fills the offline worker with the real build output.
   The screens are separate files with a hash in the name, so the list is only known after the build:
   this runs last and writes the file names and a version taken from them into dist/sw.js. */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const DIST = new URL('../dist/', import.meta.url);
/* Only what the first screen needs is downloaded up front: the entry chunk, the stylesheet, the fonts and every
   dictionary this build ships. Every other screen is a hashed file the worker keeps the moment it is first asked
   for, which is what the fetch handler already does for /assets/.
   The dictionaries are one hashed file per language, and the names are not fixed: an English one is
   strings.en-<hash>.js and the rest are <code>-<hash>.js, so the codes are read from the source instead of guessed.
   A dictionary left out of the shell is an app that opens offline in that language to a network error. */
const LOCALES = [
  'en',
  ...readdirSync(new URL('../src/locales/', import.meta.url))
    .filter((name) => name.endsWith('.ts') && name !== 'index.ts')
    .map((name) => name.replace(/\.ts$/, '')),
];
const DICT = LOCALES.flatMap((code) => [new RegExp(`^strings\\.${code}-.*\\.js$`), new RegExp(`^${code}-.*\\.js$`)]);
const KEEP = [/^index-.*\.js$/, /\.css$/, /\.woff2?$/, ...DICT];
const assets = readdirSync(new URL('assets/', DIST))
  .filter((name) => /\.(js|css|woff2?|png|svg|jpg|webp)$/.test(name))
  .filter((name) => KEEP.some((re) => re.test(name)))
  .sort()
  .map((name) => '/assets/' + name);

/* Every dictionary the build produced has to be in the list: a language that ships but is missing here would open
   to an error the moment the network is gone. */
const built = readdirSync(new URL('assets/', DIST)).filter((name) => DICT.some((re) => re.test(name)));
const missing = built.filter((name) => !assets.includes('/assets/' + name));
if (missing.length) throw new Error('sw.js: dictionaries left out of the shell: ' + missing.join(', '));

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
