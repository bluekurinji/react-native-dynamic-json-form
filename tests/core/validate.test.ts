import { createAjv, createValidator, getSharedValidator, validate } from '../../src/core/validate';
import type { JSONSchema } from '../../src/core/types';

const object = (property: JSONSchema, required: string[] = []): JSONSchema => ({
  type: 'object',
  required,
  properties: { value: property },
});

describe('validate: one passing and one failing value per keyword', () => {
  it.each<[string, JSONSchema, unknown, unknown]>([
    ['minLength', { type: 'string', minLength: 2 }, 'ab', 'a'],
    ['maxLength', { type: 'string', maxLength: 3 }, 'abc', 'abcd'],
    ['minimum', { type: 'number', minimum: 1 }, 1, 0.5],
    ['maximum', { type: 'number', maximum: 9 }, 9, 10],
    ['exclusiveMinimum', { type: 'number', exclusiveMinimum: 0 }, 0.1, 0],
    ['exclusiveMaximum', { type: 'number', exclusiveMaximum: 10 }, 9.9, 10],
    ['multipleOf', { type: 'number', multipleOf: 0.5 }, 1.5, 1.2],
    ['pattern', { type: 'string', pattern: '^[A-Z]{3}$' }, 'YYC', 'yyc'],
    ['format', { type: 'string', format: 'email' }, 'anna@example.com', 'anna@'],
    ['format', { type: 'string', format: 'date' }, '2026-12-16', '2026-02-30'],
    ['format', { type: 'string', format: 'time' }, '14:30:00Z', '25:00:00Z'],
    ['format', { type: 'string', format: 'date-time' }, '2026-12-16T18:00:00Z', '2026-12-16'],
    ['format', { type: 'string', format: 'uri' }, 'https://example.com', 'not a uri'],
    ['enum', { enum: ['economy', 'business'] }, 'economy', 'first'],
    ['const', { const: true }, true, false],
    ['oneOf', { oneOf: [{ const: 'economy' }, { const: 'business' }] }, 'business', 'first'],
    ['minItems', { type: 'array', minItems: 1 }, ['a'], []],
    ['maxItems', { type: 'array', maxItems: 1 }, ['a'], ['a', 'b']],
    ['uniqueItems', { type: 'array', uniqueItems: true }, ['a', 'b'], ['a', 'a']],
    ['type', { type: 'integer' }, 3, 3.5],
  ])('%s', (keyword, property, good, bad) => {
    const schema = object(property);
    expect(validate(schema, { value: good })).toEqual({ valid: true, errors: [] });
    const failed = validate(schema, { value: bad });
    expect(failed.valid).toBe(false);
    expect(failed.errors.map((e) => e.keyword)).toContain(keyword);
    expect(failed.errors[0]?.instancePath).toBe('/value');
  });

  it('required', () => {
    const schema = object({ type: 'string' }, ['value']);
    expect(validate(schema, { value: 'x' }).valid).toBe(true);
    const failed = validate(schema, {});
    expect(failed.errors).toEqual([
      expect.objectContaining({
        keyword: 'required',
        instancePath: '',
        params: { missingProperty: 'value' },
      }),
    ]);
  });

  it('reports every error, not only the first', () => {
    const schema: JSONSchema = {
      type: 'object',
      required: ['a', 'b'],
      properties: { c: { type: 'string', minLength: 3, pattern: '^[0-9]+$' } },
    };
    expect(validate(schema, { c: 'x' }).errors.map((e) => e.keyword)).toEqual([
      'required',
      'required',
      'minLength',
      'pattern',
    ]);
  });

  it('understands draft 2020-12 keywords', () => {
    const schema: JSONSchema = {
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      $defs: { code: { type: 'string', pattern: '^[A-Z]{3}$' } },
      type: 'object',
      properties: {
        from: { $ref: '#/$defs/code' },
        pair: { type: 'array', prefixItems: [{ type: 'string' }, { type: 'number' }] },
      },
      dependentRequired: { from: ['pair'] },
    };
    expect(validate(schema, { from: 'YYC', pair: ['a', 1] }).valid).toBe(true);
    expect(validate(schema, { from: 'yyc', pair: [1, 'a'] }).errors.map((e) => e.keyword)).toEqual([
      'pattern',
      'type',
      'type',
    ]);
    expect(validate(schema, { from: 'YYC' }).errors[0]?.keyword).toBe('dependentRequired');
  });

  it('allows keywords Ajv does not know, such as vendor extensions', () => {
    expect(validate({ type: 'string', 'x-widget': 'fancy' }, 'a').valid).toBe(true);
  });

  it('throws for a schema Ajv cannot compile', () => {
    expect(() => validate({ type: 'string', pattern: '(' }, 'a')).toThrow();
  });
});

