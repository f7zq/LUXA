// Extracts the English dictionary to a bundle the translation runner can import.
import { execFileSync } from 'node:child_process';
execFileSync('npx', ['esbuild', 'src/content/strings.en.ts', '--bundle', '--format=esm', '--outfile=/tmp/en.mjs', '--log-level=error'], { stdio: 'inherit' });
console.log('wrote /tmp/en.mjs');
