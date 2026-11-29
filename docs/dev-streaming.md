# Streaming support in the `oc()` dev plugin — research findings

Status: **not implemented**. These findings were verified against the installed
registry (`oc`) and client (`oc-client-browser`) on 2026-11-29, and exist so a
future effort starts from evidence rather than rediscovery.

## What streaming is here

`new Server({ stream: true })` (packages/oc-server/src/Server.ts) lets handlers
and actions return **Promises that resolve on the client** instead of blocking
the server render. `getData()` marks the result object with the request
context's `streamSymbol` when the server is in streaming mode.

## The wire protocol (real registry, verified)

- The symbol is a plain **local `Symbol('stream')`** — not `Symbol.for` —
  injected into the request context as `streamSymbol`
  (`e2e/node_modules/oc/dist/registry/routes/helpers/get-component.js`).
- There is **no custom token format**: responses use
  [`@rdevis/turbo-stream`](https://npmjs.com/package/@rdevis/turbo-stream)
  (`encode` server-side, `Content-Type: x-text/stream`, streamed via
  `Readable.from`). Promises are encoded as `["P", <id>]` rows and settle as
  later stream chunks; rejections use `E<id>:<json>`.
- The client decodes with `decode(response.body).then((d) => d.value)`
  whenever `Content-Type` is `x-text/stream`; the value contains **real
  Promise objects**, which is how props render pending and fill in later
  (`oc-client-browser/src/oc-client.js`, `handleFetchResponse`).
- The HTTP response body **stays open until promises settle** — the browser's
  `fetch` resolves early, but the request is not "complete" before client-side
  resolution. Both the unrendered initial-render JSON (used by `<oc-component>`
  and the registry preview page) and action responses go through this branch.
  SSR'd `text/html` renders are **not** streamed
  (`packages/oc-vite-compiler/src/lib/htmlTemplate.ts` JSON-stringifies props,
  losing promise props).

## Why `vite dev` does not support it yet

1. **The dev client is too old.** `oc-server` resolves `oc-client-browser@1.9.5`
   — the pre-fetch, jQuery `$.ajax` client with no turbo-stream support. The
   registry itself serves a 2.1.x client. Emitting `x-text/stream` to 1.9.5
   breaks every data/action fetch; faithful support requires upgrading to
   `oc-client-browser@^2.1.12` (existing dependency, new major) and adding
   `@rdevis/turbo-stream` (new direct dependency) for the server-side encode.
2. **`__INITIAL_DATA__` cannot hold a pending promise.** The dev preview
   inlines `JSON.stringify(data)` into the HMR mount blocks, and every
   compiler's `appBlock` reads it synchronously. A buffered HTML string can't
   express a pending promise — turbo-stream only emits the promise row when
   it settles, so inlining would delay the whole page instead of filling in.
   Progressive initial data needs a fetched stream plus an async bootstrap
   (a token endpoint + browser decoder asset, or changes to every compiler's
   `appBlock`).
3. Dev **actions do work today** via `POST /` with the OC envelope
   (`serverClient` → `window.oc.getAction` posts to the component's baseUrl) —
   an earlier probe suggested an unrouted `/~actions/...` path, but that was
   a misdiagnosis; only the envelope route is real.

## Minimal implementation sketch (from the research)

1. Bump `oc-client-browser` to `^2.1.12`; add `@rdevis/turbo-stream` as a
   direct dependency of `oc-server`.
2. New `packages/oc-server/src/vite/streaming.ts`: export a local
   `streamSymbol`; `isStream(value)`; a `stream(res, value, status)` helper
   that deletes the marker and pipes `encode(value)` as `x-text/stream`;
   a browser-safe decoder asset (esbuild-bundled `decode`) served at a dev
   route; and a short-lived token store + `/__oc/stream-data?token=…` route so
   initial data can be **fetched and decoded progressively** instead of
   inlined.
3. `packages/oc-server/src/vite/oc.ts`: expose `streamSymbol` in the dev
   context.
4. `plugin.ts`: stream the existing response envelope when the provider's
   result is marked (POST `/`); on `GET /`, when marked, inject the decoder +
   an awaited token fetch instead of the JSON literal; otherwise keep today's
   responses byte-for-byte.
5. Tests in the existing fake-server harness: a fixture marking
   `{ fast, slow: Promise }` with the symbol — POST returns
   `x-text/stream` that decodes to a real Promise; GET HTML contains the
   token bootstrap, not resolved `slow`; non-streaming fixtures unchanged.
6. Demo in one template (`react` is the natural pick): `stream: true`, a
   deliberately delayed promise with a pending → filled UI, keeping the e2e
   text/color contract intact and regenerating its four snapshot goldens.

The verification bar for whoever picks this up: dev↔registry parity proven
live in both environments (pending → client-side resolution in `vite dev`
**and** on a real registry), zero console errors, non-streaming components
byte-identical, full e2e green.
