import { applyConditions } from '../../src/core/conditions';
import { parseSchema } from '../../src/core/parseSchema';
import type { FieldDescriptor, JSONSchema } from '../../src/core/types';
import { removePath } from '../../src/core/utils';
import { createValidator, getSharedValidator } from '../../src/core/validate';

function parse(schema: JSONSchema) {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  const result = parseSchema(schema);
  warn.mockRestore();
  return result;
}

/** The names of the fields that apply to `values`. */
function shown(schema: JSONSchema, values: Record<string, unknown>) {
  const parsed = parse(schema);
  const applied = applyConditions(
    parsed.fields,
    values,
    parsed.validationSchema,
    getSharedValidator(),
  );
  return { names: applied.fields.map((f) => f.name), applied, parsed };
}

const addressSchema: JSONSchema = {
  type: 'object',
  properties: { country: { type: 'string', enum: ['US', 'CA'] } },
  if: { properties: { country: { const: 'US' } }, required: ['country'] },
  then: {
    properties: { state: { type: 'string' } },
    required: ['state'],
  },
  else: { properties: { province: { type: 'string' } } },
};

describe('parseSchema: if/then/else', () => {
  it('adds the fields of each branch, under the condition that selects it', () => {
    const { fields, unsupported, validationSchema } = parse(addressSchema);
    expect(fields.map((f) => f.name)).toEqual(['country', 'state', 'province']);
    expect(unsupported).toEqual([]);
    expect(fields[0]).not.toHaveProperty('when');
    expect(fields[1]?.when).toEqual([{ type: 'if', path: [], pointer: '/if', holds: true }]);
    expect(fields[2]?.when).toEqual([{ type: 'if', path: [], pointer: '/if', holds: false }]);
    expect(fields[1]?.required).toBe(true);
    expect(validationSchema).toMatchObject({ if: {}, then: {}, else: {} });
  });

  it('is enforced by validation: a bad value in the active branch is rejected', () => {
    const { validationSchema } = parse({
      ...addressSchema,
      then: { properties: { state: { type: 'string', maxLength: 2 } }, required: ['state'] },
    });
    const validator = getSharedValidator();
    expect(validator.validate(validationSchema, { country: 'US', state: 'NY' }).valid).toBe(true);
    expect(validator.validate(validationSchema, { country: 'US', state: 'New York' }).valid).toBe(
      false,
    );
    expect(validator.validate(validationSchema, { country: 'US' }).valid).toBe(false);
  });

  it('ignores a then or else when there is no if', () => {
    const { fields } = parse({
      type: 'object',
      properties: { a: { type: 'string' } },
      then: { properties: { b: { type: 'string' } } },
    });
    expect(fields.map((f) => f.name)).toEqual(['a']);
  });

  it('makes a base field required only while the branch applies', () => {
    const { fields } = parse({
      type: 'object',
      properties: { country: { type: 'string' }, state: { type: 'string' } },
      if: { required: ['country'] },
      then: { required: ['state'] },
    });
    expect(fields.map((f) => f.name)).toEqual(['country', 'state']);
    expect(fields[1]?.required).toBe(false);
    expect(fields[1]?.requiredWhen).toEqual([
      [{ type: 'if', path: [], pointer: '/if', holds: true }],
    ]);
    expect(fields[1]).not.toHaveProperty('when');
  });

  it('keeps one field when a branch repeats it to add rules', () => {
    const { fields, unsupported, validationSchema } = parse({
      type: 'object',
      properties: { country: { type: 'string' }, zip: { type: 'string' } },
      if: { required: ['country'] },
      then: { properties: { zip: { type: 'string', pattern: '^[0-9]{5}$' } }, required: ['zip'] },
    });
    expect(fields.map((f) => f.name)).toEqual(['country', 'zip']);
    expect(unsupported).toEqual([]);
    expect(fields[1]?.requiredWhen).toHaveLength(1);
    expect(getSharedValidator().validate(validationSchema, { country: 'US', zip: 'x' }).valid).toBe(
      false,
    );
  });

  it('keeps the first field and reports it when two branches add the same name', () => {
    const { fields, unsupported } = parse({
      type: 'object',
      properties: { country: { type: 'string' } },
      if: { required: ['country'] },
      then: { properties: { region: { type: 'string' } } },
      else: { properties: { region: { type: 'string', maxLength: 5 } } },
    });
    expect(fields.map((f) => f.name)).toEqual(['country', 'region']);
    expect(unsupported).toHaveLength(1);
    expect(unsupported[0]).toMatchObject({
      kind: 'conditional',
      action: 'skipped-field',
      field: 'region',
      schemaPath: '/else/properties/region',
    });
  });

  it('puts a nested object in a branch under the condition, with its group', () => {
    const { fields } = parse({
      type: 'object',
      properties: { shipping: { type: 'string', enum: ['post', 'pickup'] } },
      if: { properties: { shipping: { const: 'post' } }, required: ['shipping'] },
      then: {
        properties: {
          address: { type: 'object', properties: { city: { type: 'string' } } },
        },
      },
    });
    const city = fields.find((f) => f.name === 'address.city');
    expect(city?.groups).toEqual(['Address']);
    expect(city?.when).toHaveLength(1);
  });

  it('reads a conditional inside a nested object relative to that object', () => {
    const { fields, validationSchema } = parse({
      type: 'object',
      properties: {
        address: {
          type: 'object',
          properties: { country: { type: 'string' } },
          if: { required: ['country'] },
          then: { properties: { state: { type: 'string' } } },
        },
      },
    });
    const state = fields.find((f) => f.name === 'address.state');
    expect(state?.when).toEqual([
      { type: 'if', path: ['address'], pointer: '/properties/address/if', holds: true },
    ]);
    expect(validationSchema.properties?.address).toHaveProperty('if');
  });

  it('combines the conditions of branches inside branches', () => {
    const { fields } = parse({
      type: 'object',
      properties: { a: { type: 'string' } },
      if: { required: ['a'] },
      then: {
        properties: { b: { type: 'string' } },
        if: { required: ['b'] },
        then: { properties: { c: { type: 'string' } }, required: ['c'] },
      },
    });
    const c = fields.find((f) => f.name === 'c');
    expect(c?.when?.map((w) => (w.type === 'if' ? w.pointer : ''))).toEqual(['/if', '/then/if']);
    expect(c?.required).toBe(true);
  });

  it('gives a nested required the conditions of every level', () => {
    const { fields } = parse({
      type: 'object',
      properties: { a: { type: 'string' }, d: { type: 'string' } },
      if: { required: ['a'] },
      then: {
        if: { required: ['d'] },
        then: { required: ['d'] },
        properties: { b: { type: 'string' } },
        required: ['b'],
      },
    });
    const b = fields.find((f) => f.name === 'b');
    expect(b?.required).toBe(true);
    const d = fields.find((f) => f.name === 'd');
    expect(d?.requiredWhen).toEqual([
      [
        { type: 'if', path: [], pointer: '/if', holds: true },
        { type: 'if', path: [], pointer: '/then/if', holds: true },
      ],
    ]);
  });

  it('gives a field of a nested branch the conditions of every level when it is required there', () => {
    const { fields } = parse({
      type: 'object',
      properties: { a: { type: 'string' } },
      if: { required: ['a'] },
      then: {
        properties: { b: { type: 'string' } },
        if: { required: ['b'] },
        then: { required: ['b'] },
      },
    });
    const b = fields.find((f) => f.name === 'b');
    expect(b?.when).toHaveLength(1);
    expect(b?.requiredWhen).toEqual([
      [
        { type: 'if', path: [], pointer: '/if', holds: true },
        { type: 'if', path: [], pointer: '/then/if', holds: true },
      ],
    ]);
  });

  it('follows a $ref to a branch and keeps $defs usable', () => {
    const { fields, validationSchema, unsupported } = parse({
      type: 'object',
      properties: { a: { type: 'string' } },
      if: { required: ['a'] },
      then: { $ref: '#/$defs/more' },
      $defs: { more: { properties: { b: { $ref: '#/$defs/text' } } }, text: { type: 'string' } },
    });
    expect(unsupported).toEqual([]);
    expect(fields.map((f) => f.name)).toEqual(['a', 'b']);
    expect(validationSchema.then).toHaveProperty('properties');
  });

  it('reports a branch that cannot be followed and lets it accept anything', () => {
    const { fields, unsupported, validationSchema } = parse({
      type: 'object',
      properties: { a: { type: 'string' } },
      if: { required: ['a'] },
      then: { $ref: 'https://example.com/other.json' },
    });
    expect(fields.map((f) => f.name)).toEqual(['a']);
    expect(unsupported[0]).toMatchObject({
      kind: 'remote-ref',
      action: 'ignored-keyword',
      schemaPath: '/then',
    });
    expect(validationSchema.then).toEqual({});
  });

  it('skips a field in a branch that cannot be shown, like any other field', () => {
    const { fields, unsupported, skippedPaths, validationSchema } = parse({
      type: 'object',
      properties: { a: { type: 'string' } },
      if: { required: ['a'] },
      then: { properties: { doc: { type: 'string', format: 'binary' } }, required: ['doc'] },
    });
    expect(fields.map((f) => f.name)).toEqual(['a']);
    expect(unsupported[0]).toMatchObject({ kind: 'file-upload', field: 'doc' });
    expect(skippedPaths).toEqual([['doc']]);
    expect(validationSchema.then?.required).toEqual([]);
  });

  it('drops an unsafe pattern in an if, like everywhere else', () => {
    const { unsupported, validationSchema } = parse({
      type: 'object',
      properties: { a: { type: 'string' } },
      if: { properties: { a: { pattern: '(a+)+$' } } },
      then: { properties: { b: { type: 'string' } } },
    });
    expect(unsupported.map((u) => u.kind)).toEqual(['unsafe-pattern']);
    expect(JSON.stringify(validationSchema.if)).not.toContain('(a+)+$');
  });
});

