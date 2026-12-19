import type {
  FieldError as HookFieldError,
  FieldErrors,
  FieldValues,
  Resolver,
} from 'react-hook-form';
import { mapErrors } from '../core/mapErrors';
import { WARNING_PREFIX } from '../core/parseSchema';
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
  /**
   * parseSchema's `skippedPaths`. Values at these paths are removed before validation, because
   * the schema accepts anything there and the form never checked them.
   */
  skippedPaths?: readonly (readonly string[])[];
  /**
   * Remove every value that is not a rendered field before validating and submitting, so
   * extra keys in `formData` (or set through `form.setValue`) never reach `onSubmit`.
   * Defaults to false.
   */
  stripUnknownFields?: boolean;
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

/** Shown for the whole form when the schema cannot be compiled. It never includes the schema or the input. */
export const INVALID_SCHEMA_MESSAGE =
  'This form cannot be validated because its schema is not valid.';

/**
 * A React Hook Form resolver that validates with Ajv against the JSON Schema directly and
 * writes messages through mapErrors, so `ui:errorMessages` and `translateError` apply.
 *
 * Values are cleaned first (see cleanValues and pruneValues). On success React Hook Form
 * receives the cleaned values, which is what `onSubmit` gets. Errors for fields that are not rendered go
 * to `errors.root`, with the full list in `errors.root.formErrors`. A schema Ajv cannot
 * compile gives one root error instead of throwing.
 */
export function createSchemaResolver(options: SchemaResolverOptions): Resolver {
  const { fields, validationSchema, translateError, skippedPaths = [] } = options;
  const validator = options.validator ?? getSharedValidator();
  const fieldPaths = options.stripUnknownFields ? fields.map((f) => f.name.split('.')) : undefined;
  let warned = false;

  return (values) => {
    let cleaned = cleanValues(values);
    for (const path of skippedPaths) cleaned = removePath(cleaned, path);
    if (fieldPaths) cleaned = keepPaths(cleaned, fieldPaths);
    const data = pruneValues(cleaned, validationSchema);
    let result: ReturnType<Validator['validate']>;
    try {
      result = validator.validate(validationSchema, data);
    } catch {
      // Ajv throws on a schema it cannot compile. The message can quote the schema, so it is not shown.
      if (!warned) {
        warned = true;
        console.warn(`${WARNING_PREFIX} ${INVALID_SCHEMA_MESSAGE}`);
      }
      const error: FieldError = { keyword: 'schema', message: INVALID_SCHEMA_MESSAGE, params: {} };
      return { values: {}, errors: toHookErrors({ fields: {}, form: [error] }) };
    }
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

/** A copy of `values` without the value at `path`. */
function removePath(
  values: Record<string, unknown>,
  path: readonly string[],
): Record<string, unknown> {
  const [head, ...rest] = path;
  if (head === undefined || !Object.prototype.hasOwnProperty.call(values, head)) return values;
  const child = values[head];
  if (rest.length === 0) {
    return Object.fromEntries(Object.entries(values).filter(([key]) => key !== head));
  }
  return isPlainObject(child) ? { ...values, [head]: removePath(child, rest) } : values;
}

/** A copy of `values` with only the values at the given paths. */
function keepPaths(
  values: Record<string, unknown>,
  paths: readonly (readonly string[])[],
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  const groups = new Map<string, string[][]>();
  for (const [head, ...rest] of paths) {
    if (head === undefined || !Object.prototype.hasOwnProperty.call(values, head)) continue;
    groups.set(head, [...(groups.get(head) ?? []), rest]);
  }
  for (const [head, rests] of groups) {
    const child = values[head];
    const deeper = rests.filter((rest) => rest.length > 0);
    result[head] =
      rests.some((rest) => rest.length === 0) || !isPlainObject(child)
        ? child
        : keepPaths(child, deeper);
  }
  return result;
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
