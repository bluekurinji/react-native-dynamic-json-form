import {
  getOptions,
  orderKeys,
  parseSchema,
  WARNING_PREFIX,
  type ParseOptions,
} from '../../src/core/parseSchema';
import { MAX_TEXT_LENGTH } from '../../src/core/schemaSafety';
import type { JSONSchema, UiSchema, UnsupportedFeature } from '../../src/core/types';
import { cloneJson } from '../../src/core/utils';
import { validate } from '../../src/core/validate';

/** Parses with console.warn silenced, and returns what was warned. */
function parse(schema: JSONSchema, uiSchema?: UiSchema, options?: ParseOptions) {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  const result = parseSchema(schema, uiSchema, options);
  const warnings = warn.mock.calls.map((call) => String(call[0]));
  return { ...result, warnings };
}

const names = (schema: JSONSchema, uiSchema?: UiSchema) =>
  parse(schema, uiSchema).fields.map((f) => f.name);

describe('root $ref', () => {
  it('keeps the root $defs so nested refs still validate', () => {
    const { validationSchema } = parse({
      $ref: '#/$defs/Form',
      $defs: {
        Form: { type: 'object', properties: { color: { $ref: '#/$defs/Color' } } },
        Color: { type: 'string', enum: ['red', 'blue'] },
      },
    });
    expect(validate(validationSchema, { color: 'red' }).valid).toBe(true);
    expect(validate(validationSchema, { color: 'green' }).valid).toBe(false);
  });
});

const flightSchema: JSONSchema = {
  type: 'object',
  required: ['from', 'date'],
  properties: {
    from: { type: 'string', title: 'From', pattern: '^[A-Z]{3}$', maxLength: 3 },
    date: { type: 'string', title: 'Date', format: 'date' },
    passengers: { type: 'integer', title: 'Passengers', minimum: 1, maximum: 9, default: 1 },
    cabin: {
      type: 'string',
      title: 'Cabin',
      oneOf: [
        { const: 'economy', title: 'Economy' },
        { const: 'business', title: 'Business' },
      ],
    },
  },
};

const flightUi: UiSchema = {
  'ui:order': ['from', 'date', 'passengers', 'cabin'],
  from: {
    'ui:placeholder': 'YYC',
    'ui:help': 'Airport code',
    'ui:errorMessages': { pattern: 'Use a 3-letter airport code' },
  },
  cabin: { 'ui:widget': 'radio' },
};

describe('parseSchema: the example from the requirements', () => {
  it('describes every field in order with its settings', () => {
    const { fields, unsupported, warnings } = parse(flightSchema, flightUi);
    expect(unsupported).toEqual([]);
    expect(warnings).toEqual([]);
    expect(fields.map((f) => f.name)).toEqual(['from', 'date', 'passengers', 'cabin']);

    const [from, date, passengers, cabin] = fields;
    expect(from).toMatchObject({
      name: 'from',
      path: ['from'],
      schemaPath: '/properties/from',
      type: 'string',
      nullable: false,
      label: 'From',
      placeholder: 'YYC',
      help: 'Airport code',
      required: true,
      disabled: false,
      readonly: false,
      autofocus: false,
      groups: [],
    });
    expect(from?.ui['ui:errorMessages']).toEqual({ pattern: 'Use a 3-letter airport code' });
    expect(date).toMatchObject({ format: 'date', required: true });
    expect(passengers).toMatchObject({ type: 'integer', required: false });
    expect(passengers?.schema.default).toBe(1);
    expect(cabin?.options).toEqual([
      { value: 'economy', label: 'Economy' },
      { value: 'business', label: 'Business' },
    ]);
    expect(cabin?.ui['ui:widget']).toBe('radio');
  });

  it('renders fully from a schema alone', () => {
    const { fields } = parse(flightSchema);
    expect(fields).toHaveLength(4);
    expect(fields.every((f) => Object.keys(f.ui).length === 0)).toBe(true);
  });

  it('does not change its inputs', () => {
    const schema = cloneJson(flightSchema);
    const ui = cloneJson(flightUi);
    parse(schema, ui);
    expect(schema).toEqual(flightSchema);
    expect(ui).toEqual(flightUi);
  });
});

