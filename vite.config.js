import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // GitHub Pages serves this repo at https://turner.github.io/lift-and-ride/,
  // so built asset URLs need that prefix. The manifest and service worker use it too.
  base: '/lift-and-ride/',
  plugins: [
    // Caches the whole build, so the app opens with no network. A launch that
    // finds a new deploy caches it in the background; the next launch shows it.
    // The browser puts off that check for a few seconds, so a very short launch
    // can miss it. Calling registration.update() from the page doesn't help.
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      includeManifestIcons: false, // globPatterns already covers them
      workbox: {
        globPatterns: ['**/*.{html,js,css,woff2,svg,png}'],
        // Take over at once, rather than wait for every open copy to close.
        skipWaiting: true,
        clientsClaim: true,
      },
      manifest: {
        name: 'Lift & Ride',
        short_name: 'Lift & Ride',
        description: 'A ride and lift log built on nine-day cycles.',
        display: 'standalone',
        background_color: '#efeeea',
        theme_color: '#efeeea',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
