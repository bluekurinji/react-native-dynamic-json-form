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
import { isPlainObject, resolvePointer } from '../core/utils';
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
 * Values are cleaned first (see cleanValues and pruneValues). On success React Hook Form
 * receives the cleaned values, which is what `onSubmit` gets. Errors for fields that are not rendered go
 * to `errors.root`, with the full list in `errors.root.formErrors`.
 */
export function createSchemaResolver(options: SchemaResolverOptions): Resolver {
  const { fields, validationSchema, translateError } = options;
  const validator = options.validator ?? getSharedValidator();

  return (values) => {
    const data = pruneValues(cleanValues(values), validationSchema);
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

/**
 * Values shaped for the schema before validation, without changing anything the user sees:
 * - an optional nested object left empty is removed, so an untouched optional section (say a
 *   billing address) does not demand its required fields;
 * - keys an object's schema forbids (`additionalProperties: false`) are removed, such as
 *   extra keys in `formData` from a server; the form cannot show them, so they must not block it.
 */
export function pruneValues(
  values: Record<string, unknown>,
  schema: JSONSchema,
): Record<string, unknown> {
  const pruned = prune(values, schema, schema);
  return isPlainObject(pruned) ? pruned : {};
}

function prune(value: unknown, node: JSONSchema, root: JSONSchema): unknown {
  const schema = deref(node, root);
  if (!isPlainObject(value) || !schema) return value;
  const properties = isPlainObject(schema.properties) ? schema.properties : {};
  const patterns = isPlainObject(schema.patternProperties)
    ? Object.keys(schema.patternProperties)
    : [];
  const required = Array.isArray(schema.required) ? schema.required : [];
  const result: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    const property = Object.prototype.hasOwnProperty.call(properties, key)
      ? properties[key]
      : undefined;
    if (!isPlainObject(property)) {
      const allowed =
        schema.additionalProperties !== false || patterns.some((p) => matches(p, key));
      if (allowed) result[key] = item;
      continue;
    }
    const next = prune(item, property, root);
    const emptyObject = isPlainObject(next) && Object.keys(next).length === 0;
    if (emptyObject && !required.includes(key)) continue;
    result[key] = next;
  }
  return result;
}

/** Whether a patternProperties regex matches; an invalid pattern matches nothing. */
function matches(pattern: string, key: string): boolean {
  try {
    return new RegExp(pattern, 'u').test(key);
  } catch {
    return false;
  }
}

/** The schema behind local `$ref`s, or undefined when it cannot be followed. */
function deref(node: JSONSchema, root: JSONSchema): JSONSchema | undefined {
  let current = node;
  const chain = new Set<string>();
  while (typeof current.$ref === 'string') {
    const ref = current.$ref;
    if (chain.has(ref)) return undefined;
    chain.add(ref);
    const target = resolvePointer(root, ref);
    if (!target) return undefined;
    const siblings: JSONSchema = { ...current };
    delete siblings.$ref;
    current = { ...target, ...siblings };
  }
  return current;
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