describe('parseSchema: field details', () => {
  it('takes the label from ui:title, then title, then the humanized key', () => {
    const { fields } = parse(
      {
        type: 'object',
        properties: {
          a: { type: 'string', title: 'Schema title' },
          b: { type: 'string', title: 'Schema title' },
          homeAirport: { type: 'string' },
        },
      },
      { a: { 'ui:title': 'UI title' } },
    );
    expect(fields.map((f) => f.label)).toEqual(['UI title', 'Schema title', 'Home airport']);
  });

  it('takes the description from ui:description, then the schema', () => {
    const { fields } = parse(
      {
        type: 'object',
        properties: {
          a: { type: 'string', description: 'from schema' },
          b: { type: 'string', description: 'from schema' },
          c: { type: 'string' },
        },
      },
      { a: { 'ui:description': 'from ui' } },
    );
    expect(fields.map((f) => f.description)).toEqual(['from ui', 'from schema', undefined]);
  });

  it('reads disabled, readonly and autofocus, including the schema readOnly', () => {
    const { fields } = parse(
      {
        type: 'object',
        properties: {
          a: { type: 'string' },
          b: { type: 'string', readOnly: true },
        },
      },
      { a: { 'ui:disabled': true, 'ui:readonly': true, 'ui:autofocus': true } },
    );
    expect(fields[0]).toMatchObject({ disabled: true, readonly: true, autofocus: true });
    expect(fields[1]).toMatchObject({ disabled: false, readonly: true, autofocus: false });
  });

  it('ignores ui values of the wrong type', () => {
    const { fields } = parse(
      { type: 'object', properties: { a: { type: 'string', format: 5 as unknown as string } } },
      {
        a: {
          'ui:placeholder': 5,
          'ui:help': true,
          'ui:disabled': 'yes',
        } as unknown as UiSchema,
      },
    );
    expect(fields[0]?.placeholder).toBeUndefined();
    expect(fields[0]?.help).toBeUndefined();
    expect(fields[0]?.format).toBeUndefined();
    expect(fields[0]?.disabled).toBe(false);
  });

  it('ignores a uiSchema entry that is not an object', () => {
    const { fields } = parse(
      { type: 'object', properties: { a: { type: 'string' } } },
      { a: 'text' },
    );
    expect(fields[0]?.ui).toEqual({});
  });

  it('marks a field nullable when its type list includes null', () => {
    const { fields } = parse({
      type: 'object',
      properties: { a: { type: ['string', 'null'] }, b: { type: ['integer'] } },
    });
    expect(fields.map((f) => [f.type, f.nullable])).toEqual([
      ['string', true],
      ['integer', false],
    ]);
  });
});

describe('parseSchema: ui:order', () => {
  const schema: JSONSchema = {
    type: 'object',
    properties: { a: { type: 'string' }, b: { type: 'string' }, c: { type: 'string' } },
  };

  it('keeps declaration order without ui:order', () => {
    expect(names(schema)).toEqual(['a', 'b', 'c']);
  });

  it('puts listed fields first and the rest after them', () => {
    expect(names(schema, { 'ui:order': ['c'] })).toEqual(['c', 'a', 'b']);
  });

  it('puts unlisted fields where * is', () => {
    expect(names(schema, { 'ui:order': ['c', '*', 'a'] })).toEqual(['c', 'b', 'a']);
  });

  it('orders nested objects by their own ui:order', () => {
    expect(
      names(
        {
          type: 'object',
          properties: {
            address: {
              type: 'object',
              properties: { street: { type: 'string' }, city: { type: 'string' } },
            },
          },
        },
        { address: { 'ui:order': ['city', 'street'] } },
      ),
    ).toEqual(['address.city', 'address.street']);
  });
});

describe('orderKeys', () => {
  it('ignores unknown names, repeats and non-strings', () => {
    expect(orderKeys(['a', 'b'], ['x', 'b', 'b', 3, '*', '*'])).toEqual(['b', 'a']);
  });

  it('ignores a ui:order that is not an array', () => {
    expect(orderKeys(['a', 'b'], 'b')).toEqual(['a', 'b']);
  });
});

