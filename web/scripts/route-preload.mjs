/* Starts the download of the screen the address asks for while the entry chunk is still arriving.
   The screen files carry a hash in their name, so the list only exists after the build: this reads the routes
   from App.tsx, takes the real file name of each screen from the build manifest, and writes one small inline
   script into index.html that adds a modulepreload link for the current path. Without it the browser waits for
   the entry to parse before it even asks for the screen, which costs a full round trip on a slow connection. */
import { readFileSync, writeFileSync } from 'node:fs';

const DIST = new URL('../dist/', import.meta.url);
const APP = new URL('../src/App.tsx', import.meta.url);

const app = readFileSync(APP, 'utf8');
const routes = [...app.matchAll(/^\s*'([^']+)':\s*([A-Z]\w*),/gm)].map((m) => [m[1], m[2]]);
if (routes.length < 20) throw new Error(`route-preload: only ${routes.length} routes read from App.tsx`);

const manifest = JSON.parse(readFileSync(new URL('.vite/manifest.json', DIST), 'utf8'));
const bySource = new Map();
for (const item of Object.values(manifest)) {
  if (item && item.src && item.file) bySource.set(item.src, item.file);
}

const map = {};
let missing = 0;
for (const [path, screen] of routes) {
  const file = bySource.get(`src/screens/${screen}.tsx`);
  if (!file) {
    missing += 1;
    continue;
  }
  map[path] = '/assets/' + file.replace(/^assets\//, '');
}
if (Object.keys(map).length < routes.length / 2) {
  throw new Error(`route-preload: only ${Object.keys(map).length} of ${routes.length} screens found in the manifest`);
}

const inline =
  '<script id="luxa-route-preload">(function(){try{' +
  'var m=' + JSON.stringify(map) + ';' +
  'var p=location.pathname.replace(/\\/+$/,"")||"/";' +
  'var f=m[p],best=0;' +
  'if(!f){for(var k in m){if(p.indexOf(k+"/")===0&&k.length>best){f=m[k];best=k.length;}}}' +
  'if(f){var l=document.createElement("link");l.rel="modulepreload";l.href=f;document.head.appendChild(l);}' +
  '}catch(e){}})();</script>';

const indexPath = new URL('index.html', DIST);
let html = readFileSync(indexPath, 'utf8').replace(/<script id="luxa-route-preload">[\s\S]*?<\/script>/, '');
const anchor = html.indexOf('<script type="module"');
if (anchor < 0) throw new Error('route-preload: no module script in index.html');
html = html.slice(0, anchor) + inline + html.slice(anchor);
writeFileSync(indexPath, html);

console.log(`route-preload: ${Object.keys(map).length}/${routes.length} screens preloaded (${missing} without a chunk)`);
