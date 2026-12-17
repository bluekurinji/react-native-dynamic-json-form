import type {
  FieldError as HookFieldError,
  FieldErrors,
  FieldValues,
  Resolver,
} from 'react-hook-form';
import { mapErrors } from '../core/mapErrors';
import type {
  FieldDescriptor,
  FieldError,
  JSONSchema,
  MappedErrors,
  TranslateError,
} from '../core/types';
import { isPlainObject } from '../core/utils';
import { getSharedValidator, type Validator } from '../core/validate';

export interface SchemaResolverOptions {
  /** Rendered fields, from parseSchema. Errors for other paths become form errors. */
  fields: readonly FieldDescriptor[];
  /** parseSchema's `validationSchema`. */
  validationSchema: JSONSchema;
  translateError?: TranslateError;
  /** Defaults to the shared validator, so each schema is compiled once per app. */
  validator?: Validator;
}

/** A React Hook Form error that keeps the JSON Schema keyword's params. */
export interface SchemaHookError extends HookFieldError {
  params?: Record<string, unknown>;
}

/** The `errors.root` entry for errors that belong to no rendered field. */
export interface SchemaRootError extends HookFieldError {
  formErrors?: FieldError[];
}

/**
 * A React Hook Form resolver that validates with Ajv against the JSON Schema directly and
 * writes messages through mapErrors, so `ui:errorMessages` and `translateError` apply.
 *
 * Values are cleaned first (`undefined` removed). On success React Hook Form receives the
 * cleaned values, which is what `onSubmit` gets. Errors for fields that are not rendered go
 * to `errors.root`, with the full list in `errors.root.formErrors`.
 */
export function createSchemaResolver(options: SchemaResolverOptions): Resolver {
  const { fields, validationSchema, translateError } = options;
  const validator = options.validator ?? getSharedValidator();

  return (values) => {
    const data = cleanValues(values);
    const result = validator.validate(validationSchema, data);
    if (result.valid) return { values: data, errors: {} };
    const mapped = mapErrors(result.errors, fields, { translateError });
    return { values: {}, errors: toHookErrors(mapped) };
  };
}

/** Mapped errors in React Hook Form's nested shape (`address.city` → `{ address: { city } }`). */
export function toHookErrors(mapped: MappedErrors): FieldErrors {
  const errors: Record<string, unknown> = {};
  for (const [name, error] of Object.entries(mapped.fields)) {
    const hookError: SchemaHookError = {
      type: error.keyword,
      message: error.message,
      params: error.params,
    };
    setPath(errors, name.split('.'), hookError);
  }
  const [first] = mapped.form;
  if (first) {
    const root: SchemaRootError = {
      type: first.keyword,
      message: mapped.form.map((error) => error.message).join('\n'),
      formErrors: mapped.form,
    };
    errors.root = root;
  }
  return errors as FieldErrors;
}

/** React Hook Form's current errors, back in the library's shape. */
export function fromHookErrors(
  errors: FieldErrors,
  fields: readonly Pick<FieldDescriptor, 'name'>[],
): MappedErrors {
  const result: MappedErrors = { fields: {}, form: [] };
  for (const field of fields) {
    const error = getPath(errors, field.name.split('.'));
    if (!isPlainObject(error) || typeof error.message !== 'string') continue;
    result.fields[field.name] = {
      keyword: typeof error.type === 'string' ? error.type : 'custom',
      message: error.message,
      params: isPlainObject(error.params) ? error.params : {},
    };
  }
  const root = errors.root as SchemaRootError | undefined;
  if (root?.formErrors) result.form = [...root.formErrors];
  else if (typeof root?.message === 'string') {
    result.form = [{ keyword: String(root.type), message: root.message, params: {} }];
  }
  return result;
}

/** A copy of form values without `undefined`, ready for validation and `onSubmit`. */
export function cleanValues(values: FieldValues): Record<string, unknown> {
  const cleaned = clean(values);
  return isPlainObject(cleaned) ? cleaned : {};
}

function clean(value: unknown): unknown {
  if (Array.isArray(value)) return value.filter((item) => item !== undefined).map(clean);
  if (!isPlainObject(value)) return value;
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    if (item !== undefined) result[key] = clean(item);
  }
  return result;
}

function setPath(target: Record<string, unknown>, path: string[], value: unknown): void {
  let node = target;
  path.forEach((key, index) => {
    if (index === path.length - 1) {
      node[key] = value;
      return;
    }
    const next = node[key];
    const child = isPlainObject(next) ? next : {};
    node[key] = child;
    node = child;
  });
}

function getPath(source: unknown, path: string[]): unknown {
  let node = source;
  for (const key of path) {
    if (!isPlainObject(node)) return undefined;
    node = node[key];
  }
  return node;
}