describe('getOptions', () => {
  it('reads enum values as options', () => {
    expect(getOptions({ enum: ['a', 1, true, null] })).toEqual([
      { value: 'a', label: 'a' },
      { value: 1, label: '1' },
      { value: true, label: 'true' },
      { value: null, label: 'null' },
    ]);
  });

  it('reads a oneOf or anyOf of consts, with titles as labels', () => {
    expect(getOptions({ oneOf: [{ const: 'e', title: 'Economy' }, { const: 'b' }] })).toEqual([
      { value: 'e', label: 'Economy' },
      { value: 'b', label: 'b' },
    ]);
    expect(getOptions({ anyOf: [{ const: 1 }] })).toEqual([{ value: 1, label: '1' }]);
  });

  it('labels an empty-string value "(empty)" so it can be seen and tapped', () => {
    expect(getOptions({ enum: ['', 'red'] })).toEqual([
      { value: '', label: '(empty)' },
      { value: 'red', label: 'red' },
    ]);
    expect(getOptions({ oneOf: [{ const: '' }, { const: '', title: 'None' }] })).toEqual([
      { value: '', label: '(empty)' },
      { value: '', label: 'None' },
    ]);
  });

  it('prefers enum over oneOf', () => {
    expect(getOptions({ enum: ['x'], oneOf: [{ const: 'y' }] })).toEqual([
      { value: 'x', label: 'x' },
    ]);
  });

  it('returns undefined when there is no usable list', () => {
    expect(getOptions({})).toBeUndefined();
    expect(getOptions({ enum: [] })).toBeUndefined();
    expect(getOptions({ enum: [{ a: 1 }] })).toBeUndefined();
    expect(getOptions({ oneOf: [] })).toBeUndefined();
    expect(getOptions({ oneOf: [{ const: 'a' }, { pattern: '^b' }] })).toBeUndefined();
    expect(getOptions({ oneOf: [{ const: [1] }] })).toBeUndefined();
    expect(getOptions({ oneOf: [true as unknown as JSONSchema] })).toBeUndefined();
  });
});

describe('parseSchema: types', () => {
  it('infers the type from enum or oneOf values when type is missing', () => {
    const { fields } = parse({
      type: 'object',
      properties: {
        s: { enum: ['a', 'b'] },
        n: { enum: [1, 2.5] },
        b: { oneOf: [{ const: true }, { const: false }] },
        nullable: { enum: ['a', null] },
      },
    });
    expect(fields.map((f) => [f.name, f.type, f.nullable])).toEqual([
      ['s', 'string', false],
      ['n', 'number', false],
      ['b', 'boolean', false],
      ['nullable', 'string', true],
    ]);
  });

  it('treats a schema with properties but no type as an object', () => {
    expect(names({ properties: { group: { properties: { a: { type: 'string' } } } } })).toEqual([
      'group.a',
    ]);
  });

  it.each<[string, JSONSchema, UnsupportedFeature['kind']]>([
    ['no type and nothing to infer from', {}, 'unknown-type'],
    ['enum values of mixed types', { enum: ['a', 1] }, 'unknown-type'],
    ['enum of nulls only', { enum: [null] }, 'unknown-type'],
    ['an unknown type name', { type: 'date' as 'string' }, 'unknown-type'],
    ['a type that is not a string', { type: 5 as unknown as 'string' }, 'unknown-type'],
    ['type null', { type: 'null' }, 'null-type'],
    ['type [null]', { type: ['null'] }, 'null-type'],
    ['two non-null types', { type: ['string', 'number', 'null'] }, 'multiple-types'],
  ])('skips a field with %s', (_label, fieldSchema, kind) => {
    const { fields, unsupported } = parse({
      type: 'object',
      properties: { bad: fieldSchema, ok: { type: 'string' } },
    });
    expect(fields.map((f) => f.name)).toEqual(['ok']);
    expect(unsupported).toEqual([
      expect.objectContaining({
        kind,
        action: 'skipped-field',
        field: 'bad',
        schemaPath: '/properties/bad',
      }),
    ]);
  });

  it('skips a property whose schema is a boolean', () => {
    const { fields, unsupported } = parse({
      type: 'object',
      properties: { any: true as unknown as JSONSchema, ok: { type: 'string' } },
    });
    expect(fields.map((f) => f.name)).toEqual(['ok']);
    expect(unsupported[0]).toMatchObject({ kind: 'unknown-type', field: 'any' });
  });

  it('lists the types in the multiple-types message', () => {
    const { warnings } = parse({
      type: 'object',
      properties: { bad: { type: ['string', 'number'] } },
    });
    expect(warnings[0]).toContain('more than one type (string, number)');
  });
});

