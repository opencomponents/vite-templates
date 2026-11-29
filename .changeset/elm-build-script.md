---
'create-oc': patch
---

Give the Elm template a `build` script (`oc package .`) so `npm run build` produces the production package like every other template. Elm typechecking runs as part of `elm make` during packaging.
