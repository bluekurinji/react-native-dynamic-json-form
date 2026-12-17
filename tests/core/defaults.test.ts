import { getDefaultValues } from '../../src/core/defaults';
import type { JSONSchema } from '../../src/core/types';
import { cloneJson } from '../../src/core/utils';

describe('getDefaultValues', () => {
  const schema: JSONSchema = {
    type: 'object',
    properties: {
      from: { type: 'string' },
      passengers: { type: 'integer', default: 1 },
      cabin: { type: 'string', default: 'economy' },
      tags: { type: 'array', items: { enum: ['a', 'b'] }, default: ['a'] },
      address: {
        type: 'object',
        properties: {
          city: { type: 'string', default: 'Calgary' },
          country: { type: 'string', default: 'CA' },
        },
      },
    },
  };

  it('collects schema defaults, including nested ones', () => {
    expect(getDefaultValues(schema)).toEqual({
      passengers: 1,
      cabin: 'economy',
      tags: ['a'],
      address: { city: 'Calgary', country: 'CA' },
    });
  });

  it('puts formData on top, deeply, and keeps unknown keys', () => {
    expect(
      getDefaultValues(schema, {
        cabin: 'business',
        tags: ['b'],
        address: { city: 'Banff' },
        extra: { kept: true },
      }),
    ).toEqual({
      passengers: 1,
      cabin: 'business',
      tags: ['b'],
      address: { city: 'Banff', country: 'CA' },
      extra: { kept: true },
    });
  });

  it('treats undefined in formData as not set, but keeps null', () => {
    expect(getDefaultValues(schema, { passengers: undefined, cabin: null })).toMatchObject({
      passengers: 1,
      cabin: null,
    });
  });

  it('replaces a default object with a formData value of another type', () => {
    expect(getDefaultValues(schema, { address: 'unknown' }).address).toBe('unknown');
  });

  it("lets an object's own default beat its properties' defaults", () => {
    expect(
      getDefaultValues({
        type: 'object',
        properties: {
          address: {
            type: 'object',
            default: { city: 'Banff' },
            properties: {
              city: { type: 'string', default: 'Calgary' },
              country: { type: 'string', default: 'CA' },
            },
          },
        },
      }),
    ).toEqual({ address: { city: 'Banff', country: 'CA' } });
  });

  it('ignores a non-object default on an object schema', () => {
    expect(
      getDefaultValues({
        type: 'object',
        default: 5,
        properties: { a: { type: 'string', default: 'x' } },
      }),
    ).toEqual({ a: 'x' });
  });

  it('leaves out empty objects', () => {
    expect(
      getDefaultValues({
        type: 'object',
        properties: { group: { type: 'object', properties: { a: { type: 'string' } } } },
      }),
    ).toEqual({});
  });

  it('follows local references', () => {
    expect(
      getDefaultValues({
        type: 'object',
        $defs: {
          count: { type: 'integer', default: 2 },
          address: { type: 'object', properties: { country: { $ref: '#/$defs/country' } } },
          country: { type: 'string', default: 'CA' },
        },
        properties: {
          adults: { $ref: '#/$defs/count' },
          children: { $ref: '#/$defs/count', default: 0 },
          home: { $ref: '#/$defs/address' },
        },
      }),
    ).toEqual({ adults: 2, children: 0, home: { country: 'CA' } });
  });

  it('uses only sibling keywords for remote, missing and circular references', () => {
    expect(
      getDefaultValues({
        type: 'object',
        $defs: {
          person: {
            type: 'object',
            properties: {
              name: { type: 'string', default: 'Sam' },
              parent: { $ref: '#/$defs/person' },
            },
          },
        },
        properties: {
          remote: { $ref: 'https://x.test/a.json', default: 'r' },
          missing: { $ref: '#/$defs/missing' },
          me: { $ref: '#/$defs/person' },
        },
      }),
    ).toEqual({ remote: 'r', me: { name: 'Sam' } });
  });

  it('skips property schemas that are not objects', () => {
    expect(
      getDefaultValues({
        type: 'object',
        properties: { any: true as unknown as JSONSchema, a: { default: 1 } },
      }),
    ).toEqual({ a: 1 });
  });

  it('returns an empty object for a non-object schema or root default', () => {
    expect(getDefaultValues(null as unknown as JSONSchema)).toEqual({});
    expect(getDefaultValues({ type: 'string', default: 'x' })).toEqual({});
  });

  it('ignores formData that is not an object', () => {
    expect(getDefaultValues(schema, 'nope')).toEqual(getDefaultValues(schema));
    expect(getDefaultValues(schema, null)).toEqual(getDefaultValues(schema));
  });

  it('never changes or shares its inputs', () => {
    const schemaCopy = cloneJson(schema);
    const formData = { address: { city: 'Banff' }, list: [1] };
    const formDataCopy = cloneJson(formData);
    const values = getDefaultValues(schema, formData);
    expect(schema).toEqual(schemaCopy);
    expect(formData).toEqual(formDataCopy);
    expect(values.tags).not.toBe(schema.properties?.tags?.default);
    expect(values.list).not.toBe(formData.list);
    (values.address as Record<string, unknown>).city = 'changed';
    expect(formData.address.city).toBe('Banff');
  });
});