describe('parseSchema: nested objects', () => {
  const schema: JSONSchema = {
    type: 'object',
    required: ['address'],
    properties: {
      name: { type: 'string' },
      address: {
        type: 'object',
        title: 'Home address',
        required: ['city'],
        properties: {
          city: { type: 'string' },
          geo: {
            type: 'object',
            properties: { lat: { type: 'number' } },
          },
        },
      },
    },
  };

  it('flattens nested fields with dotted names, paths and group labels', () => {
    const { fields } = parse(schema, { address: { city: { 'ui:placeholder': 'Calgary' } } });
    expect(fields.map((f) => [f.name, f.path, f.groups, f.required])).toEqual([
      ['name', ['name'], [], false],
      ['address.city', ['address', 'city'], ['Home address'], true],
      ['address.geo.lat', ['address', 'geo', 'lat'], ['Home address', 'Geo'], false],
    ]);
    expect(fields[1]?.schemaPath).toBe('/properties/address/properties/city');
    expect(fields[1]?.placeholder).toBe('Calgary');
  });

  it('takes the group label from ui:title first', () => {
    const { fields } = parse(schema, { address: { 'ui:title': 'Where you live' } });
    expect(fields[1]?.groups).toEqual(['Where you live']);
  });

  it('skips a nested object with no listed properties', () => {
    const { fields, unsupported } = parse({
      type: 'object',
      properties: { meta: { type: 'object' }, ok: { type: 'string' } },
    });
    expect(fields.map((f) => f.name)).toEqual(['ok']);
    expect(unsupported[0]).toMatchObject({ kind: 'additional-properties', field: 'meta' });
  });
});

describe('parseSchema: arrays', () => {
  it('makes an array of choices a single field with options', () => {
    const { fields, unsupported } = parse({
      type: 'object',
      $defs: { color: { enum: ['red', 'green'] } },
      properties: {
        tags: { type: 'array', items: { type: 'string', enum: ['a', 'b'] }, minItems: 1 },
        sizes: { type: 'array', items: { oneOf: [{ const: 's', title: 'Small' }] } },
        colors: { type: 'array', items: { $ref: '#/$defs/color' } },
      },
    });
    expect(unsupported).toEqual([]);
    expect(fields.map((f) => [f.name, f.type, f.options?.map((o) => o.label)])).toEqual([
      ['tags', 'array', ['a', 'b']],
      ['sizes', 'array', ['Small']],
      ['colors', 'array', ['red', 'green']],
    ]);
  });

  it.each<[string, JSONSchema, UnsupportedFeature['kind']]>([
    ['no items', { type: 'array' }, 'array-items'],
    ['tuple items', { type: 'array', prefixItems: [{ type: 'string' }] }, 'array-items'],
    ['free text items', { type: 'array', items: { type: 'string' } }, 'array-items'],
    ['nested arrays', { type: 'array', items: { type: 'array' } }, 'array-items'],
    [
      'object items',
      { type: 'array', items: { type: 'object', properties: { a: { type: 'string' } } } },
      'object-in-array',
    ],
    [
      'object items without type',
      { type: 'array', items: { properties: { a: { type: 'string' } } } },
      'object-in-array',
    ],
    ['remote items', { type: 'array', items: { $ref: 'https://x.test/item.json' } }, 'remote-ref'],
  ])('skips an array with %s', (_label, fieldSchema, kind) => {
    const { fields, unsupported } = parse({
      type: 'object',
      properties: { list: fieldSchema, ok: { type: 'string' } },
    });
    expect(fields.map((f) => f.name)).toEqual(['ok']);
    expect(unsupported).toEqual([expect.objectContaining({ kind, field: 'list' })]);
  });
});

