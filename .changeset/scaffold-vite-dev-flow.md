---
'oc-template-react-compiler': patch
'oc-template-vue-compiler': patch
'oc-template-solid-compiler': patch
'oc-template-preact-compiler': patch
'oc-template-es6-compiler': patch
---

Migrate the bundled `scaffold/src` component to the `vite dev` flow: the dev script runs `vite dev` and the Vite config registers the `oc()` plugin from `oc-server/vite`. React, solid and preact also register the compiler's framework plugin; vue and svelte only add theirs for the dev server so the plugin is not registered twice while packaging. Styles are imported as CSS modules, and dependency ranges now point at `oc-server ^4.1.0` and the current compiler major.
