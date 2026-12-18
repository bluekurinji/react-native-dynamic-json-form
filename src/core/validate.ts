import type { ErrorObject, Options, ValidateFunction } from 'ajv';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import type { JSONSchema } from './types';

export type { ErrorObject } from 'ajv';

type KeywordValidate = ((divisor: number, data: number) => boolean) & {
  errors?: Partial<ErrorObject>[];
};

export interface ValidationResult {
  valid: boolean;
  errors: ErrorObject[];
}

export interface Validator {
  readonly ajv: Ajv2020;
  /** Compiles a schema, or returns the compiled function from the cache. */
  compile(schema: JSONSchema): ValidateFunction;
  validate(schema: JSONSchema, data: unknown): ValidationResult;
}

export interface ValidatorOptions {
  /** Use your own Ajv 2020 instance, e.g. with extra formats or keywords. */
  ajv?: Ajv2020;
  /** How many compiled schemas to keep. Defaults to 50. */
  cacheSize?: number;
}

/**
 * An Ajv instance for draft 2020-12 with every error reported, ajv-formats added, and a
 * `multipleOf` that is exact for decimal numbers (see isMultipleOf).
 */
export function createAjv(options: Options = {}): Ajv2020 {
  const ajv = new Ajv2020({ allErrors: true, strict: false, ...options });
  addFormats(ajv);
  // Ajv reads a function keyword's errors from the function itself.
  const multipleOf: KeywordValidate = (divisor, data) => {
    if (isMultipleOf(data, divisor)) return true;
    multipleOf.errors = [
      {
        keyword: 'multipleOf',
        message: `must be multiple of ${divisor}`,
        params: { multipleOf: divisor },
      },
    ];
    return false;
  };
  ajv.removeKeyword('multipleOf');
  ajv.addKeyword({
    keyword: 'multipleOf',
    type: 'number',
    schemaType: 'number',
    errors: true,
    validate: multipleOf,
  });
  return ajv;
}

/**
 * Whether `value` is a whole multiple of `divisor`, counting both as the decimals they are
 * written as. Plain division gets this wrong for decimals: 19.99 / 0.01 is
 * 1998.9999999999998, so Ajv's own check rejects a price of 19.99 with `multipleOf: 0.01`.
 */
export function isMultipleOf(value: number, divisor: number): boolean {
  if (Number.isInteger(value / divisor)) return true;
  const scale = 10 ** Math.max(decimalPlaces(value), decimalPlaces(divisor));
  return Math.round(value * scale) % Math.round(divisor * scale) === 0;
}

/** Digits after the decimal point in a number's shortest form: 19.99 → 2, 1e-7 → 7. */
function decimalPlaces(value: number): number {
  const [mantissa, exponent] = String(value).toLowerCase().split('e') as [string, string?];
  const fraction = mantissa.split('.')[1] ?? '';
  return Math.max(0, fraction.length - Number(exponent ?? 0));
}

/**
 * A validator that compiles each distinct schema once. Schemas are keyed by their JSON text,
 * so a schema that arrives again as a new object (for example a new chat message) is not
 * recompiled. The least recently used schema is dropped from Ajv when the cache is full.
 */
export function createValidator(options: ValidatorOptions = {}): Validator {
  const ajv = options.ajv ?? createAjv();
  const cacheSize = Math.max(1, options.cacheSize ?? 50);
  const cache = new Map<string, ValidateFunction>();

  const compile = (schema: JSONSchema): ValidateFunction => {
    const key = JSON.stringify(schema);
    const hit = cache.get(key);
    if (hit) {
      cache.delete(key);
      cache.set(key, hit);
      return hit;
    }
    const compiled = ajv.compile(schema);
    cache.set(key, compiled);
    for (const [oldKey, oldFn] of cache) {
      if (cache.size <= cacheSize) break;
      cache.delete(oldKey);
      ajv.removeSchema(oldFn.schema);
    }
    return compiled;
  };

  return {
    ajv,
    compile,
    validate(schema, data) {
      const fn = compile(schema);
      const valid = fn(data);
      // Ajv always sets `errors` when validation fails.
      return { valid, errors: valid ? [] : [...(fn.errors as ErrorObject[])] };
    },
  };
}

let shared: Validator | undefined;

/** The validator `validate` and `SchemaForm` use unless given another. Created on first use. */
export function getSharedValidator(): Validator {
  shared ??= createValidator();
  return shared;
}

/** Validates data against a schema with the shared validator. */
export function validate(schema: JSONSchema, data: unknown): ValidationResult {
  return getSharedValidator().validate(schema, data);
}