describe('parseSchema: $ref', () => {
  it('resolves local references, with sibling keywords taking priority', () => {
    const { fields, unsupported } = parse({
      type: 'object',
      $defs: {
        airport: { type: 'string', title: 'Airport', pattern: '^[A-Z]{3}$' },
        origin: { $ref: '#/$defs/airport', title: 'Origin' },
      },
      properties: {
        from: { $ref: '#/$defs/airport', title: 'From' },
        to: { $ref: '#/$defs/airport' },
        via: { $ref: '#/$defs/origin' },
      },
    });
    expect(unsupported).toEqual([]);
    expect(fields.map((f) => f.label)).toEqual(['From', 'Airport', 'Origin']);
    expect(fields[0]?.schema).toEqual({ type: 'string', title: 'From', pattern: '^[A-Z]{3}$' });
  });

  it('resolves a nested object through a reference', () => {
    expect(
      names({
        type: 'object',
        $defs: { address: { type: 'object', properties: { city: { type: 'string' } } } },
        properties: { home: { $ref: '#/$defs/address' }, work: { $ref: '#/$defs/address' } },
      }),
    ).toEqual(['home.city', 'work.city']);
  });

  it('resolves a root that is a reference', () => {
    const { fields, validationSchema } = parse({
      $ref: '#/$defs/form',
      $defs: { form: { type: 'object', properties: { a: { type: 'string' } } } },
    });
    expect(fields.map((f) => f.name)).toEqual(['a']);
    expect(validationSchema.$defs).toBeDefined();
  });

  it.each<[string, string, UnsupportedFeature['kind'], string]>([
    ['remote', 'https://example.com/a.json', 'remote-ref', 'remote $ref'],
    ['missing', '#/$defs/missing', 'unresolved-ref', 'could not be resolved'],
    ['anchor', '#anchor', 'unresolved-ref', 'could not be resolved'],
  ])('skips a field with a %s reference', (_label, ref, kind, text) => {
    const { fields, unsupported, warnings } = parse({
      type: 'object',
      properties: { bad: { $ref: ref }, ok: { type: 'string' } },
    });
    expect(fields.map((f) => f.name)).toEqual(['ok']);
    expect(unsupported[0]).toMatchObject({ kind, field: 'bad' });
    expect(warnings[0]).toContain(text);
  });

  it('stops at a circular reference', () => {
    const { fields, unsupported } = parse({
      type: 'object',
      $defs: {
        person: {
          type: 'object',
          properties: { name: { type: 'string' }, parent: { $ref: '#/$defs/person' } },
        },
      },
      properties: { me: { $ref: '#/$defs/person' } },
    });
    expect(fields.map((f) => f.name)).toEqual(['me.name']);
    expect(unsupported).toEqual([
      expect.objectContaining({ kind: 'circular-ref', field: 'me.parent' }),
    ]);
  });
});

describe('parseSchema: other skipped fields', () => {
  it.each<[string, JSONSchema]>([
    ['contentEncoding', { type: 'string', contentEncoding: 'base64' }],
    ['contentMediaType', { type: 'string', contentMediaType: 'image/png' }],
    ['format data-url', { type: 'string', format: 'data-url' }],
    ['format binary', { type: 'string', format: 'binary' }],
  ])('skips a file upload marked by %s', (_label, fieldSchema) => {
    const { fields, unsupported } = parse({
      type: 'object',
      properties: { file: fieldSchema, ok: { type: 'string' } },
    });
    expect(fields.map((f) => f.name)).toEqual(['ok']);
    expect(unsupported[0]).toMatchObject({ kind: 'file-upload', field: 'file' });
  });

  it.each(['a.b', ''])('skips a property named %p', (key) => {
    const { fields, unsupported } = parse({
      type: 'object',
      properties: { [key]: { type: 'string' }, ok: { type: 'string' } },
    });
    expect(fields.map((f) => f.name)).toEqual(['ok']);
    expect(unsupported[0]).toMatchObject({ kind: 'invalid-name', field: key });
  });
});

