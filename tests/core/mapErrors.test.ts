import type { ErrorObject } from 'ajv';
import { defaultErrorMessage, interpolate, mapErrors } from '../../src/core/mapErrors';
import { parseSchema } from '../../src/core/parseSchema';
import type { JSONSchema, UiSchema } from '../../src/core/types';
import { validate } from '../../src/core/validate';

/** Parses, validates `data` and maps the errors, like the form will. */
function errorsFor(
  schema: JSONSchema,
  data: unknown,
  uiSchema?: UiSchema,
  options?: Parameters<typeof mapErrors>[2],
) {
  const { fields, validationSchema } = parseSchema(schema, uiSchema, { warn: false });
  return mapErrors(validate(validationSchema, data).errors, fields, options);
}

const flight: JSONSchema = {
  type: 'object',
  required: ['from', 'date'],
  additionalProperties: false,
  properties: {
    from: { type: 'string', title: 'From', pattern: '^[A-Z]{3}$', maxLength: 3 },
    date: { type: 'string', format: 'date' },
    passengers: { type: 'integer', minimum: 1, maximum: 9 },
    cabin: { type: 'string', oneOf: [{ const: 'economy' }, { const: 'business' }] },
    tags: { type: 'array', items: { enum: ['a', 'b'] }, minItems: 1 },
    address: {
      type: 'object',
      required: ['city'],
      properties: { city: { type: 'string', minLength: 2 } },
    },
  },
};

describe('mapErrors: which field an error belongs to', () => {
  it('puts a required error on the missing field', () => {
    const { fields } = errorsFor(flight, { address: { city: 'Calgary' } });
    expect(fields).toEqual({
      from: {
        keyword: 'required',
        message: 'This field is required.',
        params: { missingProperty: 'from' },
      },
      date: {
        keyword: 'required',
        message: 'This field is required.',
        params: { missingProperty: 'date' },
      },
    });
  });

  it('maps nested fields to dotted names', () => {
    const valid = { from: 'YYC', date: '2026-12-16' };
    expect(errorsFor(flight, { ...valid, address: {} }).fields).toHaveProperty(
      ['address.city', 'keyword'],
      'required',
    );
    expect(errorsFor(flight, { ...valid, address: { city: 'x' } }).fields).toHaveProperty(
      ['address.city', 'message'],
      'Must be at least 2 characters.',
    );
  });

  it('puts an error on an array item on the array field', () => {
    const { fields } = errorsFor(flight, { from: 'YYC', date: '2026-12-16', tags: ['z'] });
    expect(fields.tags).toMatchObject({ keyword: 'enum' });
  });

  it('puts dependentRequired on the missing field', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: { card: { type: 'string' }, billing: { type: 'string' } },
      dependentRequired: { card: ['billing'] },
    };
    expect(errorsFor(schema, { card: '4111' }).fields).toHaveProperty(
      ['billing', 'keyword'],
      'dependentRequired',
    );
  });

  it('returns errors with no field as form errors', () => {
    const { fields, form } = errorsFor(flight, { from: 'YYC', date: '2026-12-16', extra: 1 });
    expect(fields).toEqual({});
    expect(form).toEqual([
      {
        keyword: 'additionalProperties',
        message: 'This value is not valid.',
        params: { additionalProperty: 'extra' },
      },
    ]);
  });

  it('returns a missing nested object as a form error', () => {
    const schema: JSONSchema = {
      type: 'object',
      required: ['address'],
      properties: { address: { type: 'object', properties: { city: { type: 'string' } } } },
    };
    expect(errorsFor(schema, {}).form).toEqual([
      expect.objectContaining({ keyword: 'required', params: { missingProperty: 'address' } }),
    ]);
  });

  it('returns nothing for valid data', () => {
    expect(errorsFor(flight, { from: 'YYC', date: '2026-12-16' })).toEqual({
      fields: {},
      form: [],
    });
  });
});

