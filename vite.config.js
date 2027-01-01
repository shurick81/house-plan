import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  // Relative paths, so the site also works in a subfolder (GitHub Pages: /house-plan/).
  base: './',
  build: {
    // three.js alone is ~550 kB minified; that's expected.
    chunkSizeWarningLimit: 1000,
    // Two pages: the 3D model and the floor plans.
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        plan: resolve(import.meta.dirname, 'plan.html'),
      },
    },
  },
});
