import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import esbuild from 'esbuild';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { oc } from '../src/vite/plugin';

const nodeRequire = createRequire(import.meta.url);
const originalTsExtension = nodeRequire.extensions['.ts'];
let installedTsExtension:
  | ((module: NodeModule, filename: string) => void)
  | undefined;

type Next = (error?: unknown) => void;
type Middleware = (
  req: Record<string, unknown>,
  res: Record<string, unknown>,
  next: Next
) => unknown;

interface Route {
  path?: string;
  middleware: Middleware;
}

const createFakeServer = () => {
  const routes: Route[] = [];
  const watched = new Set<string>();
  const changeHandlers: Array<(file: string) => unknown> = [];
  const sent: unknown[] = [];
  const errors: string[] = [];

  const watcher = {
    add(paths: string | string[]) {
      const list = Array.isArray(paths) ? paths : [paths];
      for (const file of list) {
        watched.add(path.resolve(file));
      }
    },
    on(event: string, listener: (file: string) => unknown) {
      if (event === 'change') {
        changeHandlers.push(listener);
      }
    },
    off(event: string, listener: (file: string) => unknown) {
      if (event === 'change') {
        const index = changeHandlers.indexOf(listener);
        if (index >= 0) {
          changeHandlers.splice(index, 1);
        }
      }
    },
  };

  const ws = {
    send(payload: unknown) {
      sent.push(payload);
    },
  };

  const server = {
    middlewares: {
      use(pathOrMiddleware: string | Middleware, maybeMiddleware?: Middleware) {
        if (typeof pathOrMiddleware === 'string') {
          routes.push({
            path: pathOrMiddleware,
            middleware: maybeMiddleware as Middleware,
          });
        } else {
          routes.push({ middleware: pathOrMiddleware });
        }
      },
    },
    transformIndexHtml: async (_url: string, html: string) => html,
    ssrFixStacktrace: () => {},
    watcher,
    ws,
    config: {
      logger: {
        info: () => {},
        warn: () => {},
        error: (message: string) => {
          errors.push(String(message));
        },
      },
    },
  };

  const fireChange = async (file: string) => {
    for (const handler of changeHandlers) {
      await handler(path.resolve(file));
    }
  };

  const dispatch = async (url: string, method = 'GET', payload?: string) => {
    const headers: Record<string, string> = {};
    let body = '';
    const listeners: Record<string, Array<(chunk?: unknown) => void>> = {};

    const req = {
      method,
      url,
      headers: { 'accept-language': 'en-GB' },
      ip: '127.0.0.1',
      on(event: string, cb: (chunk?: unknown) => void) {
        (listeners[event] ??= []).push(cb);
        return req;
      },
    };
    const res = {
      statusCode: 200,
      setHeader(name: string, value: string) {
        headers[name.toLowerCase()] = value;
      },
      end(chunk?: unknown) {
        body = chunk === undefined ? '' : String(chunk);
      },
    };

    for (let index = 0; index < routes.length; index += 1) {
      const route = routes[index];

      if (route.path) {
        if (url.startsWith(route.path)) {
          await route.middleware(req, res, () => undefined);
          return { statusCode: res.statusCode, headers, body };
        }
        continue;
      }

      let advanced = false;
      await route.middleware(req, res, () => {
        advanced = true;
      });

      // A POST handler registers 'data'/'end' listeners and completes
      // asynchronously once the request body is drained.
      if (method === 'POST' && (listeners['end']?.length ?? 0) > 0) {
        for (const onData of listeners['data'] ?? []) {
          onData(payload ?? '');
        }
        await Promise.all((listeners['end'] ?? []).map((onEnd) => onEnd()));
        return { statusCode: res.statusCode, headers, body };
      }

      if (!advanced) {
        return { statusCode: res.statusCode, headers, body };
      }
    }

    res.statusCode = 404;
    res.end('not found');
    return { statusCode: res.statusCode, headers, body };
  };

  return { server, dispatch, watcher, ws, sent, errors, watched, fireChange };
};

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'oc-panel-'));
const fixtureDir = path.join(tempRoot, 'component');
const missingFixtureDir = path.join(tempRoot, 'missing-component');
const hotReloadFixtureDir = path.join(tempRoot, 'hot-reload-component');
const schemaFixtureDir = path.join(tempRoot, 'schema-component');
const mocksRoot = path.join(tempRoot, 'mocked-plugins');
const mocksFixtureDir = path.join(mocksRoot, 'component');
const originalCwd = process.cwd();

