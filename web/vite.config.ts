import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  /* The manifest names every screen's real file after the build, which is what the route preload needs: the
     screen file carries a hash, so nothing can point at it before it exists. */
  build: { manifest: true },
  server: { host: '127.0.0.1', port: 5180, strictPort: true },
});
