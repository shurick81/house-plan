import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

// A short hash of each file in public/views, for src/compare.js.
const views = resolve(import.meta.dirname, 'public/views');
const viewHashes = Object.fromEntries(readdirSync(views).filter((file) => /\.(jpg|mp4)$/.test(file)).map((file) =>
  [file, createHash('sha256').update(readFileSync(resolve(views, file))).digest('hex').slice(0, 8)]));

export default defineConfig({
  // Relative paths, so the site also works in a subfolder (GitHub Pages: /house-plan/).
  base: './',
  define: { __VIEW_HASHES__: JSON.stringify(viewHashes) },
  build: {
    // three.js alone is ~550 kB minified; that's expected.
    chunkSizeWarningLimit: 1000,
    // Three pages: the 3D model, the floor plans and the furniture.
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        plan: resolve(import.meta.dirname, 'plan.html'),
        furniture: resolve(import.meta.dirname, 'furniture.html'),
      },
    },
  },
});