const hotReloadServerV1 = `export const data = async (context: any) => ({
  name: 'v1',
  ...(context.params ?? {}),
});
`;
const hotReloadServerV2 = `export const data = async (context: any) => ({
  name: 'v2',
  ...(context.params ?? {}),
});
`;
const hotReloadServerV3 = `export const data = async (context: any) => ({
  name: 'v3',
  ...(context.params ?? {}),
});
`;
const schemaServerV1 = `export const server = {
  getData: () => (_context: any, callback: any) =>
    callback(null, { topic: 'one' }),
  _parameters: { alpha: { type: 'string', example: 'a' } },
};
`;
const schemaServerV2 = `export const server = {
  getData: () => (context: any, callback: any) =>
    callback(null, { topic: 'two', ...(context.params ?? {}) }),
  _parameters: { beta: { type: 'number', example: 2 } },
};
`;
const brokenActionServer = `export const server = {
  getData: () => (context: any, callback: any) => {
    if (context.action === 'brokenFact') {
      const error: any = new Error('Deliberately broken action');
      error.status = 422;
      callback(error);
      return;
    }
    callback(null, { name: 'ok' });
  },
};
`;

const createFixture = (
  directory: string,
  parameters?: Record<string, unknown>,
  serverSource?: string
) => {
  const compilerDir = path.join(
    directory,
    'node_modules',
    'oc-template-test-compiler'
  );

  fs.mkdirSync(path.join(compilerDir, 'dist', 'lib'), { recursive: true });

  fs.writeFileSync(
    path.join(directory, 'package.json'),
    JSON.stringify(
      {
        name: 'test-component',
        version: '1.0.0',
        oc: {
          files: {
            ...(serverSource === undefined ? {} : { data: 'src/server.ts' }),
            template: { src: 'src/index.ts', type: 'oc-template-test' },
          },
          // Omitted entirely when undefined so tests can exercise a server
          // that declares its own parameters.
          parameters,
        },
      },
      null,
      2
    )
  );

  if (serverSource !== undefined) {
    fs.mkdirSync(path.join(directory, 'src'), { recursive: true });
    fs.writeFileSync(path.join(directory, 'src', 'server.ts'), serverSource);
  }

  fs.writeFileSync(
    path.join(compilerDir, 'package.json'),
    JSON.stringify({
      name: 'oc-template-test-compiler',
      version: '1.0.0',
      main: 'dist/lib/hmr.js',
    })
  );

  fs.writeFileSync(
    path.join(compilerDir, 'dist', 'lib', 'hmr.js'),
    "module.exports = { appBlock: () => '<main>__INITIAL_DATA__</main>' };"
  );
};

const configureHarness = async (options?: { panel?: boolean }) => {
  const harness = createFakeServer();
  const plugin = oc(options);

  await (
    plugin.configureServer as unknown as (server: unknown) => Promise<void>
  )(harness.server);

  return harness;
};

const configure = async (options?: { panel?: boolean }) =>
  (await configureHarness(options)).dispatch;

