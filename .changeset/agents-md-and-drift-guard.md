---
'create-oc': minor
'oc-template-react-compiler': patch
'oc-template-vue-compiler': patch
'oc-template-svelte-compiler': patch
'oc-template-solid-compiler': patch
'oc-template-preact-compiler': patch
'oc-template-es6-compiler': patch
'oc-template-elm-compiler': patch
'oc-template-esm-compiler': patch
---

Scaffolded components now ship a brief, snippet-free `AGENTS.md` instead of the
Cursor rules file. The ESM templates' devDependencies track the current
workspace majors for `oc-server` and `oc-template-esm-compiler`, and CI enforces
template-to-workspace version sync.
