import * as path from 'node:path';
import type { ParamDefinition } from './params';

export type DataProvider = (context: {
  params?: Record<string, unknown>;
  [key: string]: unknown;
}) => Promise<unknown>;

interface EsbuildResult {
  outputFiles?: Array<{ text: string }>;
  metafile?: { inputs: Record<string, unknown> };
}

/** The subset of esbuild the provider uses. Kept structural so the runtime require stays untyped. */
export interface EsbuildLike {
  buildSync(options: any): EsbuildResult;
}

/** The subset of node:vm the provider uses. */
export interface VmLike {
  runInNewContext(code: string, context: object): unknown;
}

/** The subset of Vite's (chokidar) watcher the provider uses. */
export interface WatcherLike {
  add(paths: string | string[]): unknown;
  on(event: string, listener: (file: string) => void): unknown;
  off?(event: string, listener: (file: string) => void): unknown;
  removeListener?(event: string, listener: (file: string) => void): unknown;
}

/** The subset of Vite's logger the provider uses. */
export interface ProviderLogger {
  info?(message: string): void;
  warn?(message: string): void;
  error(message: string): void;
}

export interface ServerProviderOptions {
  /** `oc.files.data` from package.json. When absent the provider echoes params. */
  serverEntry?: string;
  esbuild: EsbuildLike;
  vm: VmLike;
  logger?: ProviderLogger;
  /** Directory the bundle is resolved from, used to make watcher paths absolute. */
  cwd?: string;
}

export interface ServerProviderRebuild {
  /** Every file in the new bundle's input graph (absolute paths). */
  inputs: string[];
  /** Inputs that were not part of the previous graph and just started being watched. */
  addedInputs: string[];
}

export interface ServerProviderWatchHandlers {
  /** Runs only after a successful rebuild; the provider has already been swapped. */
  onRebuild?(rebuild: ServerProviderRebuild): void;
  /** Runs after a failed rebuild; the previous provider is still active. */
  onRebuildError?(error: unknown): void;
}

export interface ServerProvider {
  readonly dataProvider: DataProvider;
  readonly parametersSchema: Record<string, ParamDefinition> | undefined;
  /** Files in the current server bundle (absolute paths). */
  readonly inputs: string[];
  watch(watcher: WatcherLike, handlers?: ServerProviderWatchHandlers): void;
  dispose(): void;
}

interface BackendModule {
  data?: unknown;
  server?: {
    getData?: () => unknown;
    _parameters?: Record<string, ParamDefinition>;
  };
}

interface Snapshot {
  dataProvider: DataProvider;
  parametersSchema: Record<string, ParamDefinition> | undefined;
  inputs: string[];
}

const defaultLogger: ProviderLogger = {
  info: (message) => console.log(message),
  warn: (message) => console.warn(message),
  error: (message) => console.error(message),
};

/**
 * Turns a legacy OC data provider into a promise-returning function. OC server
 * files traditionally call `callback(err, data)`; newer `.data` exports may
 * simply return a promise. Supporting both keeps the dev plugin working with
 * every component in the wild.
 */
function toAsyncProvider(provider: (...args: any[]) => unknown): DataProvider {
  return (...args: unknown[]) =>
    new Promise((resolve, reject) => {
      let settled = false;
      const done = (error: unknown, data?: unknown) => {
        if (settled) {
          return;
        }
        settled = true;
        if (error) {
          reject(error);
        } else {
          resolve(data);
        }
      };

      const result = (provider as (...args: any[]) => any)(...args, done);
      if (result && typeof result.then === 'function') {
        result.then(
          (data: unknown) => done(null, data),
          (error: unknown) => done(error)
        );
      }
    });
}

function formatEsbuildError(error: unknown, changedFile: string): string {
  const lines = [
    `[oc] Failed to rebuild the server provider after ${changedFile} changed.`,
    '[oc] Still serving the previous provider; fix the error and save again.',
  ];

  const errors = (
    error as {
      errors?: Array<{
        text: string;
        location?: {
          file?: string;
          line?: number;
          column?: number;
          lineText?: string;
        };
      }>;
    }
  )?.errors;

  if (Array.isArray(errors) && errors.length > 0) {
    for (const buildError of errors) {
      const location = buildError.location;
      const where = location?.file
        ? `${location.file}${
            location.line
              ? `:${location.line}${
                  location.column ? `:${location.column}` : ''
                }`
              : ''
          }`
        : changedFile;
      lines.push(`[oc] ${where}: ${buildError.text}`);
      if (location?.lineText) {
        lines.push(`[oc]   ${location.lineText.trim()}`);
      }
    }
  } else {
    const message =
      error instanceof Error ? error.message : String(error ?? 'unknown error');
    lines.push(`[oc] ${message}`);
  }

  return lines.join('\n');
}