beforeAll(() => {
  // The plugin loads its local siblings with a runtime require() so the built
  // dist works as CJS. When tests import src/ directly that require() cannot
  // resolve .ts files, so teach Node's require how to load them.
  nodeRequire.extensions['.ts'] = (module, filename) => {
    const source = fs.readFileSync(filename, 'utf-8');
    const { code } = esbuild.transformSync(source, {
      loader: 'ts',
      format: 'cjs',
      target: 'node20',
    });
    (
      module as NodeModule & {
        _compile: (contents: string, filename: string) => void;
      }
    )._compile(code, filename);
  };
  installedTsExtension = nodeRequire.extensions['.ts'];

  // getMockedPlugins walks up from the parent directory; give it a config to
  // find so it does not keep walking past the temp root.
  fs.writeFileSync(path.join(tempRoot, 'oc.json'), JSON.stringify({}));

  createFixture(fixtureDir, {
    name: { type: 'string', mandatory: true, example: 'Jane' },
    year: { type: 'number', mandatory: false, default: 1991 },
    dark: { type: 'boolean', mandatory: false },
  });

  createFixture(missingFixtureDir, {
    name: { type: 'string', mandatory: true, example: 'Jane' },
    token: { type: 'string', mandatory: true },
  });

  createFixture(hotReloadFixtureDir, undefined, hotReloadServerV1);
  createFixture(schemaFixtureDir, undefined, schemaServerV1);

  // getMockedPlugins walks up from the component's parent, so this fixture
  // needs its own oc.json closer than the temp root's empty one.
  fs.mkdirSync(mocksRoot, { recursive: true });
  fs.writeFileSync(
    path.join(mocksRoot, 'oc.json'),
    JSON.stringify({
      mocks: { plugins: { static: { analytics: 'x', auth: 'y' } } },
    })
  );
  createFixture(mocksFixtureDir, {
    name: { type: 'string', mandatory: true, example: 'Jane' },
    token: { type: 'string', mandatory: true },
  });
});

