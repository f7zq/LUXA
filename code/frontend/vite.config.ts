import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

// Stamps dist/version.json from the hashed asset names (changes whenever any shipped file changes).
function versionStamp() {
  return {
    name: 'luxa-version',
    closeBundle() {
      const files = readdirSync('dist/a').sort().join('|');
      const boot = readFileSync('dist/boot.js', 'utf8');
      const h = createHash('sha256').update(files + boot).digest('hex').slice(0, 10);
      const version = new Date().toISOString().slice(0, 10).replace(/-/g, '.') + '-' + h;
      writeFileSync('dist/version.json', JSON.stringify({ version }) + '\n');
    },
  };
}

export default defineConfig({
  plugins: [react(), versionStamp()],
  build: { outDir: 'dist', assetsDir: 'a', assetsInlineLimit: 0, cssCodeSplit: false, sourcemap: false, target: 'es2020' },
});
