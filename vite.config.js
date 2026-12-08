import { defineConfig } from 'vite';

export default defineConfig({
  base: '/GUESS/',
  root: 'src',
  build: {
    outDir: '../dist',
    emptyOutDir: true
  }
});