describe('mapErrors: one message per field', () => {
  it('reports a failed oneOf, not each failed branch', () => {
    const { fields } = errorsFor(flight, { from: 'YYC', date: '2026-12-16', cabin: 'first' });
    expect(fields.cabin).toEqual({
      keyword: 'oneOf',
      message: 'Choose one of the allowed options.',
      params: { passingSchemas: null },
    });
  });

  it('keeps the first of several errors at the same depth', () => {
    const { fields } = errorsFor(flight, { from: 'yycx', date: '2026-12-16' });
    expect(fields.from?.keyword).toBe('maxLength'); // Ajv checks maxLength before pattern
  });

  it('prefers a shallower error that comes later', () => {
    const fields = [
      {
        name: 'a',
        path: ['a'],
        schemaPath: '/properties/a',
        type: 'string' as const,
        nullable: false,
        schema: {},
        ui: {},
        label: 'A',
        required: false,
        disabled: false,
        readonly: false,
        autofocus: false,
        groups: [],
      },
    ];
    const deep: ErrorObject = {
      keyword: 'const',
      instancePath: '/a',
      schemaPath: '#/properties/a/anyOf/0/const',
      params: { allowedValue: 'x' },
    };
    const shallow: ErrorObject = {
      keyword: 'anyOf',
      instancePath: '/a',
      schemaPath: '#/properties/a/anyOf',
      params: {},
    };
    expect(mapErrors([deep, shallow], fields).fields.a?.keyword).toBe('anyOf');
    expect(mapErrors([shallow, deep], fields).fields.a?.keyword).toBe('anyOf');
  });
});

describe('mapErrors: messages', () => {
  const ui: UiSchema = {
    from: {
      'ui:errorMessages': {
        pattern: 'Use a 3-letter airport code',
        maxLength: 'No more than {limit} letters ({unknown})',
        required: 42 as unknown as string,
      },
    },
    date: { 'ui:errorMessages': 'not an object' as unknown as Record<string, string> },
  };

  it('uses ui:errorMessages for the keyword', () => {
    const { fields } = errorsFor(flight, { from: 'yyc', date: '2026-12-16' }, ui);
    expect(fields.from?.message).toBe('Use a 3-letter airport code');
  });

  it('fills {param} placeholders and leaves unknown ones', () => {
    const { fields } = errorsFor(flight, { from: 'ABCD', date: '2026-12-16' }, ui);
    expect(fields.from?.message).toBe('No more than 3 letters ({unknown})');
  });

  it('falls back to the default when the custom message is not a string', () => {
    const { fields } = errorsFor(flight, {}, ui);
    expect(fields.from?.message).toBe('This field is required.');
    expect(fields.date?.message).toBe('This field is required.');
  });

  it('calls translateError when there is no custom message', () => {
    const translateError = jest.fn(({ keyword }: { keyword: string }) =>
      keyword === 'required' ? 'Champ obligatoire.' : undefined,
    );
    const { fields, form } = errorsFor(flight, { from: 'yyc', passengers: 0, extra: true }, ui, {
      translateError,
    });
    expect(fields.from?.message).toBe('Use a 3-letter airport code');
    expect(fields.date?.message).toBe('Champ obligatoire.');
    expect(fields.passengers?.message).toBe('Must be 1 or more.');
    expect(form[0]?.message).toBe('This value is not valid.');
    expect(translateError).toHaveBeenCalledWith({
      keyword: 'required',
      params: { missingProperty: 'date' },
      field: 'date',
      label: 'Date',
      defaultMessage: 'This field is required.',
    });
    expect(translateError).toHaveBeenCalledWith(
      expect.objectContaining({
        keyword: 'additionalProperties',
        field: undefined,
        label: undefined,
      }),
    );
    expect(translateError).not.toHaveBeenCalledWith(
      expect.objectContaining({ keyword: 'pattern' }),
    );
  });
});

describe('mapErrors: secrets stay out of messages', () => {
  const schema: JSONSchema = {
    type: 'object',
    properties: {
      pin: { type: 'string', format: 'password', const: 'letmein' },
      code: { type: 'string', const: 'public' },
    },
  };
  const bad = { pin: 'wrong', code: 'wrong' };

  it('does not put the value a password must equal in the message or params', () => {
    const { fields } = errorsFor(schema, bad);
    expect(fields.pin?.message).toBe('Does not match.');
    expect(JSON.stringify(fields.pin)).not.toContain('letmein');
    expect(fields.code?.message).toBe('Must be public.');
  });

  it('does not fill {allowedValue} for a password, nor reach translateError', () => {
    const translateError = jest.fn(() => undefined);
    const ui: UiSchema = { pin: { 'ui:errorMessages': { const: 'Expected {allowedValue}' } } };
    expect(errorsFor(schema, bad, ui).fields.pin?.message).toBe('Expected {allowedValue}');
    errorsFor(schema, bad, undefined, { translateError });
    expect(JSON.stringify(translateError.mock.calls)).not.toContain('letmein');
  });

  it('treats ui:widget password as a secret too', () => {
    const { fields } = errorsFor(
      { type: 'object', properties: { pin: { type: 'string', const: 'letmein' } } },
      { pin: 'x' },
      { pin: { 'ui:widget': 'password' } },
    );
    expect(JSON.stringify(fields.pin)).not.toContain('letmein');
  });
});