describe('parseSchema: ignored keywords keep the fields', () => {
  it('ignores if/then/else and still renders every property', () => {
    const { fields, unsupported, validationSchema } = parse({
      type: 'object',
      properties: { country: { type: 'string' }, state: { type: 'string' } },
      if: { properties: { country: { const: 'US' } } },
      then: { required: ['state'] },
      else: { properties: { postcode: { type: 'string' } } },
    });
    expect(fields.map((f) => f.name)).toEqual(['country', 'state']);
    expect(unsupported).toEqual([
      {
        kind: 'conditional',
        action: 'ignored-keyword',
        schemaPath: '',
        message: 'Ignored if/then/else at /: conditional fields are not supported yet.',
      },
    ]);
    expect(validationSchema).not.toHaveProperty('if');
    expect(validationSchema).not.toHaveProperty('then');
    expect(validationSchema).not.toHaveProperty('else');
  });

  it.each([['then'], ['else']])('reports a %s without an if', (keyword) => {
    const { unsupported } = parse({
      type: 'object',
      properties: { a: { type: 'string' } },
      [keyword]: { required: ['a'] },
    });
    expect(unsupported[0]?.kind).toBe('conditional');
  });

  it('reports conditionals inside a nested object at its path', () => {
    const { unsupported, validationSchema } = parse({
      type: 'object',
      properties: {
        address: {
          type: 'object',
          properties: { city: { type: 'string' } },
          if: { required: ['city'] },
          then: { required: ['city'] },
        },
      },
    });
    expect(unsupported[0]).toMatchObject({
      kind: 'conditional',
      schemaPath: '/properties/address',
    });
    expect(validationSchema.properties?.address).not.toHaveProperty('if');
  });

  it('ignores dependentSchemas', () => {
    const { fields, unsupported, validationSchema } = parse({
      type: 'object',
      properties: { card: { type: 'string' }, billing: { type: 'string' } },
      dependentSchemas: { card: { required: ['billing'] } },
    });
    expect(fields).toHaveLength(2);
    expect(unsupported[0]).toMatchObject({
      kind: 'dependent-schemas',
      action: 'ignored-keyword',
      schemaPath: '/dependentSchemas',
    });
    expect(validationSchema).not.toHaveProperty('dependentSchemas');
  });

  it.each<[string, JSONSchema]>([
    ['an additionalProperties schema', { additionalProperties: { type: 'string' } }],
    ['patternProperties', { patternProperties: { '^x-': { type: 'string' } } }],
  ])('reports %s and keeps it for validation', (_label, extra) => {
    const schema: JSONSchema = {
      type: 'object',
      properties: { a: { type: 'string' } },
      ...extra,
    };
    const { fields, unsupported, validationSchema } = parse(schema);
    expect(fields).toHaveLength(1);
    expect(unsupported[0]).toMatchObject({
      kind: 'additional-properties',
      action: 'ignored-keyword',
    });
    expect(validationSchema).toMatchObject(extra);
  });

  it('does not report additionalProperties: false or true', () => {
    expect(
      parse({ type: 'object', properties: {}, additionalProperties: false }).unsupported,
    ).toEqual([]);
    expect(
      parse({ type: 'object', properties: {}, additionalProperties: true }).unsupported,
    ).toEqual([]);
  });
});

describe('parseSchema: the root', () => {
  it.each<[string, unknown]>([
    ['a string schema', { type: 'string' }],
    ['an array schema', { type: 'array', items: { enum: ['a'] } }],
    ['a schema with no type', {}],
    ['null', null],
  ])('skips the whole form for %s', (_label, schema) => {
    const { fields, unsupported, validationSchema } = parse(schema as JSONSchema);
    expect(fields).toEqual([]);
    expect(validationSchema).toEqual({});
    expect(unsupported).toEqual([
      {
        kind: 'root-not-object',
        action: 'skipped-field',
        schemaPath: '',
        message: 'Skipped the whole form: the root schema must be an object with properties.',
      },
    ]);
  });

  it('skips the whole form when the root reference is remote', () => {
    const { fields, unsupported, validationSchema } = parse({ $ref: 'https://x.test/f.json' });
    expect(fields).toEqual([]);
    expect(validationSchema).toEqual({});
    expect(unsupported[0]).toMatchObject({
      kind: 'remote-ref',
      action: 'skipped-field',
      schemaPath: '',
      message: 'Skipped the whole form: remote $ref "https://x.test/f.json" is not supported.',
    });
    expect(unsupported[0]).not.toHaveProperty('field');
  });

  it('renders an empty form for an object with no properties', () => {
    const { fields, unsupported } = parse({ type: 'object' });
    expect(fields).toEqual([]);
    expect(unsupported).toEqual([]);
  });

  it.each([
    'https://json-schema.org/draft/2020-12/schema',
    'https://json-schema.org/draft/2020-12/schema#',
    'http://json-schema.org/draft/2020-12/schema',
  ])('accepts $schema %s silently', (uri) => {
    expect(parse({ $schema: uri, type: 'object' }).unsupported).toEqual([]);
  });

  it('reports another $schema version and reads it as 2020-12', () => {
    const { unsupported, validationSchema } = parse({
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'object',
      properties: { a: { type: 'string' } },
    });
    expect(unsupported[0]).toMatchObject({
      kind: 'schema-version',
      action: 'ignored-keyword',
      schemaPath: '/$schema',
    });
    expect(validationSchema).not.toHaveProperty('$schema');
  });
});

