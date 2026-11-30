import { defineConfig } from 'vite';

// GitHub Pages serves this repo at https://turner.github.io/lift-and-ride/,
// so built asset URLs need that prefix.
export default defineConfig({ base: '/lift-and-ride/' });
