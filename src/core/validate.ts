import type { ErrorObject, Options, ValidateFunction } from 'ajv';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import type { JSONSchema } from './types';

export type { ErrorObject } from 'ajv';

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

/** An Ajv instance for draft 2020-12 with every error reported and ajv-formats added. */
export function createAjv(options: Options = {}): Ajv2020 {
  const ajv = new Ajv2020({ allErrors: true, strict: false, ...options });
  addFormats(ajv);
  return ajv;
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
