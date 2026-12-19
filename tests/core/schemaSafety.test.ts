import { parseSchema } from '../../src/core/parseSchema';
import {
  hardenSchema,
  isSafePattern,
  isTooComplex,
  MAX_ITEMS,
  MAX_PATTERN_LENGTH,
  MAX_SCHEMA_DEPTH,
  MAX_SCHEMA_NODES,
  MAX_TEXT_LENGTH,
} from '../../src/core/schemaSafety';
import type { JSONSchema } from '../../src/core/types';
import { validate } from '../../src/core/validate';

function parse(schema: JSONSchema) {
  const warn = jest.spyOn(globalThis.console, 'warn').mockImplementation(() => undefined);
  try {
    return parseSchema(schema);
  } finally {
    warn.mockRestore();
  }
}

describe('isSafePattern', () => {
  it.each([
    '^(a+)+$',
    '^(a*)*$',
    '(a+)*',
    '(a*)+b',
    '^(a+b?)+$',
    '^([a-z]+)+$',
    '(\\w+)+',
    '^(a+){2,}$',
    '^((a+))+$',
    '^(x|a+)+$',
    '^(?:a+)+$',
    '(a{1,})+',
    '(a{1,200})+',
    '^(a|aa)+$',
    '(a|a)*',
    '^(\\d|\\d\\d)+$',
    '(?:a|aa){2,}',
    '^(x|xy|xyx)+$',
    '^(a|ab|b)+$',
    '(.|a)+',
    '^(\\w|\\d)+$',
    '^([a-c]|b)+$',
    '^([a-c]|[b-d])+$',
    '^(a|a?)+$',
    '^(\\d{3}|\\d{4})+$',
    '^(\\p{L}|\\p{Lu})+$',
    '(a+)+?',
    '(\\p{L}+)+',
  ])('rejects %s', (pattern) => {
    expect(isSafePattern(pattern)).toBe(false);
  });

  it.each([
    '^[A-Z]{3}$',
    '^[a-z0-9._%+-]+@[a-z0-9.-]+\\.[a-z]{2,}$',
    '^\\d{3}-\\d{4}$',
    '^(\\w+\\.)*\\w+$',
    '^(abc)+$',
    '^(a|b)+$',
    '^(a?b)+$',
    '^(\\+|-)?\\d+$',
    '^[+*]+$',
    '^\\(a+\\)+$',
    '^(?<year>\\d{4})-(?<month>\\d{2})$',
    '^(?=.*[A-Z])(?=.*\\d).{8,}$',
    '^(a{1,5})+$',
    '^.*$',
    '^a+?b*?$',
    '^[\\]a]+$',
    '^(a|b)+$',
    '^(abc|abd)+$',
    '^(ab|abc)+$',
    '^(abc|ab)+$',
    '^(\\w+\\.|\\w+@)+$',
    '^(a|)+$',
    '^(\\d|\\s)+$',
    '^(?:jan|feb|mar)+$',
    '^((ab)|c)+$',
    '^((\\)|a)|b)+$',
    '^a+|b+$',
    '^(a)(\\1|b)+$',
    '^([a-c]|[x-z])+$',
    '^([a-c]|x)+$',
    '^(\\p{L}|\\d)+$',
    '^(a{2}?|b)+$',
    '^([\\]a]|b)+$',
    '^(😀|😁)+$',
    '^(a|b|\\.)+$',
    '^\\p{L}+$',
    '^\\P{Lu}{2,}$',
    '^\\u{1F600}+$',
    '^(?<n>a)\\k<n>$',
  ])('accepts %s', (pattern) => {
    expect(isSafePattern(pattern)).toBe(true);
  });

  it('rejects a pattern that does not compile', () => {
    expect(isSafePattern('[')).toBe(false);
    expect(isSafePattern('(')).toBe(false);
  });

  it('rejects a pattern that is too long', () => {
    expect(isSafePattern('a'.repeat(MAX_PATTERN_LENGTH))).toBe(true);
    expect(isSafePattern('a'.repeat(MAX_PATTERN_LENGTH + 1))).toBe(false);
  });
});

describe('isTooComplex', () => {
  const nest = (depth: number): JSONSchema => {
    let schema: JSONSchema = { type: 'string' };
    for (let i = 0; i < depth; i += 1) schema = { type: 'object', properties: { a: schema } };
    return schema;
  };

  it('accepts an ordinary schema', () => {
    expect(isTooComplex({ type: 'object', properties: { a: { type: 'string' } } })).toBe(false);
  });

  it('rejects a schema nested deeper than the limit, without overflowing the stack', () => {
    expect(isTooComplex(nest(MAX_SCHEMA_DEPTH * 100))).toBe(true);
  });

  it('rejects a schema with too many parts', () => {
    const properties: Record<string, JSONSchema> = {};
    for (let i = 0; i < MAX_SCHEMA_NODES; i += 1) properties[`f${i}`] = { type: 'string' };
    expect(isTooComplex({ type: 'object', properties })).toBe(true);
  });

  it('rejects a schema that refers to itself as an object', () => {
    const schema: JSONSchema = { type: 'object', properties: {} };
    (schema.properties as Record<string, JSONSchema>).self = schema;
    expect(isTooComplex(schema)).toBe(true);
  });
});

