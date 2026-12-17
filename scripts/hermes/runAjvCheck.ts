/**
 * Runs Ajv through the library's core on whatever engine runs it, and reports each case.
 * Used by scripts/hermes/run.ts (Hermes CLI) and by the example app's "Hermes check" screen.
 */
import { createValidator, mapErrors, parseSchema } from '../../src/core';
import type { JSONSchema } from '../../src/core';

const schema: JSONSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  type: 'object',
  required: ['from', 'date'],
  properties: {
    from: { type: 'string', pattern: '^[A-Z]{3}$', minLength: 3, maxLength: 3 },
    name: { type: 'string', pattern: '^\\p{L}+$' },
    date: { type: 'string', format: 'date' },
    time: { type: 'string', format: 'time' },
    when: { type: 'string', format: 'date-time' },
    email: { type: 'string', format: 'email' },
    site: { type: 'string', format: 'uri' },
    passengers: { type: 'integer', minimum: 1, maximum: 9 },
    price: { type: 'number', exclusiveMinimum: 0, exclusiveMaximum: 1000, multipleOf: 0.5 },
    cabin: { type: 'string', oneOf: [{ const: 'economy' }, { const: 'business' }] },
    meal: { enum: ['veg', 'meat'] },
    agree: { type: 'boolean', const: true },
    tags: {
      type: 'array',
      items: { enum: ['a', 'b', 'c'] },
      minItems: 1,
      maxItems: 2,
      uniqueItems: true,
    },
    address: { $ref: '#/$defs/address' },
  },
  $defs: {
    address: { type: 'object', properties: { city: { type: 'string', minLength: 2 } } },
  },
};

const valid = {
  from: 'YYC',
  name: 'Zoë',
  date: '2026-12-16',
  time: '14:30:00Z',
  when: '2026-12-16T14:30:00Z',
  email: 'a@example.com',
  site: 'https://example.com/x',
  passengers: 2,
  price: 10.5,
  cabin: 'economy',
  meal: 'veg',
  agree: true,
  tags: ['a', 'b'],
  address: { city: 'Calgary' },
};

const invalid = {
  from: 'yy',
  name: 'Zoë1',
  date: '2026-02-30',
  time: '25:00:00Z',
  when: 'yesterday',
  email: 'nope',
  site: 'not a uri',
  passengers: 1.5,
  price: 10.3,
  cabin: 'first',
  meal: 'fish',
  agree: false,
  tags: ['a', 'a', 'z'],
  address: { city: 'X' },
};

const expectedInvalid = [
  'from',
  'name',
  'date',
  'time',
  'when',
  'email',
  'site',
  'passengers',
  'price',
  'cabin',
  'meal',
  'agree',
  'tags',
  'address.city',
];

export interface AjvCheckResult {
  ok: boolean;
  /** `hermes` when running on Hermes. */
  engine: string;
  lines: string[];
}

export function runAjvCheck(): AjvCheckResult {
  const lines: string[] = [];
  const out = (line: string): void => {
    lines.push(line);
  };
  let engine = 'unknown';
  const state = { ok: true };
  const check = (label: string, pass: boolean, detail = ''): void => {
    out(`${pass ? 'PASS' : 'FAIL'} ${label}${detail ? ` — ${detail}` : ''}`);
    if (!pass) state.ok = false;
  };

  try {
    engine =
      typeof (globalThis as { HermesInternal?: unknown }).HermesInternal === 'object'
        ? 'hermes'
        : 'other';
    const parsed = parseSchema(schema, {}, { warn: false });
    const validator = createValidator();

    const good = validator.validate(parsed.validationSchema, valid);
    check(
      'valid data passes',
      good.valid,
      JSON.stringify(good.errors.map((e) => e.instancePath + ' ' + e.keyword)),
    );

    const bad = validator.validate(parsed.validationSchema, invalid);
    const mapped = mapErrors(bad.errors, parsed.fields);
    const names = Object.keys(mapped.fields).sort();
    check('invalid data fails', !bad.valid);
    check(
      'every invalid field reported',
      JSON.stringify(names) === JSON.stringify([...expectedInvalid].sort()),
      names.join(','),
    );

    const missing = validator.validate(parsed.validationSchema, {});
    const missingNames = Object.keys(mapErrors(missing.errors, parsed.fields).fields).sort();
    check(
      'required reported',
      JSON.stringify(missingNames) === '["date","from"]',
      missingNames.join(','),
    );

    // Second compile of an equal schema must come from the cache.
    const first = validator.compile(parsed.validationSchema);
    const second = validator.compile(
      JSON.parse(JSON.stringify(parsed.validationSchema)) as typeof parsed.validationSchema,
    );
    check('compiled schema cached', first === second);
  } catch (error) {
    check(
      'no exception',
      false,
      error instanceof Error ? `${error.message} ${String(error.stack)}` : String(error),
    );
  }

  return { ok: state.ok, engine, lines };
}
