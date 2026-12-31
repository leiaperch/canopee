import { defineConfig } from 'vite';
export default defineConfig({ base: './', build: { target: 'es2020', assetsInlineLimit: 2048, chunkSizeWarningLimit: 3000 }, server: { host: '127.0.0.1' } });
