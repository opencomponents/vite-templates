---
'create-oc': minor
'oc-server': patch
'oc-template-react-compiler': patch
'oc-template-vue-compiler': patch
'oc-template-svelte-compiler': patch
'oc-template-solid-compiler': patch
'oc-template-preact-compiler': patch
'oc-template-es6-compiler': patch
'oc-template-elm-compiler': patch
'oc-template-esm-compiler': patch
---

Every template demo now teaches the async component lifecycle instead of only
the happy path:

- The fun-fact action shows a disabled, visibly pending button while it runs.
- A second "Broken fact" button calls a deliberately failing action that throws
  `ServerError(422, ...)`, and each view catches it into a `role="alert"`
  region while the successful result is announced through a `role="status"`
  live region.
- The server handler documents the empty-return branch: returning `undefined`
  is `oc-server`'s equivalent of `context.setEmptyResponse()`, so the registry
  renders the component's empty response instead of the view.
- Buttons have a visible `:focus-visible` ring (`:focus` in Elm, whose CSS DSL
  predates `:focus-visible`).

The `oc-server` dev middleware now catches rejected actions and returns them in
the OC response envelope, so the broken-action demo works in `vite dev` too
instead of crashing the dev server.
