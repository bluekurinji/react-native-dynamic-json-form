import type { FieldErrors, ResolverOptions } from 'react-hook-form';
import { parseSchema } from '../../src/core/parseSchema';
import type { JSONSchema, MappedErrors } from '../../src/core/types';
import { createValidator } from '../../src/core/validate';
import {
  cleanValues,
  createSchemaResolver,
  fromHookErrors,
  INVALID_SCHEMA_MESSAGE,
  pruneValues,
  toHookErrors,
} from '../../src/react/resolver';

const schema: JSONSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  type: 'object',
  required: ['from'],
  minProperties: 2,
  properties: {
    from: { type: 'string', pattern: '^[A-Z]{3}$' },
    passengers: { type: 'integer', minimum: 1 },
    address: { type: 'object', properties: { city: { type: 'string', minLength: 2 } } },
  },
};
const parsed = parseSchema(schema, { from: { 'ui:errorMessages': { pattern: 'Use 3 capitals' } } });
const options = {} as ResolverOptions<Record<string, unknown>>;

describe('createSchemaResolver', () => {
  it('gives a root error, not a throw, when Ajv cannot compile the schema', async () => {
    const warn = jest.spyOn(globalThis.console, 'warn').mockImplementation(() => undefined);
    const bad: JSONSchema = {
      type: 'object',
      properties: { secret: { type: 'not-a-type' as never } },
    };
    const resolver = createSchemaResolver({ fields: [], validationSchema: bad });
    const result = await resolver({ secret: 'hunter2' }, undefined, options);
    expect(result.values).toEqual({});
    const root = (result.errors as { root?: { message?: string; type?: string } }).root;
    expect(root?.type).toBe('schema');
    expect(root?.message).toBe(INVALID_SCHEMA_MESSAGE);
    await resolver({ secret: 'hunter2' }, undefined, options);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).not.toContain('hunter2');
    warn.mockRestore();
  });

  it('accepts a 2020-12 schema and returns cleaned values when valid', async () => {
    const resolver = createSchemaResolver(parsed);
    const result = await resolver(
      { from: 'YYC', passengers: 2, address: { city: undefined }, extra: undefined },
      undefined,
      options,
    );
    // The optional address was left empty, so it is not submitted (see pruneValues).
    expect(result).toEqual({ values: { from: 'YYC', passengers: 2 }, errors: {} });
  });

  it('nests errors and uses ui:errorMessages', async () => {
    const resolver = createSchemaResolver(parsed);
    const result = await resolver(
      { from: 'yy', passengers: 0, address: { city: 'X' } },
      undefined,
      options,
    );
    expect(result.values).toEqual({});
    expect(result.errors).toEqual({
      from: { type: 'pattern', message: 'Use 3 capitals', params: { pattern: '^[A-Z]{3}$' } },
      passengers: {
        type: 'minimum',
        message: 'Must be 1 or more.',
        params: { comparison: '>=', limit: 1 },
      },
      address: {
        city: {
          type: 'minLength',
          message: 'Must be at least 2 characters.',
          params: { limit: 2 },
        },
      },
    });
  });

  it('uses translateError for keywords without a custom message', async () => {
    const resolver = createSchemaResolver({
      ...parsed,
      translateError: ({ keyword }) => (keyword === 'required' ? 'Obligatoire' : undefined),
    });
    const result = await resolver({ passengers: 1 }, undefined, options);
    expect(result.errors.from?.message).toBe('Obligatoire');
  });

  it('puts errors for no rendered field in errors.root', async () => {
    const resolver = createSchemaResolver(parsed);
    const result = await resolver({ from: 'YYC' }, undefined, options);
    expect(result.errors.root).toEqual({
      type: 'minProperties',
      message: 'This value is not valid.',
      formErrors: [expect.objectContaining({ keyword: 'minProperties' })],
    });
  });

  it('uses the given validator and compiles once', async () => {
    const validator = createValidator();
    const compile = jest.spyOn(validator.ajv, 'compile');
    const resolver = createSchemaResolver({ ...parsed, validator });
    await resolver({ from: 'YYC', passengers: 1 }, undefined, options);
    await resolver({ from: 'YYZ', passengers: 2 }, undefined, options);
    expect(compile).toHaveBeenCalledTimes(1);
  });
});

describe('toHookErrors and fromHookErrors', () => {
  const mapped: MappedErrors = {
    fields: {
      from: { keyword: 'pattern', message: 'Bad', params: { pattern: 'x' } },
      'address.city': { keyword: 'minLength', message: 'Short', params: { limit: 2 } },
    },
    form: [
      { keyword: 'minProperties', message: 'One', params: {} },
      { keyword: 'maxProperties', message: 'Two', params: {} },
    ],
  };

  it('round-trips', () => {
    const hook = toHookErrors(mapped);
    expect(hook.root?.message).toBe('One\nTwo');
    expect(fromHookErrors(hook, [{ name: 'from' }, { name: 'address.city' }])).toEqual(mapped);
  });

  it('leaves out form errors when there are none', () => {
    expect(toHookErrors({ fields: {}, form: [] })).toEqual({});
  });

  it('reads errors set by other means', () => {
    const errors = {
      from: { type: 'manual', message: 'Taken' },
      other: { message: 7 },
      address: 'not an object',
      root: { type: 'server', message: 'Try later' },
    } as unknown as FieldErrors;
    expect(
      fromHookErrors(errors, [{ name: 'from' }, { name: 'other' }, { name: 'address.city' }]),
    ).toEqual({
      fields: { from: { keyword: 'manual', message: 'Taken', params: {} } },
      form: [{ keyword: 'server', message: 'Try later', params: {} }],
    });
    expect(
      fromHookErrors({ from: { message: 'No type' } } as unknown as FieldErrors, [{ name: 'from' }])
        .fields.from?.keyword,
    ).toBe('custom');
  });
});

