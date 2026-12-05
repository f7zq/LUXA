/**
 * LUXA structural guard.
 * Prevents the common regression where a new shell/router/page tree is added beside the existing one.
 * This is a static guard, not a replacement for browser or integration tests.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const src = fileURLToPath(new URL('../src/', import.meta.url));
const rel = (path) => relative(src, path).split(sep).join('/');
const read = (name) => readFileSync(join(src, name), 'utf8');
const errors = [];

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const sourceFiles = walk(src).filter((path) => /\.[jt]sx?$/.test(path));
const cssImportFiles = sourceFiles.filter((path) => /import\s+['"][^'"]+\.css['"]/.test(readFileSync(path, 'utf8')));
const rootFiles = sourceFiles.filter((path) => /createRoot\s*\(/.test(readFileSync(path, 'utf8')));
const routerFiles = sourceFiles.filter((path) => /<BrowserRouter\b/.test(readFileSync(path, 'utf8')));
const layoutFiles = sourceFiles.filter((path) => readFileSync(path, 'utf8').includes('app-shell'));

if (rootFiles.length !== 1 || rel(rootFiles[0]) !== 'main.tsx') {
  errors.push(`Expected exactly one React root in src/main.tsx; found ${rootFiles.map(rel).join(', ') || 'none'}.`);
}
if (routerFiles.length !== 1 || rel(routerFiles[0]) !== 'App.tsx') {
  errors.push(`Expected exactly one BrowserRouter in src/App.tsx; found ${routerFiles.map(rel).join(', ') || 'none'}.`);
}
if (layoutFiles.length !== 1 || rel(layoutFiles[0]) !== 'components/Layout.tsx') {
  errors.push(`Expected the shared app shell in components/Layout.tsx only; found ${layoutFiles.map(rel).join(', ') || 'none'}.`);
}
if (cssImportFiles.length !== 1 || rel(cssImportFiles[0]) !== 'main.tsx') {
  errors.push(`Global CSS must be imported only by main.tsx; found imports in ${cssImportFiles.map(rel).join(', ') || 'no files'}.`);
}

const app = read('App.tsx');
const routePaths = [...app.matchAll(/<Route\s+path=["']([^"']+)["']/g)].map((match) => match[1]);
const duplicatePaths = routePaths.filter((path, index) => routePaths.indexOf(path) !== index);
if (duplicatePaths.length) errors.push(`Duplicate route path(s): ${[...new Set(duplicatePaths)].join(', ')}.`);
if ((app.match(/<Routes\s*>/g) || []).length !== 1) errors.push('App.tsx must contain exactly one Routes tree.');
if ((app.match(/<Route\s+element={<Layout\s*\/>}/g) || []).length !== 1) errors.push('App.tsx must mount the shared Layout exactly once.');

const layout = read('components/Layout.tsx');
if ((layout.match(/<RobotDoor\s*\/>/g) || []).length !== 1) errors.push('The global RobotDoor must be mounted exactly once in Layout.tsx.');

const main = read('main.tsx');
const globalStyles = ['tokens.css', 'base.css', 'components.css', 'rebrand.css', 'motion.css', 'print.css'];
for (const stylesheet of globalStyles) {
  const count = (main.match(new RegExp(`import ['"]\\./${stylesheet.replace('.', '\\.') }['"]`, 'g')) || []).length;
  if (count !== 1) errors.push(`main.tsx must import ${stylesheet} exactly once; found ${count}.`);
}
const rebrand = readFileSync(join(src, 'rebrand.css'), 'utf8');
if (/:root\s*,\s*:root\[data-theme="dark"\]|:root\[data-theme="light"\]\s*\{/.test(rebrand)) {
  errors.push('Theme palettes belong in tokens.css; rebrand.css must not redefine theme token blocks.');
}
const robot = read('components/Robot3D.tsx');
if (!robot.includes("dataset.saver === 'saver'")) errors.push('Robot3D must respect the data-saver value written by SettingsProvider (data-saver=saver).');
if (robot.includes("dataset.saver === 'on'")) errors.push('Robot3D contains a mismatched data-saver token.');
const robotDoor = read('components/RobotDoor.tsx');
if (!robotDoor.includes("pathname === '/learn/placement'") || !robotDoor.includes("pathname === '/learn/level-test'") || !robotDoor.includes("pathname.startsWith('/learn/unit/')") || !robotDoor.includes("pathname === '/bot'")) errors.push('The floating robot must be hidden on assessment routes and its standalone chat route.');

if (errors.length) {
  process.stderr.write(`LUXA architecture check failed (${errors.length} issue(s)):\n`);
  for (const error of errors) process.stderr.write(` - ${error}\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(`LUXA architecture check passed: one app root, one router, one shared shell, one route tree, ${routePaths.length} unique routes, one global CSS entry point, and one theme-token source.\n`);
}
