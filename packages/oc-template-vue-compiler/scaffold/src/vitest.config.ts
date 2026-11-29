import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';

// Vitest-only config. vite.config.ts only registers the vue plugin for
// `vite dev`, so .vue support for unit tests lives here.
export default defineConfig({
  plugins: [vue()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['src/setupTests.js'],
  },
});