describe('parseSchema: dependentSchemas', () => {
  const schema: JSONSchema = {
    type: 'object',
    properties: { card: { type: 'string' }, billing: { type: 'string' } },
    dependentSchemas: {
      card: { properties: { cvv: { type: 'string' } }, required: ['billing', 'cvv'] },
      'weird/key': { properties: { x: { type: 'string' } } },
      broken: false as unknown as JSONSchema,
    },
  };

  it('adds fields shown while the property has a value, and requires listed ones then', () => {
    const { fields, unsupported, validationSchema } = parse(schema);
    expect(unsupported).toEqual([]);
    expect(fields.map((f) => f.name)).toEqual(['card', 'billing', 'cvv', 'x']);
    expect(fields[1]?.requiredWhen).toEqual([
      [{ type: 'present', path: [], key: 'card', holds: true }],
    ]);
    expect(fields[2]?.when).toEqual([{ type: 'present', path: [], key: 'card', holds: true }]);
    expect(fields[2]?.required).toBe(true);
    expect(validationSchema.dependentSchemas).toHaveProperty('card');
    expect(validationSchema.dependentSchemas?.broken).toBe(false);
  });

  it('is enforced by validation', () => {
    const { validationSchema } = parse(schema);
    const validator = getSharedValidator();
    expect(validator.validate(validationSchema, { card: '4111' }).valid).toBe(false);
    expect(
      validator.validate(validationSchema, { card: '4111', billing: 'b', cvv: '123' }).valid,
    ).toBe(true);
    expect(validator.validate(validationSchema, {}).valid).toBe(true);
  });
});

