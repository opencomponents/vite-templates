import type { Plugin, ViteDevServer } from 'vite';
import { devPanelJs } from './panel';
import { resolveParams } from './params';
import type { ParamDefinition } from './params';
import { createServerProvider } from './server-provider';
import type { ServerProvider } from './server-provider';

interface OcVitePluginOptions {
  /** Port for the Vite dev server. Omit to use Vite's default (or config). */
  port?: number;
  panel?: boolean;
}

export function oc(options: OcVitePluginOptions = {}): Plugin {
  const moduleRequire = typeof require !== 'undefined' ? require : null;
  const panelEnabled = options.panel !== false;
  let provider: ServerProvider | null = null;

  if (!moduleRequire) {
    throw new Error(
      'oc-vite-plugin requires a CommonJS environment with require() available'
    );
  }

  return {
    name: 'oc-vite-plugin',
    config() {
      return options.port ? { server: { port: options.port } } : undefined;
    },
    closeBundle() {
      provider?.dispose();
      provider = null;
    },
    async configureServer(server: ViteDevServer) {
      const fs = moduleRequire('node:fs');
      const path = moduleRequire('node:path');
      const vm = moduleRequire('node:vm');
      const esbuild = moduleRequire('esbuild');
      const { loadConfigFromFile } = moduleRequire('vite');
      const ocClientBrowser = moduleRequire('oc-client-browser');
      const { getContext, parsePkg } = moduleRequire('./oc');
      const getMockedPlugins = moduleRequire('./get-mocked-plugins').default;

      const pkg = JSON.parse(
        fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf-8')
      );
      const parsedPkg = parsePkg(pkg);
      const templateType = parsedPkg.templateType;

      const { createRequire } = moduleRequire('module');
      const projectRequire = createRequire(
        path.join(process.cwd(), 'package.json')
      );

      const tryRequire = (name: string) => {
        try {
          return { success: true, value: projectRequire(name) };
        } catch (e) {
          return { success: false, value: e as Error };
        }
      };

      const result = tryRequire(`${templateType}-compiler/dist/lib/hmr`);

      if (!result.success) {
        const code = String((result.value as { code: string }).code);

        if (code === 'ERR_REQUIRE_ESM') {
          throw new Error(
            'You are using an older version of node that does not support ESM on require. Please update to the latest 22.x or higher'
          );
        } else if (code === 'MODULE_NOT_FOUND') {
          const baseResult = tryRequire(`${templateType}-compiler`);
          if (baseResult.success) {
            throw new Error(
              `The template ${templateType} is not supported. Try updating to the last version`
            );
          } else {
            throw new Error(
              `Could not find the template compiler library: ${templateType}-compiler in your project`
            );
          }
        } else {
          throw result.value;
        }
      }

      const template = result.value;

      const getBaseTemplate = (
        appBlock: any,
        name: string,
        version: string,
        appEntry: string,
        imports: Record<string, string> = {},
        panelHtml = ''
      ) => {
        return `
<!DOCTYPE html>
<html>
  <head>
    <meta name="robots" content="index, follow" />
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
    html, body {
      width: 100%;
      height: 100%;
      margin: 0;
    }
    </style>
    ${
      imports
        ? `<script type="importmap">{"imports": ${JSON.stringify(
            imports
          )}}</script>`
        : ''
    }
  </head>
  <body>
    <script src="/oc-client/client.js"></script>
    ${appBlock({ name, version, entry: appEntry })}
    ${panelHtml}
  </body>
</html>
  `;
      };

      const getHtmlTemplate = async (
        appBlock: any,
        name: string,
        version: string,
        appEntry: string,
        imports: Record<string, string> = {},
        panelHtml = '',
        filePath = 'index.html'
      ) => {
        let htmlTemplate;
        try {
          htmlTemplate = fs.readFileSync(
            path.resolve(process.cwd(), filePath),
            'utf-8'
          );
          if (!htmlTemplate.includes('</body>')) {
            throw new Error(
              'If you use a custom html entry it has to have a closing body tag'
            );
          }
          htmlTemplate = htmlTemplate.replace(
            '</body>',
            `<script>
        if (!window.oc?.status) {
          const script = document.createElement('script');
          script.src = '/oc-client/client.js';
          document.body.appendChild(script);
        }
      </script>
      ${appBlock({ name, version, entry: appEntry })}${panelHtml}</body>`
          );
        } catch (error) {
          htmlTemplate = getBaseTemplate(
            appBlock,
            name,
            version,
            appEntry,
            imports,
            panelHtml
          );
        }

        return htmlTemplate;
      };

      const name = parsedPkg.name;
      const version = parsedPkg.version;
      const appEntry = parsedPkg.appEntry;
      const serverEntry = parsedPkg.serverEntry;

      const serverProvider = createServerProvider({
        serverEntry,
        esbuild,
        vm,
        cwd: process.cwd(),
        logger: server.config?.logger,
      });
      provider = serverProvider;

      const plugins = getMockedPlugins(path.join(process.cwd(), '..'));
      for (const plugin of plugins) {
        plugin.register.register(null, null, () => {});
      }

      // Read per request: a hot rebuild may change `.withParameters()`, and
      // query resolution must validate against the current schema, not the
      // one captured at startup.
      const getSchema = () =>
        (pkg.oc?.parameters ?? serverProvider.parametersSchema) as
        | Record<string, ParamDefinition>
        | undefined;

      // Recomputed on every successful server rebuild so `.withParameters()`
      // edits show up in the panel without restarting `vite dev`.
      const getPanelParameters = () => {
        const parameters = (pkg.oc?.parameters ??
          serverProvider.parametersSchema) as
          | Record<string, ParamDefinition>
          | undefined;

        return Object.entries(parameters ?? {}).map(
          ([paramName, definition]) => {
            const param: ParamDefinition = definition ?? {};
            return {
              name: paramName,
              type: param.type,
              mandatory: param.mandatory === true,
              description: param.description,
              example: param.example,
              default: param.default,
            };
          }
        );
      };

      let panelParameters = getPanelParameters();

      serverProvider.watch(server.watcher, {
        onRebuild() {
          panelParameters = getPanelParameters();
          // The initial data is baked into the HTML, so a full reload is what
          // makes the browser pick up the rebuilt provider.
          server.ws.send({ type: 'full-reload' });
        },
      });

      const getPanelHtml = (missing: string[]) => {
        if (!panelEnabled) {
          return '';
        }

        const payload = {
          name,
          version,
          parameters: panelParameters,
          missing,
          mockedPlugins: plugins.map((plugin: { name: string }) => plugin.name),
        };
        const json = JSON.stringify(payload).replace(/</g, '\\u003c');

        return `<script type="application/json" id="__oc_params__">${json}</script>
    <script src="/__oc/panel.js" defer></script>`;
      };

      const baseConfig = await loadConfigFromFile(
        {
          command: 'build',
          mode: 'development',
        },
        undefined,
        process.cwd()
      ).catch(() => null);
      const baseConfigImports = baseConfig?.config?.resolve?.alias;

      const { dev: clientJs } = ocClientBrowser.compileSync();

      server.middlewares.use('/oc-client/client.js', (req, res) => {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/javascript');
        res.end(clientJs);
      });

      server.middlewares.use('/__oc/panel.js', (req, res) => {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'text/javascript');
        res.end(devPanelJs);
      });

      server.middlewares.use(async (req, res, next) => {
        if (req.method === 'POST' && req.url === '/') {
          try {
            let body = '';
            req.on('data', (chunk) => {
              body += chunk.toString();
            });
            req.on('end', async () => {
              try {
                const { action, parameters } = JSON.parse(body).components[0];
                const { context, responseHeaders } = getContext(
                  plugins,
                  req as any,
                  parameters,
                  action
                );
                const props = await serverProvider.dataProvider(context);

                const response = [
                  {
                    status: 200,
                    response: {
                      data: {
                        component: {
                          props,
                        },
                      },
                    },
                  },
                ];

                for (const [key, value] of Object.entries(responseHeaders)) {
                  res.setHeader(key, value as string);
                }

                res.statusCode = 200;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify(response));
              } catch (e) {
                // Actions may reject (e.g. throw ServerError). Keep the dev
                // server alive and return the error in the OC response
                // envelope so the client-side catch receives the message.
                const error = e as Error & { status?: number };
                const response = [
                  {
                    status: error.status ?? 500,
                    response: {
                      code: 'GENERIC_ERROR',
                      error: error.message ?? String(error),
                    },
                  },
                ];
                res.statusCode = 200;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify(response));
              }
            });
          } catch (e) {
            server.ssrFixStacktrace(e as Error);
            res.statusCode = 500;
            res.end(JSON.stringify({ error: (e as Error).message }));
          }
        } else {
          next();
        }
      });

      server.middlewares.use(async (req, res, next) => {
        const requestUrl = new URL(req.url || '/', 'http://localhost');

        if (req.method === 'GET' && requestUrl.pathname === '/') {
          try {
            const { values: params, missing } = resolveParams(
              getSchema(),
              requestUrl.searchParams
            );
            const { context, responseHeaders } = getContext(
              plugins,
              req as any,
              params
            );
            let htmlTemplate = await getHtmlTemplate(
              template.appBlock,
              name,
              version,
              appEntry,
              typeof baseConfigImports === 'object' && !!baseConfigImports
                ? (baseConfigImports as Record<string, string>)
                : {},
              getPanelHtml(missing)
            );
            const data = await serverProvider.dataProvider(context);
            htmlTemplate = htmlTemplate.replace(
              '__INITIAL_DATA__',
              JSON.stringify(data)
            );

            const transformedHtml = await server.transformIndexHtml(
              req.url || '/',
              htmlTemplate
            );

            for (const [key, value] of Object.entries(responseHeaders)) {
              res.setHeader(key, value as string);
            }

            res.statusCode = 200;
            res.setHeader('Content-Type', 'text/html');
            res.end(transformedHtml);
          } catch (e) {
            server.ssrFixStacktrace(e as Error);
            next(e);
          }
        } else {
          next();
        }
      });
    },
  };
}
