export interface ParamDefinition {
  type?: string;
  mandatory?: boolean;
  example?: unknown;
  default?: unknown;
  description?: string;
}

export interface ResolvedParams {
  values: Record<string, unknown>;
  missing: string[];
}

interface CoercedValue {
  ok: boolean;
  value?: unknown;
}

function coerce(raw: unknown, type?: string): CoercedValue {
  if (raw === undefined || raw === null) {
    return { ok: false };
  }

  if (type === 'number') {
    const numeric = typeof raw === 'number' ? raw : Number(raw);
    if (Number.isNaN(numeric)) {
      return { ok: false };
    }
    return { ok: true, value: numeric };
  }

  if (type === 'boolean') {
    if (typeof raw === 'boolean') {
      return { ok: true, value: raw };
    }
    if (raw === 'true' || raw === '1') {
      return { ok: true, value: true };
    }
    if (raw === 'false' || raw === '0') {
      return { ok: true, value: false };
    }
    return { ok: false };
  }

  return { ok: true, value: raw };
}

/**
 * Resolves the effective render parameters for a schema from a query string.
 *
 * Precedence per declared parameter is query > example > default. A value that
 * fails coercion (for example `?year=abc` for a number) is treated as unset and
 * the next source is tried. Unknown query parameters are passed through as
 * strings so ad-hoc values still reach the component.
 */
export function resolveParams(
  schema: Record<string, ParamDefinition> | undefined,
  query: URLSearchParams
): ResolvedParams {
  const values: Record<string, unknown> = {};
  const missing: string[] = [];

  if (!schema) {
    query.forEach((value, key) => {
      values[key] = value;
    });
    return { values, missing };
  }

  const declared = new Set(Object.keys(schema));

  for (const [name, definition] of Object.entries(schema)) {
    const param = definition ?? {};
    const fromQuery = query.get(name);
    const candidates: unknown[] = [
      fromQuery === null ? undefined : fromQuery,
      param.example,
      param.default,
    ];

    let resolved = false;
    for (const candidate of candidates) {
      const coerced = coerce(candidate, param.type);
      if (coerced.ok) {
        values[name] = coerced.value;
        resolved = true;
        break;
      }
    }

    if (!resolved && param.mandatory === true) {
      missing.push(name);
    }
  }

  query.forEach((value, key) => {
    if (!declared.has(key)) {
      values[key] = value;
    }
  });

  return { values, missing };
}
