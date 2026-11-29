---
'oc-template-elm-compiler': minor
---

Add a `dist/lib/hmr` module for the Elm template so components can run the `vite dev` flow. It exports the dev-preview `appBlock` (mounting the `{ js, program }` config from `src/index.js` with the server data as Elm flags, then wiring `js(app)` for ports) and the `vite-plugin-elm` plugin as `plugin`, which `oc-server`'s `oc()` Vite plugin requires at runtime. The bundled `scaffold/src` component is migrated alongside.
