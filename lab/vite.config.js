// Built and previewed, so it can run beside the app's dev server.
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  publicDir: false,
  build: { outDir: 'dist-lab', rollupOptions: { input: ['lab/icons.html', 'lab/labels.html', 'lab/log.html'] } },
});
