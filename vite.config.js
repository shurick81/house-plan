import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  build: {
    // three.js alone is ~550 kB minified; that's expected.
    chunkSizeWarningLimit: 1000,
    // Three pages: the 3D model, the floor plans and the room demo.
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        plan: resolve(import.meta.dirname, 'plan.html'),
        room: resolve(import.meta.dirname, 'room.html'),
      },
    },
  },
});
