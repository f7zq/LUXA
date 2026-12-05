import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../migrations/', import.meta.url));
const files = (await readdir(root)).filter((name) => name.endsWith('.sql')).sort();
const errors = [];
let migrations = 0;
let securityDefinerFunctions = 0;

// Count dollar-quoted blocks by exact tag. SQL bodies commonly use $$, $fn$, or a named tag.
const dollarTagPattern = /\$[A-Za-z_][A-Za-z0-9_]*\$|\$\$/g;
const functionPattern = /create\s+(?:or\s+replace\s+)?function\s+([\s\S]*?)\bas\s+(\$[A-Za-z_][A-Za-z0-9_]*\$|\$\$)/gi;

for (const name of files) {
  migrations += 1;
  const sql = await readFile(join(root, name), 'utf8');
  const tagCounts = new Map();
  for (const tag of sql.match(dollarTagPattern) ?? []) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
  for (const [tag, count] of tagCounts) {
    if (count % 2 !== 0) errors.push(`${name}: unbalanced dollar-quote tag ${tag} (${count})`);
  }

  for (const match of sql.matchAll(functionPattern)) {
    const header = match[1];
    if (!/\bsecurity\s+definer\b/i.test(header)) continue;
    securityDefinerFunctions += 1;
    if (!/\bset\s+search_path\s*(?:to\s+)?(?:=\s*)?''/i.test(header)) {
      errors.push(`${name}: SECURITY DEFINER function must use SET search_path=''`);
    }
  }
}

if (errors.length) {
  console.error(`SQL security check failed with ${errors.length} issue(s):`);
  for (const error of errors) console.error(` - ${error}`);
  process.exitCode = 1;
} else {
  console.log(`SQL security check passed: ${migrations} migrations, ${securityDefinerFunctions} SECURITY DEFINER functions with SET search_path='', and balanced dollar-quote tags.`);
}
