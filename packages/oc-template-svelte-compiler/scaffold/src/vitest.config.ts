import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';

// Vitest-only config. vite.config.ts only registers the svelte plugin for
// `vite dev`, so .svelte support for unit tests lives here. Tests
// render on the server (no DOM needed), which also makes the plugin emit
// server output for components.
export default defineConfig({
  plugins: [svelte()],
  test: {
    environment: 'node',
  },
});
