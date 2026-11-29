import { defineConfig } from 'vite';
import { oc } from 'oc-server/vite';
import { plugin as sveltePlugin } from 'oc-template-svelte-compiler/dist/lib/hmr';

// https://vitejs.dev/config/
export default defineConfig(({ command }) => ({
  // Add your own plugins here for things like eslint or typecheckers
  // `oc()` only runs for the dev server, so `oc package` ignores it.
  // The svelte plugin is needed by `vite dev`, but `oc package` already
  // registers its own copy through the compiler; a second copy would compile
  // the same component twice and break packaging, so only add it when serving.
  // Other build-affecting plugins can still interfere with `oc package`.
  plugins: [oc(), ...(command === 'serve' ? [sveltePlugin()] : [])],
}));