describe('defaultErrorMessage', () => {
  it.each<[string, Record<string, unknown>, string]>([
    ['required', { missingProperty: 'a' }, 'This field is required.'],
    ['dependentRequired', {}, 'This field is required.'],
    ['minLength', { limit: 1 }, 'Must be at least 1 character.'],
    ['minLength', { limit: 3 }, 'Must be at least 3 characters.'],
    ['maxLength', { limit: 1 }, 'Must be at most 1 character.'],
    ['maxLength', { limit: 200 }, 'Must be at most 200 characters.'],
    ['minimum', { limit: 1 }, 'Must be 1 or more.'],
    ['maximum', { limit: 9 }, 'Must be 9 or less.'],
    ['exclusiveMinimum', { limit: 0 }, 'Must be more than 0.'],
    ['exclusiveMaximum', { limit: 10 }, 'Must be less than 10.'],
    ['multipleOf', { multipleOf: 0.5 }, 'Must be a multiple of 0.5.'],
    ['pattern', { pattern: '^a' }, 'Is not in the expected format.'],
    ['format', { format: 'email' }, 'Enter a valid email address.'],
    ['format', { format: 'date' }, 'Enter a valid date (YYYY-MM-DD).'],
    ['format', { format: 'time' }, 'Enter a valid time.'],
    ['format', { format: 'date-time' }, 'Enter a valid date and time.'],
    ['format', { format: 'uri' }, 'Enter a valid web address.'],
    ['format', { format: 'ipv4' }, 'Must be a valid ipv4.'],
    ['format', {}, 'Is not in the expected format.'],
    ['enum', {}, 'Choose one of the allowed options.'],
    ['oneOf', {}, 'Choose one of the allowed options.'],
    ['anyOf', {}, 'Choose one of the allowed options.'],
    ['const', { allowedValue: 'yes' }, 'Must be yes.'],
    ['const', { allowedValue: true }, 'Must be true.'],
    ['const', {}, 'Does not match.'],
    ['minItems', { limit: 1 }, 'Choose at least 1 item.'],
    ['minItems', { limit: 2 }, 'Choose at least 2 items.'],
    ['maxItems', { limit: 3 }, 'Choose at most 3 items.'],
    ['uniqueItems', {}, 'Each item can only be chosen once.'],
    ['type', { type: 'string' }, 'Must be text.'],
    ['type', { type: 'number' }, 'Must be a number.'],
    ['type', { type: 'integer' }, 'Must be a whole number.'],
    ['type', { type: 'boolean' }, 'Must be true or false.'],
    ['type', { type: 'array' }, 'Must be a list.'],
    ['type', { type: 'string,null' }, 'Must be text.'],
    ['type', { type: 'object' }, 'Has the wrong type.'],
    ['formatMinimum', { limit: '2026-01-01' }, 'Must be 2026-01-01 or later.'],
    ['formatMaximum', { limit: '2026-12-31' }, 'Must be 2026-12-31 or earlier.'],
    ['formatExclusiveMinimum', { limit: '2026-01-01' }, 'Must be after 2026-01-01.'],
    ['formatExclusiveMaximum', { limit: '09:00:00Z' }, 'Must be before 09:00:00Z.'],
    ['somethingElse', {}, 'This value is not valid.'],
  ])('%s %p', (keyword, params, message) => {
    expect(defaultErrorMessage(keyword, params)).toBe(message);
  });
});

describe('interpolate', () => {
  it('formats strings, numbers, arrays, objects and undefined', () => {
    expect(
      interpolate('{s} {n} {list} {obj} {none} {missing}', {
        s: 'text',
        n: 2,
        list: ['a', 1],
        obj: { a: 1 },
        none: undefined,
      }),
    ).toBe('text 2 a, 1 {"a":1} undefined {missing}');
  });
});

describe('ajv-formats limits', () => {
  it('reads the limit from the error Ajv really gives', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: { when: { type: 'string', format: 'date', formatMinimum: '2026-01-01' } },
    };
    const { fields } = parseSchema(schema, {}, { warn: false });
    const { errors } = validate(schema, { when: '2025-12-31' });
    expect(mapErrors(errors, fields).fields.when?.message).toBe('Must be 2026-01-01 or later.');
  });
});
