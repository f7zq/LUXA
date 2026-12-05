import { readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url));
const tests = readdirSync(here).filter((name) => /^t\d{3}_.+\.mjs$/.test(name)).sort();
let failed = 0;

for (const name of tests) {
  process.stdout.write(`\n=== ${name} ===\n`);
  const result = spawnSync(process.execPath, [resolve(here, name)], { stdio: 'inherit', cwd: resolve(here, '..') });
  if (result.error || result.status !== 0) {
    failed += 1;
    process.stderr.write(`FAILED: ${name}${result.error ? ` — ${result.error.message}` : ''}\n`);
  }
}

process.stdout.write(`\n${tests.length - failed}/${tests.length} test files passed.\n`);
if (failed) process.exitCode = 1;