describe('createValidator', () => {
  const a: JSONSchema = { type: 'string' };
  const b: JSONSchema = { type: 'number' };
  const c: JSONSchema = { type: 'boolean' };

  it('compiles a schema once, even when it arrives as a new object', () => {
    const validator = createValidator();
    const spy = jest.spyOn(validator.ajv, 'compile');
    const first = validator.compile(a);
    const second = validator.compile({ type: 'string' });
    expect(second).toBe(first);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('drops the least recently used schema when the cache is full', () => {
    const validator = createValidator({ cacheSize: 2 });
    const spy = jest.spyOn(validator.ajv, 'removeSchema');
    const fnA = validator.compile(a);
    const fnB = validator.compile(b);
    expect(validator.compile(a)).toBe(fnA); // a is now the most recently used
    validator.compile(c); // evicts b
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(fnB.schema);
    expect(validator.compile(a)).toBe(fnA);
    expect(validator.compile(b)).not.toBe(fnB);
  });

  it('lets a schema id be reused after its schema was dropped', () => {
    const validator = createValidator({ cacheSize: 1 });
    validator.compile({ $id: 'https://example.com/form', type: 'string' });
    validator.compile(b);
    expect(() =>
      validator.compile({ $id: 'https://example.com/form', type: 'number' }),
    ).not.toThrow();
  });

  it('keeps at least one schema', () => {
    const validator = createValidator({ cacheSize: 0 });
    const fn = validator.compile(a);
    expect(validator.compile(a)).toBe(fn);
  });

  it('uses the Ajv instance it is given', () => {
    const ajv = createAjv();
    ajv.addFormat('airport', /^[A-Z]{3}$/);
    const validator = createValidator({ ajv });
    expect(validator.ajv).toBe(ajv);
    expect(validator.validate({ type: 'string', format: 'airport' }, 'YYC').valid).toBe(true);
    expect(validator.validate({ type: 'string', format: 'airport' }, 'yy').valid).toBe(false);
  });

  it('keeps separate validators apart', () => {
    const one = createValidator();
    const two = createValidator();
    expect(one.ajv).not.toBe(two.ajv);
    expect(one.compile(a)).not.toBe(two.compile(a));
  });
});

describe('createAjv', () => {
  it('adds formats and passes options through', () => {
    const ajv = createAjv({ allErrors: false });
    expect(ajv.opts.allErrors).toBe(false);
    expect(ajv.validate({ type: 'string', format: 'email' }, 'nope')).toBe(false);
  });

  it('rejects uri values with a scheme that is not allowed', () => {
    const ajv = createAjv({ allowedUriSchemes: ['https', 'MAILTO:'] });
    const check = (value: string) => ajv.validate({ type: 'string', format: 'uri' }, value);
    expect(check('https://example.com/a?b=1')).toBe(true);
    expect(check('HTTPS://example.com')).toBe(true);
    expect(check('mailto:a@example.com')).toBe(true);
    expect(check('javascript:alert(1)')).toBe(false);
    expect(check('data:text/html,<b>x</b>')).toBe(false);
    expect(check('file:///etc/passwd')).toBe(false);
    expect(check('http://example.com')).toBe(false);
    expect(check('//example.com')).toBe(false);
    expect(check('not a uri')).toBe(false);
  });

  it('accepts any scheme unless asked', () => {
    expect(createAjv().validate({ type: 'string', format: 'uri' }, 'javascript:alert(1)')).toBe(
      true,
    );
  });

  it('returns one validator, the one validate uses', () => {
    const shared = getSharedValidator();
    expect(getSharedValidator()).toBe(shared);
    const schema: JSONSchema = { type: 'string', minLength: 1, $comment: 'shared-check' };
    validate(schema, 'a');
    expect(shared.compile({ ...schema })).toBe(shared.compile(schema));
  });
});

describe('multipleOf with decimals', () => {
  it.each([
    [19.99, 0.01],
    [0.07, 0.01],
    [0.15, 0.05],
    [123456789.99, 0.01],
    [1e-7, 1e-8],
    [-0.3, 0.1],
    [7.5, 0.5],
    [12, 3],
  ])('accepts %p as a multiple of %p', (value, divisor) => {
    expect(validate({ multipleOf: divisor }, value).valid).toBe(true);
  });

  it.each([
    [19.999, 0.01],
    [2.25, 0.5],
    [10, 3],
  ])('rejects %p as a multiple of %p, with the usual error', (value, divisor) => {
    const result = validate({ multipleOf: divisor }, value);
    expect(result.valid).toBe(false);
    expect(result.errors).toEqual([
      expect.objectContaining({
        keyword: 'multipleOf',
        instancePath: '',
        params: { multipleOf: divisor },
      }),
    ]);
  });

  it('ignores values that are not numbers', () => {
    expect(validate({ multipleOf: 0.01 }, 'text').valid).toBe(true);
  });
});
