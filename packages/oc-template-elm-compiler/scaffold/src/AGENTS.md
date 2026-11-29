# Working on this component

An OpenComponents micro-frontend: a view plus a data layer, packaged and served
by an OC registry rather than deployed on its own.

## Commands

- `npm run dev` — Vite dev server on 5173 with a mocked registry. Server edits
  hot-reload; parameters are editable in the corner panel or the URL query.
- `npm run build` — template checks (such as a typecheck) plus `oc package .`.
- `npm test` — the suite, when the template ships one.

## Layout

- `oc.files.data` is the data layer (usually `src/server.ts`): parameters, a
  handler returning the view's initial props, and client-callable actions.
- `oc.files.template.src` is the view entry; don't assume its filename.
  Imported CSS files are CSS modules.
- `oc.json` is optional: local registry imports and plugin mocks.

## Behaviors worth knowing

- Actions can reject; catch errors in the view and display them.
- Returning nothing from the handler renders the empty response.
