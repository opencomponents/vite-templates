---
'oc-server': minor
---

`vite dev` now watches the component's server code and reloads the preview when it changes, instead of requiring a dev-server restart. The plugin tracks every file in the server bundle (entry point plus local imports) through Vite's existing watcher, rebuilds and re-evaluates the provider on change, and sends the browser a full reload. If a rebuild fails (for example a syntax error), the error is logged against the offending file and the previous working provider keeps serving requests until the file is fixed.