describe('parseSchema: allOf of conditionals', () => {
  const schema: JSONSchema = {
    type: 'object',
    properties: { kind: { type: 'string' }, plan: { type: 'string' } },
    allOf: [
      { if: { properties: { kind: { const: 'a' } } }, then: { properties: { aExtra: {} } } },
      { type: 'object' },
      'not a schema' as unknown as JSONSchema,
      {
        if: { properties: { plan: { const: 'pro' } }, required: ['plan'] },
        then: { properties: { seats: { type: 'integer' } }, required: ['seats'] },
      },
    ],
  };

  it('reads each allOf entry that has a conditional', () => {
    const { fields, unsupported, validationSchema } = parse(schema);
    expect(fields.map((f) => f.name)).toEqual(['kind', 'plan', 'seats']);
    expect(unsupported[0]).toMatchObject({ field: 'aExtra', kind: 'unknown-type' });
    expect(validationSchema.allOf).toHaveLength(4);
  });

  it('shows the fields when their conditions hold', () => {
    const withSeats: JSONSchema = {
      ...schema,
      allOf: [
        {
          if: { properties: { plan: { const: 'pro' } }, required: ['plan'] },
          then: { properties: { seats: { type: 'integer' } }, required: ['seats'] },
        },
      ],
    };
    expect(shown(withSeats, { plan: 'free' }).names).toEqual(['kind', 'plan']);
    expect(shown(withSeats, { plan: 'pro' }).names).toEqual(['kind', 'plan', 'seats']);
  });

  it('takes a plain allOf entry with an if as unconditional', () => {
    const { fields } = parse({
      type: 'object',
      allOf: [{ properties: { a: { type: 'string' } }, if: { required: ['a'] } }],
    });
    expect(fields.map((f) => f.name)).toEqual(['a']);
    expect(fields[0]).not.toHaveProperty('when');
  });
});

