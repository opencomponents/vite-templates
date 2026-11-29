---
'oc-template-svelte-compiler': patch
---

Fix the `appBlock` dev-preview script exported by `dist/lib/hmr`: it now mounts the imported `App` component with the `data` props instead of referencing the undefined `View` and `rest` variables.
