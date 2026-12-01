import { defineConfig } from 'vite';
import classicApp from './scripts/classic-app.js';

export default defineConfig({
  base: './',
  plugins: [classicApp()],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 2000,
  },
  server: {
    // `npm run dev` proxies the API to a locally running `npm start` (port 8080) when there is one.
    proxy: { '/api': 'http://localhost:8080' },
  },
  // `vite preview` serves the build as a static site, like any plain host (no BDOS server).
  preview: { proxy: {} },
  test: {
    include: ['tests/unit/**/*.test.js'],
  },
});