describe('parseSchema: a schema that is too complex', () => {
  it('skips the whole form and reports it', () => {
    let schema: JSONSchema = { type: 'string' };
    for (let i = 0; i < 5000; i += 1) schema = { type: 'object', properties: { a: schema } };
    const parsed = parse(schema);
    expect(parsed.fields).toEqual([]);
    expect(parsed.validationSchema).toEqual({});
    expect(parsed.unsupported.map((u) => u.kind)).toEqual(['schema-too-complex']);
  });
});

describe('hardenSchema', () => {
  const report = () => ({ unsafePattern: jest.fn() });

  it('drops an unsafe pattern, so a hostile input no longer stalls validation', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: { name: { type: 'string', pattern: '^(a+)+$' } },
    };
    const parsed = parse(schema);
    const started = Date.now();
    const result = validate(parsed.validationSchema, { name: `${'a'.repeat(40)}!` });
    expect(Date.now() - started).toBeLessThan(1000);
    expect(result.valid).toBe(true);
    expect(parsed.unsupported).toEqual([
      expect.objectContaining({
        kind: 'unsafe-pattern',
        action: 'ignored-keyword',
        schemaPath: '/properties/name/pattern',
      }),
    ]);
  });

  it('shortens a long pattern in the warning', () => {
    const pattern = `${'x'.repeat(70)}(a+)+`;
    const parsed = parse({ type: 'object', properties: { a: { type: 'string', pattern } } });
    expect(parsed.unsupported[0]?.message).toContain(`${'x'.repeat(57)}...`);
    expect(parsed.unsupported[0]?.message).not.toContain(pattern);
  });

  it('drops an overlapping-alternation pattern that would stall validation', () => {
    const parsed = parse({
      type: 'object',
      properties: { name: { type: 'string', pattern: '^(a|aa)+$' } },
    });
    const started = Date.now();
    const result = validate(parsed.validationSchema, { name: `${'a'.repeat(45)}!` });
    expect(Date.now() - started).toBeLessThan(1000);
    expect(result.valid).toBe(true);
    expect(parsed.unsupported[0]).toEqual(expect.objectContaining({ kind: 'unsafe-pattern' }));
  });

  it('drops a pattern that does not compile instead of letting Ajv throw', () => {
    const parsed = parse({ type: 'object', properties: { a: { type: 'string', pattern: '[' } } });
    expect(() => validate(parsed.validationSchema, { a: 'x' })).not.toThrow();
  });

  it('keeps a safe pattern', () => {
    const parsed = parse({
      type: 'object',
      properties: { a: { type: 'string', pattern: '^[A-Z]{3}$' } },
    });
    expect(validate(parsed.validationSchema, { a: 'abc' }).valid).toBe(false);
    expect(parsed.unsupported).toEqual([]);
  });

  it('checks patterns in $defs, array items, oneOf and patternProperties', () => {
    const reporter = report();
    const hardened = hardenSchema(
      {
        $defs: { d: { type: 'string', pattern: '(a+)+' } },
        oneOf: [{ pattern: '(b+)+' }],
        items: { pattern: '(c+)+' },
        patternProperties: { '(d+)+': { type: 'string' }, '^x': { type: 'string' } },
      },
      reporter,
    );
    expect(reporter.unsafePattern).toHaveBeenCalledTimes(4);
    expect(JSON.stringify(hardened)).not.toContain('+)+');
    expect(hardened.patternProperties).toEqual({
      '^x': { type: 'string', maxLength: MAX_TEXT_LENGTH },
    });
  });

  it('leaves boolean schemas alone', () => {
    const schema = { allOf: [true], patternProperties: { '^x': false } } as unknown as JSONSchema;
    expect(hardenSchema(schema, report())).toEqual(schema);
  });

  it('does not change the schema it is given', () => {
    const schema: JSONSchema = {
      type: 'object',
      properties: { a: { type: 'string', pattern: '(a+)+' } },
    };
    const copy = JSON.parse(JSON.stringify(schema)) as JSONSchema;
    hardenSchema(schema, report());
    expect(schema).toEqual(copy);
  });

  it('bounds text and arrays that the schema leaves open', () => {
    const parsed = parse({
      type: 'object',
      properties: {
        note: { type: 'string' },
        tags: { type: 'array', items: { enum: ['a', 'b'] } },
        pick: { enum: ['a', 'b'] },
        short: { type: 'string', maxLength: 5 },
      },
    });
    const { note, tags, pick, short } = parsed.validationSchema.properties ?? {};
    expect(note?.maxLength).toBe(MAX_TEXT_LENGTH);
    expect(tags?.maxItems).toBe(MAX_ITEMS);
    expect(pick?.maxLength).toBeUndefined();
    expect(short?.maxLength).toBe(5);
    expect(validate(parsed.validationSchema, { note: 'x'.repeat(MAX_TEXT_LENGTH + 1) }).valid).toBe(
      false,
    );
    expect(validate(parsed.validationSchema, { note: 'x'.repeat(MAX_TEXT_LENGTH) }).valid).toBe(
      true,
    );
  });
});
