import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('./mobile', import.meta.url));
const repo = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  root,
  envDir: repo,
  base: './',
  publicDir: false,
  plugins: [react()],
  build: {
    outDir: fileURLToPath(new URL('./dist-mobile', import.meta.url)),
    emptyOutDir: true,
    target: 'es2020',
    rollupOptions: {
      input: fileURLToPath(new URL('./mobile/index.html', import.meta.url)),
    },
  },
});
