/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

// GitHub Pages liefert die App unter https://catcat701.github.io/gipfelform/ aus.
const BASE = '/gipfelform/';

// `vite build --mode native`: Web-Teil der iOS-App (Capacitor). Läuft dort unter
// capacitor://localhost/ – ohne Service Worker, die App liegt ja schon auf dem Gerät.
export default defineConfig(({ mode }) => {
  const native = mode === 'native';
  return {
    base: native ? '/' : BASE,
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __NATIVE__: JSON.stringify(native),
    },
    resolve: {
      alias: [
        ...(native ? [{ find: 'virtual:pwa-register/react', replacement: fileURLToPath(new URL('./src/native/pwaStub.ts', import.meta.url)) }] : []),
        // Die Foto-Erkennung rechnet nur auf der CPU (WebAssembly). Statt der
        // WebGPU-Variante (27 MB) nehmen wir die schlanke WASM-Variante (14 MB),
        // die die App selbst unter models/ort/ ausliefert.
        {
          find: /^onnxruntime-web\/webgpu$/,
          replacement: fileURLToPath(new URL('./node_modules/onnxruntime-web/dist/ort.wasm.min.mjs', import.meta.url)),
        },
      ],
    },
    plugins: [
      react(),
      !native && VitePWA({
        // "prompt": Ein Update wird nie mitten im Training eingespielt –
        // die App zeigt einen Hinweis, und du lädst neu, wenn es passt.
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: ['icons/apple-touch-icon.png', 'icons/favicon.svg'],
        manifest: {
          id: BASE,
          name: 'Gipfelform',
          short_name: 'Gipfelform',
          description: 'Training, Ernährung und Ski – offline, nur auf deinem iPhone.',
          lang: 'de',
          dir: 'ltr',
          start_url: BASE,
          scope: BASE,
          display: 'standalone',
          orientation: 'portrait',
          background_color: '#f2f2f7',
          theme_color: '#f2f2f7',
          categories: ['health', 'fitness', 'sports'],
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,mjs,css,html,svg,png,woff2,json,webmanifest,wasm,bin}'],
          // Große Zusatzdateien (Texterkennung, Foto-Modell, Karten) erst bei der
          // ersten Nutzung laden und dann dauerhaft offline speichern.
          globIgnores: ['ocr/**', 'models/**', 'tiles/**'],
          runtimeCaching: [
            {
              urlPattern: ({ url }) => /\/(ocr|models|tiles)\//.test(url.pathname),
              handler: 'CacheFirst',
              options: { cacheName: 'gipfelform-extras', expiration: { maxEntries: 400 } },
            },
            {
              urlPattern: ({ url }) => url.hostname === 'huggingface.co' || url.hostname.endsWith('.hf.co') || url.hostname.endsWith('huggingface.co'),
              handler: 'CacheFirst',
              options: { cacheName: 'gipfelform-model-cdn', expiration: { maxEntries: 50 } },
            },
          ],
          navigateFallback: `${BASE}index.html`,
          cleanupOutdatedCaches: true,
          // Ionic lädt Komponenten als einzelne Chunks nach – alle vorab cachen,
          // damit die App auch beim allerersten Offline-Start vollständig ist.
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        },
        devOptions: { enabled: false },
      }),
    ],
    build: {
      outDir: native ? 'dist-native' : 'dist',
      target: 'es2022',
      sourcemap: true,
      // Ionic (iOS-Komponenten) ist als Bibliothek ~1,2 MB groß (~250 KB gzip).
      // Sie wird einmal offline zwischengespeichert; App-Code bleibt klein.
      chunkSizeWarningLimit: 1300,
      rolldownOptions: {
        output: {
          // Bibliotheken in eigene Dateien: kleinere Teile, und nach einem
          // App-Update muss das iPhone nur den geänderten App-Code neu laden.
          codeSplitting: {
            groups: [
              { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
              { name: 'ionic', test: /node_modules[\\/](@ionic|@stencil|ionicons)[\\/]/ },
              { name: 'data', test: /node_modules[\\/](dexie|dexie-react-hooks)[\\/]/ },
            ],
          },
        },
      },
    },
    test: {
      include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
      environment: 'node',
      setupFiles: ['./src/test-setup.ts'],
    },
  };
});