/**
 * Owns the component's server data provider for the lifetime of `vite dev`.
 *
 * The server bundle is built with esbuild and evaluated in a fresh VM context
 * on every successful rebuild. `dataProvider` and `parametersSchema` are
 * getters over the current snapshot, so request handlers always see the latest
 * successful build without being re-wired.
 */
export function createServerProvider(
  options: ServerProviderOptions
): ServerProvider {
  const {
    serverEntry,
    esbuild,
    vm,
    logger = defaultLogger,
    cwd = process.cwd(),
  } = options;

  const runBuild = (): Snapshot => {
    if (!serverEntry) {
      return {
        dataProvider: async (context) => ({ ...(context.params ?? {}) }),
        parametersSchema: undefined,
        inputs: [],
      };
    }

    const result = esbuild.buildSync({
      // Pin the working directory: esbuild otherwise resolves relative entry
      // points against the cwd it saw when the package was first loaded.
      absWorkingDir: cwd,
      entryPoints: [path.resolve(cwd, serverEntry)],
      bundle: true,
      format: 'cjs',
      write: false,
      metafile: true,
    });
    const code = result.outputFiles?.[0]?.text;

    if (typeof code !== 'string') {
      throw new Error(`esbuild produced no output for ${serverEntry}`);
    }

    const backend = vm.runInNewContext(code, {
      ...globalThis,
      exports: {},
      console,
      module: { exports: {} },
    }) as BackendModule;

    const provider = backend?.data ?? backend?.server?.getData?.();
    if (typeof provider !== 'function') {
      throw new Error(
        `${serverEntry} must export either a data handler or a server with getData()`
      );
    }

    const inputs = Object.keys(result.metafile?.inputs ?? {}).map((input) =>
      path.resolve(cwd, input)
    );

    return {
      dataProvider: toAsyncProvider(provider as (...args: any[]) => unknown),
      parametersSchema: backend.server?._parameters,
      inputs,
    };
  };

  let current = runBuild();
  let watchedInputs = new Set(current.inputs);
  let watched: WatcherLike | null = null;
  let listener: ((file: string) => void) | null = null;

  const watch = (
    watcher: WatcherLike,
    handlers: ServerProviderWatchHandlers = {}
  ) => {
    // No server entry: the provider only echoes params, so nothing to watch.
    if (!serverEntry || listener) {
      return;
    }

    watched = watcher;
    watcher.add(current.inputs);

    listener = (file: string) => {
      const absolute = path.resolve(file);
      if (!watchedInputs.has(absolute)) {
        // Vite watches the whole project; ignore changes outside the server
        // bundle so client HMR is not disturbed.
        return;
      }

      let next: Snapshot;
      try {
        next = runBuild();
      } catch (error) {
        logger.error(formatEsbuildError(error, absolute));
        handlers.onRebuildError?.(error);
        return;
      }

      const previousInputs = watchedInputs;
      watchedInputs = new Set(next.inputs);
      current = next;

      // A new import is only discovered by the first successful build that
      // contains it. Add those files to the watcher now so later edits to them
      // rebuild as well. (Edits made to a not-yet-watched file before that
      // build are not seen; the next change to the importing file recovers.)
      const addedInputs = next.inputs.filter(
        (input) => !previousInputs.has(input)
      );
      if (addedInputs.length > 0) {
        watcher.add(addedInputs);
      }

      logger.info?.(
        `[oc] Rebuilt server provider after ${
          path.relative(cwd, absolute) || absolute
        }`
      );
      handlers.onRebuild?.({ inputs: current.inputs, addedInputs });
    };

    watcher.on('change', listener);
  };

  const dispose = () => {
    if (watched && listener) {
      if (typeof watched.off === 'function') {
        watched.off('change', listener);
      } else if (typeof watched.removeListener === 'function') {
        watched.removeListener('change', listener);
      }
    }
    watched = null;
    listener = null;
  };

  return {
    get dataProvider() {
      return current.dataProvider;
    },
    get parametersSchema() {
      return current.parametersSchema;
    },
    get inputs() {
      return current.inputs;
    },
    watch,
    dispose,
  };
}