describe('cleanValues', () => {
  it('drops undefined deeply, in objects and arrays, without changing the input', () => {
    const input = { a: undefined, b: [1, undefined, { c: undefined, d: 2 }], e: { f: undefined } };
    expect(cleanValues(input)).toEqual({ b: [1, { d: 2 }], e: {} });
    expect(input.a).toBeUndefined();
    expect('a' in input).toBe(true);
  });
});

describe('pruneValues', () => {
  const address: JSONSchema = {
    type: 'object',
    required: ['city'],
    properties: { city: { type: 'string' }, geo: { type: 'object', properties: {} } },
  };
  const shape: JSONSchema = {
    type: 'object',
    $defs: { address },
    required: ['home'],
    additionalProperties: false,
    patternProperties: { '^x-': { type: 'string' } },
    properties: {
      home: { $ref: '#/$defs/address' },
      work: { $ref: '#/$defs/address' },
      note: { type: 'string' },
      loop: { $ref: '#/properties/loop' },
      lost: { $ref: '#/$defs/missing' },
    },
  };

  it('drops empty optional objects but keeps required ones, through $ref', () => {
    expect(pruneValues({ home: {}, work: { geo: {} } }, shape)).toEqual({ home: {} });
    expect(pruneValues({ home: { city: 'Banff', geo: {} } }, shape)).toEqual({
      home: { city: 'Banff' },
    });
  });

  it('drops keys that additionalProperties: false forbids, keeping patternProperties', () => {
    expect(pruneValues({ note: 'hi', legacyId: 7, 'x-trace': 'a' }, shape)).toEqual({
      note: 'hi',
      'x-trace': 'a',
    });
  });

  it('keeps extra keys when the schema allows them', () => {
    expect(pruneValues({ legacyId: 7 }, { type: 'object' })).toEqual({ legacyId: 7 });
  });

  it('leaves values under circular or unresolved $refs as they are', () => {
    expect(pruneValues({ loop: { a: 1 }, lost: { b: 2 } }, shape)).toEqual({
      loop: { a: 1 },
      lost: { b: 2 },
    });
  });

  it('ignores an invalid patternProperties regex instead of throwing', () => {
    const schema: JSONSchema = {
      type: 'object',
      additionalProperties: false,
      patternProperties: { '[': {} },
    };
    expect(pruneValues({ extra: 1 }, schema)).toEqual({});
  });

  it('leaves non-object values alone', () => {
    expect(pruneValues({ home: 'text', note: 'x' }, shape)).toEqual({ home: 'text', note: 'x' });
  });
});

describe('createSchemaResolver: values the form does not show', () => {
  const form: JSONSchema = {
    type: 'object',
    properties: {
      name: { type: 'string' },
      passport: { type: 'string', format: 'binary' },
      address: {
        type: 'object',
        properties: {
          city: { type: 'string' },
          proof: { type: 'string', format: 'binary' },
        },
      },
    },
  };
  const parsedForm = parseSchema(form, {}, { warn: false });

  it('lists the skipped fields, with their full path', () => {
    expect(parsedForm.skippedPaths).toEqual([['passport'], ['address', 'proof']]);
  });

  it('does not submit values for skipped fields, which no rule has checked', async () => {
    const resolver = createSchemaResolver(parsedForm);
    const result = await resolver(
      { name: 'Ada', passport: 'x'.repeat(50), address: { city: 'Rome', proof: '<script>' } },
      undefined,
      options,
    );
    expect(result).toEqual({ values: { name: 'Ada', address: { city: 'Rome' } }, errors: {} });
  });

  it('keeps extra keys by default', async () => {
    const resolver = createSchemaResolver(parsedForm);
    const result = await resolver({ name: 'Ada', admin: true }, undefined, options);
    expect(result.values).toEqual({ name: 'Ada', admin: true });
  });

  it('drops keys that are not fields when stripUnknownFields is on', async () => {
    const resolver = createSchemaResolver({ ...parsedForm, stripUnknownFields: true });
    const result = await resolver(
      { name: 'Ada', admin: true, address: { city: 'Rome', role: 'root' }, 'a.b': 1 },
      undefined,
      options,
    );
    expect(result).toEqual({ values: { name: 'Ada', address: { city: 'Rome' } }, errors: {} });
  });

  it('keeps a field whose value is an object or list', async () => {
    const tagged = parseSchema(
      { type: 'object', properties: { tags: { type: 'array', items: { enum: ['a', 'b'] } } } },
      {},
      { warn: false },
    );
    const resolver = createSchemaResolver({ ...tagged, stripUnknownFields: true });
    const result = await resolver({ tags: ['a'], other: 1 }, undefined, options);
    expect(result.values).toEqual({ tags: ['a'] });
  });
});
