import { defineConfig } from 'vite';
import { oc } from 'oc-server/vite';
import { plugin as elmPlugin } from 'oc-template-elm-compiler/dist/lib/hmr';

// https://vitejs.dev/config/
export default defineConfig({
  // Add your own plugins here for things like eslint or typecheckers
  plugins: [oc(), elmPlugin()],
});
