---
'create-oc': minor
---

Migrate the react, vue, svelte, solid, preact and es6 templates to the Vite dev flow. `npm run dev` now runs `vite dev` with the `oc()` plugin from `oc-server/vite`, which serves the component preview with a mocked registry, the data provider and the parameters panel. Component styles are imported as CSS modules (`styles.module.css`) so the dev server resolves them, and the templates bump `oc-server` to `^4.1.0` plus their template compilers to the majors that ship the `hmr` module.
