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
  };

  const dispatch = async (url: string, method = 'GET') => {
    const headers: Record<string, string> = {};
    let body = '';

    const req = {
      method,
      url,
      headers: { 'accept-language': 'en-GB' },
      ip: '127.0.0.1',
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

      if (!advanced) {
        return { statusCode: res.statusCode, headers, body };
      }
    }

    res.statusCode = 404;
    res.end('not found');
    return { statusCode: res.statusCode, headers, body };
  };

  return { server, dispatch };
};

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'oc-panel-'));
const fixtureDir = path.join(tempRoot, 'component');
const missingFixtureDir = path.join(tempRoot, 'missing-component');
const originalCwd = process.cwd();

const createFixture = (
  directory: string,
  parameters: Record<string, unknown>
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
            template: { src: 'src/index.ts', type: 'oc-template-test' },
          },
          parameters,
        },
      },
      null,
      2
    )
  );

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

const configure = async (options?: { panel?: boolean }) => {
  const { server, dispatch } = createFakeServer();
  const plugin = oc(options);

  await (
    plugin.configureServer as unknown as (server: unknown) => Promise<void>
  )(server);

  return dispatch;
};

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

  it('injects the parameter data island and the panel script', async () => {
    process.chdir(fixtureDir);
    const dispatch = await configure();

    const response = await dispatch('/');

    expect(response.body).toContain('id="__oc_params__"');
    expect(response.body).toContain('"name":"year"');
    expect(response.body).toContain('"mandatory":true');
    expect(response.body).toContain('"missing":[]');
    expect(response.body).toContain('<script src="/__oc/panel.js" defer></script>');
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