describe('applyConditions', () => {
  it('returns the same fields and values when nothing is conditional', () => {
    const { names, applied } = shown(
      { type: 'object', properties: { a: { type: 'string' } } },
      { a: 'x', extra: 1 },
    );
    expect(names).toEqual(['a']);
    expect(applied.values).toEqual({ a: 'x', extra: 1 });
  });

  it('hides a branch until its condition holds, and requires its fields then', () => {
    const us = shown(addressSchema, { country: 'US' });
    expect(us.names).toEqual(['country', 'state']);
    expect(us.applied.fields[1]?.required).toBe(true);
    expect(shown(addressSchema, { country: 'CA' }).names).toEqual(['country', 'province']);
  });

  it('removes the values of hidden fields, so they are not validated or submitted', () => {
    const { applied, parsed } = shown(addressSchema, {
      country: 'CA',
      state: 'x'.repeat(50),
      province: 'ON',
    });
    expect(applied.values).toEqual({ country: 'CA', province: 'ON' });
    expect(getSharedValidator().validate(parsed.validationSchema, { country: 'US' }).valid).toBe(
      false,
    );
  });

  it('requires a base field only while its branch applies', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: { country: { type: 'string' }, state: { type: 'string' } },
      if: { properties: { country: { const: 'US' } }, required: ['country'] },
      then: { required: ['state'] },
    };
    const us = shown(schema, { country: 'US' }).applied.fields;
    const ca = shown(schema, { country: 'CA' }).applied.fields;
    expect(us.find((f) => f.name === 'state')?.required).toBe(true);
    expect(ca.find((f) => f.name === 'state')?.required).toBe(false);
  });

  it('follows dependentSchemas, treating a missing value as absent', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: { card: { type: 'string' } },
      dependentSchemas: { card: { properties: { cvv: { type: 'string' } } } },
    };
    expect(shown(schema, {}).names).toEqual(['card']);
    expect(shown(schema, { card: '4111' }).names).toEqual(['card', 'cvv']);
  });

  it('hides fields whose condition reads a value that was itself hidden', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: { a: { type: 'string' } },
      if: { properties: { a: { const: '1' } }, required: ['a'] },
      then: {
        properties: { b: { type: 'string' } },
        dependentSchemas: { b: { properties: { c: { type: 'string' } } } },
      },
    };
    const open = shown(schema, { a: '1', b: 'x', c: 'y' });
    expect(open.names).toEqual(['a', 'b', 'c']);
    const closed = shown(schema, { a: '2', b: 'x', c: 'y' });
    expect(closed.names).toEqual(['a']);
    expect(closed.applied.values).toEqual({ a: '2' });
  });

  it('keeps hiding while a hidden value is what shows another field', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: { a: { type: 'string' } },
      if: { properties: { a: { const: '1' } }, required: ['a'] },
      then: { properties: { b: { type: 'string' } } },
      dependentSchemas: { b: { properties: { c: { type: 'string' } } } },
    };
    const result = shown(schema, { a: '2', b: 'x', c: 'y' });
    expect(result.names).toEqual(['a']);
    expect(result.applied.values).toEqual({ a: '2' });
  });

  it('treats a condition deep inside a missing object as not holding', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        outer: {
          type: 'object',
          properties: {
            inner: {
              type: 'object',
              properties: { kind: { type: 'string' } },
              dependentSchemas: { kind: { properties: { more: { type: 'string' } } } },
            },
          },
        },
      },
    };
    expect(shown(schema, {}).names).toEqual(['outer.inner.kind']);
    expect(shown(schema, { outer: { inner: { kind: 'a' } } }).names).toEqual([
      'outer.inner.kind',
      'outer.inner.more',
    ]);
  });

  it('tests a condition against its own nested object', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: {
        address: {
          type: 'object',
          properties: { country: { type: 'string' } },
          if: { properties: { country: { const: 'US' } }, required: ['country'] },
          then: { properties: { state: { type: 'string' } } },
        },
      },
    };
    expect(shown(schema, { address: { country: 'US' } }).names).toEqual([
      'address.country',
      'address.state',
    ]);
    expect(shown(schema, { address: 'oops' }).names).toEqual(['address.country']);
    expect(shown(schema, {}).names).toEqual(['address.country']);
  });

  it('resolves $ref inside an if against the schema definitions', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: { country: { type: 'string' } },
      if: { properties: { country: { $ref: '#/$defs/us' } }, required: ['country'] },
      then: { properties: { state: { type: 'string' } } },
      $defs: { us: { const: 'US' } },
    };
    expect(shown(schema, { country: 'US' }).names).toEqual(['country', 'state']);
    expect(shown(schema, { country: 'CA' }).names).toEqual(['country']);
  });

  it('treats an if that cannot be compiled as not matching, without throwing', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: { a: { type: 'string' } },
      if: { type: 'not-a-type' as unknown as 'string' },
      then: { properties: { b: { type: 'string' } } },
      else: { properties: { c: { type: 'string' } } },
    };
    expect(shown(schema, { a: 'x' }).names).toEqual(['a', 'c']);
  });

  it('treats a missing if schema as not matching', () => {
    const { parsed } = shown(addressSchema, {});
    const field: FieldDescriptor = {
      ...(parsed.fields[0] as FieldDescriptor),
      name: 'x',
      path: ['x'],
      when: [{ type: 'if', path: [], pointer: '/nowhere', holds: true }],
    };
    const result = applyConditions([field], {}, parsed.validationSchema, createValidator());
    expect(result.fields).toEqual([]);
  });

  it('does not change its inputs', () => {
    const values = { country: 'CA', state: 'x' };
    const copy = JSON.parse(JSON.stringify(values)) as typeof values;
    shown(addressSchema, values);
    expect(values).toEqual(copy);
  });
});

describe('removePath', () => {
  it('removes a value, also a nested one, without changing the input', () => {
    const values = { a: 1, b: { c: 2, d: 3 } };
    expect(removePath(values, ['b', 'c'])).toEqual({ a: 1, b: { d: 3 } });
    expect(removePath(values, ['a'])).toEqual({ b: { c: 2, d: 3 } });
    expect(values).toEqual({ a: 1, b: { c: 2, d: 3 } });
  });

  it('returns the same object when there is nothing at the path', () => {
    const values = { a: 1, b: 'text' };
    expect(removePath(values, ['x'])).toBe(values);
    expect(removePath(values, ['b', 'c'])).toBe(values);
    expect(removePath(values, [])).toBe(values);
  });
});