describe('parseSchema: validationSchema', () => {
  it('makes skipped fields accept anything and no longer required', () => {
    const schema: JSONSchema = {
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      $id: 'https://example.com/booking.json',
      type: 'object',
      required: ['passport', 'name'],
      additionalProperties: false,
      properties: {
        name: { type: 'string' },
        passport: { type: 'string', contentEncoding: 'base64' },
        address: {
          type: 'object',
          required: ['proof'],
          properties: {
            city: { type: 'string' },
            proof: { $ref: 'https://x.test/proof.json' },
          },
        },
      },
    };
    const original = cloneJson(schema);
    const { validationSchema } = parse(schema);
    expect(validationSchema).toEqual({
      type: 'object',
      required: ['name'],
      additionalProperties: false,
      properties: {
        name: { type: 'string', maxLength: MAX_TEXT_LENGTH },
        passport: {},
        address: {
          type: 'object',
          required: [],
          properties: { city: { type: 'string', maxLength: MAX_TEXT_LENGTH }, proof: {} },
        },
      },
    });
    expect(schema).toEqual(original);
  });

  it('does not add required when the object had none', () => {
    const { validationSchema } = parse({
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    });
    expect(validationSchema).not.toHaveProperty('required');
  });
});

describe('parseSchema: reporting', () => {
  const schema: JSONSchema = {
    type: 'object',
    properties: {
      a: { type: 'string' },
      file: { type: 'string', format: 'binary' },
    },
    if: { required: ['a'] },
    then: { required: ['a'] },
  };

  it('warns once per problem with the library prefix', () => {
    const { warnings } = parse(schema);
    expect(warnings).toEqual([
      `${WARNING_PREFIX} Ignored if/then/else at /: conditional fields are not supported yet.`,
      `${WARNING_PREFIX} Skipped field "file" (/properties/file): file upload is not supported yet.`,
    ]);
  });

  it('calls onUnsupported with each feature, in order', () => {
    const onUnsupported = jest.fn<undefined, [UnsupportedFeature]>();
    const { unsupported } = parse(schema, {}, { onUnsupported });
    expect(onUnsupported.mock.calls.map(([f]) => f)).toEqual(unsupported);
    expect(unsupported.map((f) => [f.kind, f.action])).toEqual([
      ['conditional', 'ignored-keyword'],
      ['file-upload', 'skipped-field'],
    ]);
    expect(unsupported[1]).toEqual({
      kind: 'file-upload',
      action: 'skipped-field',
      schemaPath: '/properties/file',
      field: 'file',
      message: 'Skipped field "file" (/properties/file): file upload is not supported yet.',
    });
  });

  it('stays silent with warn: false but still calls onUnsupported', () => {
    const onUnsupported = jest.fn();
    const { warnings, fields } = parse(schema, {}, { warn: false, onUnsupported });
    expect(warnings).toEqual([]);
    expect(onUnsupported).toHaveBeenCalledTimes(2);
    expect(fields.map((f) => f.name)).toEqual(['a']);
  });

  it('works without a callback', () => {
    expect(() => parse(schema)).not.toThrow();
  });
});