afterAll(() => {
  if (nodeRequire.extensions['.ts'] === installedTsExtension) {
    if (originalTsExtension) {
      nodeRequire.extensions['.ts'] = originalTsExtension;
    } else {
      delete nodeRequire.extensions['.ts'];
    }
  }

  process.chdir(originalCwd);
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

describe('oc() dev parameters panel', () => {
  it('resolves query parameters and falls back to examples and defaults', async () => {
    process.chdir(fixtureDir);
    const dispatch = await configure();

    const response = await dispatch('/?year=2000&dark=true');

    expect(response.statusCode).toBe(200);
    expect(response.body).toContain(
      '<main>{"name":"Jane","year":2000,"dark":true}</main>'
    );
  });

  it('renders without a query string and applies defaults', async () => {
    process.chdir(fixtureDir);
    const dispatch = await configure();

    const response = await dispatch('/');

    expect(response.statusCode).toBe(200);
    expect(response.body).toContain('<main>{"name":"Jane","year":1991}</main>');
  });

  it('serves the panel script', async () => {
    process.chdir(fixtureDir);
    const dispatch = await configure();

    const response = await dispatch('/__oc/panel.js');

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toBe('text/javascript');
    expect(response.body).toContain('⚙ OC params');
    expect(response.body).toContain('attachShadow');
  });

  it('ships live missing-state, copy-link and Alt+P panel behavior', async () => {
    process.chdir(fixtureDir);
    const dispatch = await configure();

    const response = await dispatch('/__oc/panel.js');

    expect(response.statusCode).toBe(200);
    // Live missing state: row highlight, chip and the pill's warning dot are
    // recomputed on every field edit rather than baked in at load.
    expect(response.body).toContain('refreshMissing');
    expect(response.body).toContain(
      "addEventListener('input', refreshMissing)"
    );
    expect(response.body).toContain(
      "addEventListener('change', refreshMissing)"
    );
    // Copy link collects the same params as Apply and copies a full URL.
    expect(response.body).toContain('Copy link');
    expect(response.body).toContain('navigator.clipboard');
    expect(response.body).toContain('writeText');
    expect(response.body).toContain('location.origin');
    expect(response.body).toContain('Copied');
    // Alt+P toggles the panel; Esc still closes it.
    expect(response.body).toContain('Alt+P');
    expect(response.body).toContain("event.code === 'KeyP'");
    expect(response.body).toContain('preventDefault');
    // Mocked plugin names are rendered when present.
    expect(response.body).toContain('mockedPlugins');
    expect(response.body).toContain('plugins mocked: ');
  });

  it('injects the parameter data island and the panel script', async () => {
    process.chdir(fixtureDir);
    const dispatch = await configure();

    const response = await dispatch('/');

    expect(response.body).toContain('id="__oc_params__"');
    expect(response.body).toContain('"name":"year"');
    expect(response.body).toContain('"mandatory":true');
    expect(response.body).toContain('"missing":[]');
    expect(response.body).toContain('"mockedPlugins":[]');
    expect(response.body).toContain(
      '<script src="/__oc/panel.js" defer></script>'
    );
  });

  it('includes mocked plugin names in the island payload', async () => {
    process.chdir(mocksFixtureDir);
    const dispatch = await configure();

    const response = await dispatch('/');

    expect(response.statusCode).toBe(200);
    expect(response.body).toContain('"mockedPlugins":["analytics","auth"]');
  });

  it('reports missing mandatory parameters', async () => {
    process.chdir(missingFixtureDir);
    const dispatch = await configure();

    const response = await dispatch('/');

    expect(response.statusCode).toBe(200);
    expect(response.body).toContain('"missing":["token"]');
    expect(response.body).toContain('<main>{"name":"Jane"}</main>');
  });

  it('omits all panel markup when panel is disabled', async () => {
    process.chdir(fixtureDir);
    const dispatch = await configure({ panel: false });

    const response = await dispatch('/?year=2000&dark=true');

    expect(response.statusCode).toBe(200);
    expect(response.body).toContain(
      '<main>{"name":"Jane","year":2000,"dark":true}</main>'
    );
    expect(response.body).not.toContain('__oc_params__');
    expect(response.body).not.toContain('/__oc/panel.js');
    expect(response.body).not.toContain('mockedPlugins');
  });
});

describe('oc() server hot reload', () => {
  it('watches the server bundle inputs and rebuilds them on change', async () => {
    process.chdir(hotReloadFixtureDir);
    const serverFile = path.resolve('src/server.ts');
    fs.writeFileSync(serverFile, hotReloadServerV1);

    const harness = await configureHarness();

    // The esbuild metafile is used to track the entry point.
    expect(harness.watched.has(serverFile)).toBe(true);

    const before = await harness.dispatch('/');
    expect(before.body).toContain('<main>{"name":"v1"}</main>');
    expect(harness.sent).toEqual([]);

    // Client-only changes must not rebuild the provider or reload the page.
    await harness.fireChange(path.resolve('src/index.ts'));
    expect(harness.sent).toEqual([]);
    expect((await harness.dispatch('/')).body).toContain('"name":"v1"');

    fs.writeFileSync(serverFile, hotReloadServerV2);
    await harness.fireChange(serverFile);

    const after = await harness.dispatch('/');
    expect(after.statusCode).toBe(200);
    expect(after.body).toContain('<main>{"name":"v2"}</main>');
    expect(harness.sent).toContainEqual({ type: 'full-reload' });
  });

  it('keeps the previous provider and dev server alive when a rebuild fails', async () => {
    process.chdir(hotReloadFixtureDir);
    const serverFile = path.resolve('src/server.ts');
    fs.writeFileSync(serverFile, hotReloadServerV1);

    const harness = await configureHarness();
    expect((await harness.dispatch('/')).body).toContain('"name":"v1"');

    fs.writeFileSync(serverFile, 'export const data = async ( => {');
    await harness.fireChange(serverFile);

    // The failed build is reported against the changed file, and the request
    // still succeeds with the last good provider.
    expect(harness.errors.join('\n')).toContain('src/server.ts');
    const duringFailure = await harness.dispatch('/');
    expect(duringFailure.statusCode).toBe(200);
    expect(duringFailure.body).toContain('<main>{"name":"v1"}</main>');
    expect(harness.sent).toEqual([]);

    fs.writeFileSync(serverFile, hotReloadServerV3);
    await harness.fireChange(serverFile);

    const recovered = await harness.dispatch('/');
    expect(recovered.body).toContain('<main>{"name":"v3"}</main>');
    expect(harness.sent).toContainEqual({ type: 'full-reload' });
  });

  it('recomputes the panel parameters from the rebuilt server', async () => {
    process.chdir(schemaFixtureDir);
    const serverFile = path.resolve('src/server.ts');
    fs.writeFileSync(serverFile, schemaServerV1);

    const harness = await configureHarness();

    const before = await harness.dispatch('/');
    expect(before.body).toContain('"name":"alpha"');
    expect(before.body).toContain('<main>{"topic":"one"}</main>');

    fs.writeFileSync(serverFile, schemaServerV2);
    await harness.fireChange(serverFile);

    const after = await harness.dispatch('/');
    expect(after.body).toContain('"name":"beta"');
    expect(after.body).not.toContain('"name":"alpha"');
    // No query: beta falls back to its example value, coerced by the new schema.
    expect(after.body).toContain('<main>{"topic":"two","beta":2}</main>');

    // Regression: query resolution must validate against the REBUILT schema,
    // not the one captured at configureServer time. A stale schema would pass
    // the new param through as an unknown query param (string "7").
    const resolved = await harness.dispatch('/?beta=7');
    expect(resolved.body).toContain('"beta":7');
    expect(resolved.body).not.toContain('"beta":"7"');
  });

  it('adds newly imported files to the watcher', async () => {
    process.chdir(hotReloadFixtureDir);
    const serverFile = path.resolve('src/server.ts');
    const helperFile = path.resolve('src/helper.ts');
    fs.rmSync(helperFile, { force: true });
    fs.writeFileSync(serverFile, hotReloadServerV1);

    const harness = await configureHarness();
    expect(harness.watched.has(helperFile)).toBe(false);

    fs.writeFileSync(helperFile, "export const version = 'v2';\n");
    fs.writeFileSync(
      serverFile,
      `import { version } from './helper';
export const data = async (context: any) => ({
  name: version,
  ...(context.params ?? {}),
});
`
    );
    await harness.fireChange(serverFile);

    // The metafile of the rebuild revealed the new import.
    expect(harness.watched.has(helperFile)).toBe(true);
    expect((await harness.dispatch('/')).body).toContain('"name":"v2"');

    fs.writeFileSync(helperFile, "export const version = 'v3';\n");
    await harness.fireChange(helperFile);

    expect((await harness.dispatch('/')).body).toContain('"name":"v3"');
  });

  it('returns a rejected action in the OC error envelope and keeps serving', async () => {
    process.chdir(hotReloadFixtureDir);
    const serverFile = path.resolve('src/server.ts');
    fs.writeFileSync(serverFile, brokenActionServer);

    const harness = await configureHarness();

    // A rejected action (e.g. ServerError) must not crash the dev server:
    // it is returned through the OC response envelope so the client-side
    // catch can render the message.
    const response = await harness.dispatch(
      '/',
      'POST',
      JSON.stringify({
        components: [{ action: 'brokenFact', parameters: {} }],
      })
    );

    expect(response.statusCode).toBe(200);
    const envelope = JSON.parse(response.body);
    expect(envelope[0].status).toBe(422);
    expect(envelope[0].response.error).toContain('Deliberately broken action');

    // The dev server survives the rejected action.
    const after = await harness.dispatch('/');
    expect(after.statusCode).toBe(200);
  });
});

describe('oc() Vite config', () => {
  const getConfig = (options?: { port?: number }) => {
    const plugin = oc(options);
    const config = plugin.config as unknown as (
      config: unknown,
      env: unknown
    ) => { server?: { port?: number } } | undefined;

    return config({}, {});
  };

  it('sets the Vite dev server port from the port option', () => {
    expect(getConfig({ port: 4599 })).toEqual({ server: { port: 4599 } });
  });

  it('leaves the config untouched when no port is given', () => {
    expect(getConfig()).toBeUndefined();
  });
});
