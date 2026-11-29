---
'oc-server': minor
---

Polish the dev-mode parameters panel in the `oc()` Vite plugin:

- Missing-required highlighting is now live: typing or clearing a field toggles the row highlight, its "missing" chip and the pill's warning dot immediately.
- A secondary "Copy link" footer button copies the current form state as a query-string URL (same parameter rules as Apply) and briefly confirms with "Copied".
- `Alt+P` toggles the panel anywhere outside the panel's own shadow root; `Esc` still closes it.
- The card shows a dim line listing plugins mocked through `oc.json`, explaining what `context.plugins` returns in dev (the names are also exposed in the `#__oc_params__` island as `mockedPlugins`).
