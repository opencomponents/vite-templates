import { defineConfig } from 'vite';
import { oc } from 'oc-server/vite';
import { plugin as reactPlugin } from 'oc-template-react-compiler/dist/lib/hmr';

// https://vitejs.dev/config/
export default defineConfig({
  // Add your own plugins here for things like eslint or typecheckers
  plugins: [oc(), reactPlugin()],
  // @ts-ignore Missing test property
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['src/setupTests.js'],
  }
});
