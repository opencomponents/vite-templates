---
'oc-server': minor
---

Add an expandable dev-mode parameters panel to the oc() Vite plugin. The preview route now accepts query-string parameters (including unknown ones, which pass through to the component), and a shadow-DOM panel lists every declared parameter with its type and required/optional state, highlights missing mandatory values, lets you edit values and apply or reset them from the URL. Set `panel: false` to opt out of the panel while keeping query-string parameter resolution.
