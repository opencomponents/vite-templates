import { defineConfig } from 'vite';
import { oc } from 'oc-server/vite';
import { plugin as preactPlugin } from 'oc-template-preact-compiler/dist/lib/hmr';

// https://vitejs.dev/config/
export default defineConfig({
  // Add your own plugins here for things like eslint or typecheckers
  plugins: [oc(), preactPlugin()],
  // @ts-ignore Missing test property
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['src/setupTests.js'],
  }
});
