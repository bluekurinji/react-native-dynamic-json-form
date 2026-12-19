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

export interface CreateAjvOptions extends Options {
  /**
   * Only accept `format: "uri"` values whose scheme is in this list, for example
   * `['https', 'mailto']`. Without it Ajv accepts any scheme, including `javascript:` and
   * `file:`. Case does not matter, and the list is not part of Ajv's own options.
   */
  allowedUriSchemes?: readonly string[];
}

/**
 * An Ajv instance for draft 2020-12 with every error reported, ajv-formats added, and a
 * `multipleOf` that is exact for decimal numbers (see isMultipleOf).
 *
 * `allErrors` is on so a form can show every problem at once. Ajv's own security notes
 * advise turning it off for schemas you do not trust, so pass `{ allErrors: false }` then.
 */
export function createAjv(options: CreateAjvOptions = {}): Ajv2020 {
  const { allowedUriSchemes, ...ajvOptions } = options;
  const ajv = new Ajv2020({ allErrors: true, strict: false, ...ajvOptions });
  addFormats(ajv);
  if (allowedUriSchemes) restrictUriSchemes(ajv, allowedUriSchemes);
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

/** Makes the `uri` format also require one of the schemes. */
function restrictUriSchemes(ajv: Ajv2020, schemes: readonly string[]): void {
  const allowed = new Set(schemes.map((scheme) => scheme.toLowerCase().replace(/:$/, '')));
  // ajv-formats installs `uri` as a function in its default (full) mode.
  const isUri = ajv.formats.uri as (value: string) => boolean;
  ajv.addFormat('uri', {
    type: 'string',
    validate: (value: string) => {
      const scheme = value.slice(0, value.indexOf(':')).toLowerCase();
      return isUri(value) && allowed.has(scheme);
    },
  });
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
