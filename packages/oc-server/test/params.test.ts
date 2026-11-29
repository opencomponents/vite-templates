import { describe, expect, it } from 'vitest';
import { resolveParams } from '../src/vite/params';

const query = (search = '') => new URLSearchParams(search);

describe('resolveParams', () => {
  it('prefers the query value over example and default', () => {
    const result = resolveParams(
      { name: { type: 'string', example: 'Jane', default: 'John' } },
      query('name=Ada')
    );

    expect(result).toEqual({ values: { name: 'Ada' }, missing: [] });
  });

  it('falls back to the example before the default', () => {
    expect(
      resolveParams(
        { name: { type: 'string', example: 'Jane', default: 'John' } },
        query()
      ).values
    ).toEqual({ name: 'Jane' });

    expect(
      resolveParams({ name: { type: 'string', default: 'John' } }, query())
        .values
    ).toEqual({ name: 'John' });
  });

  it('keeps strings untouched', () => {
    expect(
      resolveParams({ name: { type: 'string' } }, query('name=%20Ada%20'))
        .values
    ).toEqual({ name: ' Ada ' });
  });

  it('coerces numbers', () => {
    expect(
      resolveParams(
        { year: { type: 'number' }, rating: { type: 'number' } },
        query('year=2000&rating=4.5')
      ).values
    ).toEqual({ year: 2000, rating: 4.5 });
  });

  it('coerces boolean string and numeric forms', () => {
    const cases: Array<[string, boolean]> = [
      ['true', true],
      ['1', true],
      ['false', false],
      ['0', false],
    ];

    for (const [raw, expected] of cases) {
      expect(
        resolveParams({ dark: { type: 'boolean' } }, query(`dark=${raw}`)).values
      ).toEqual({ dark: expected });
    }
  });

  it('treats an uncoercible boolean as unset', () => {
    const result = resolveParams(
      { dark: { type: 'boolean' } },
      query('dark=banana')
    );

    expect(result.values).toEqual({});
    expect('dark' in result.values).toBe(false);
  });

  it('treats an invalid number as unset instead of throwing', () => {
    const result = resolveParams(
      { year: { type: 'number' } },
      query('year=abc')
    );

    expect(result.values).toEqual({});
    expect(result.missing).toEqual([]);
  });

  it('falls back to the example when the query value is invalid', () => {
    const result = resolveParams(
      { year: { type: 'number', example: 1991 } },
      query('year=abc')
    );

    expect(result.values).toEqual({ year: 1991 });
  });

  it('passes unknown query parameters through as strings', () => {
    const result = resolveParams(
      { known: { type: 'string' } },
      query('known=value&extra=42&flag=true')
    );

    expect(result.values).toEqual({
      known: 'value',
      extra: '42',
      flag: 'true',
    });
  });

  it('reports mandatory parameters with no value anywhere', () => {
    const result = resolveParams(
      {
        required: { type: 'string', mandatory: true },
        optional: { type: 'string' },
        withExample: { type: 'string', mandatory: true, example: 'ok' },
        withDefault: { type: 'number', mandatory: true, default: 1 },
      },
      query()
    );

    expect(result.missing).toEqual(['required']);
  });

  it('does not report a mandatory parameter supplied by the query', () => {
    const result = resolveParams(
      { name: { type: 'string', mandatory: true } },
      query('name=Ada')
    );

    expect(result.values).toEqual({ name: 'Ada' });
    expect(result.missing).toEqual([]);
  });

  it('reports a mandatory number with an invalid query value as missing', () => {
    const result = resolveParams(
      { year: { type: 'number', mandatory: true } },
      query('year=abc')
    );

    expect(result.values).toEqual({});
    expect(result.missing).toEqual(['year']);
  });

  it('treats an undefined schema as raw query passthrough', () => {
    const result = resolveParams(undefined, query('a=1&b=two'));

    expect(result).toEqual({
      values: { a: '1', b: 'two' },
      missing: [],
    });
  });

  it('treats an empty schema as raw query passthrough', () => {
    const result = resolveParams({}, query('a=1&b=two'));

    expect(result).toEqual({
      values: { a: '1', b: 'two' },
      missing: [],
    });
  });
});
