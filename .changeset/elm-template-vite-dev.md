---
'create-oc': patch
---

Add a `vite dev` flow to the Elm template: `npm run dev` now serves the component preview through the `oc()` plugin from `oc-server/vite` (mocked registry, data provider and parameters panel), and the template ships a `vite.config.ts` that registers `oc()` plus the Elm plugin from `oc-template-elm-compiler/dist/lib/hmr`. Dev dependencies move to `oc-server ^4.1.0` and `oc-template-elm-compiler ^4.0.0`.
