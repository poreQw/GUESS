import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  base: '/GUESS/',
  root: 'src',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'src/index.html'),
        solar: resolve(__dirname, 'src/solar.html')
      }
    }
  }
});
