import type { ErrorObject } from 'ajv';
import { chooseWidget } from './chooseWidget';
import type { FieldDescriptor, FieldError, MappedErrors, TranslateError } from './types';
import { isPlainObject, unescapePointer } from './utils';

export interface MapErrorsOptions {
  /** Called when the field has no `ui:errorMessages` entry for the keyword. */
  translateError?: TranslateError;
}

/** Keywords whose error points at the parent object and names the missing property. */
const MISSING_PROPERTY_KEYWORDS: ReadonlySet<string> = new Set(['required', 'dependentRequired']);

/**
 * Turns Ajv errors into one message per field.
 *
 * Message order: the field's `ui:errorMessages[keyword]`, then `translateError`, then the
 * plain-English default. When a field has several errors, the one from the outermost schema
 * keyword wins (so a failed `oneOf` is reported, not each failed branch).
 * Errors that belong to no rendered field are returned in `form`.
 */
export function mapErrors(
  errors: readonly ErrorObject[],
  fields: readonly FieldDescriptor[],
  options: MapErrorsOptions = {},
): MappedErrors {
  const byName = new Map(fields.map((field) => [field.name, field]));
  const chosen = new Map<string, { error: ErrorObject; depth: number }>();
  const form: FieldError[] = [];

  for (const error of errors) {
    // Ajv adds "must match then/else schema" after the errors of the branch itself.
    if (error.keyword === 'if') continue;
    const field = findField(fieldSegments(error), byName);
    if (!field) {
      form.push(toFieldError(error, undefined, options));
      continue;
    }
    const depth = error.schemaPath.split('/').length;
    const current = chosen.get(field.name);
    if (!current || depth < current.depth) chosen.set(field.name, { error, depth });
  }

  const result: Record<string, FieldError> = {};
  for (const [name, { error }] of chosen) {
    result[name] = toFieldError(error, byName.get(name), options);
  }
  return { fields: result, form };
}

/** The plain-English message for an Ajv keyword and its params. */
export function defaultErrorMessage(keyword: string, params: Record<string, unknown>): string {
  const limit = params.limit;
  switch (keyword) {
    case 'required':
    case 'dependentRequired':
      return 'This field is required.';
    case 'minLength':
      return `Must be at least ${formatValue(limit)} ${plural(limit, 'character')}.`;
    case 'maxLength':
      return `Must be at most ${formatValue(limit)} ${plural(limit, 'character')}.`;
    case 'minimum':
      return `Must be ${formatValue(limit)} or more.`;
    case 'maximum':
      return `Must be ${formatValue(limit)} or less.`;
    case 'exclusiveMinimum':
      return `Must be more than ${formatValue(limit)}.`;
    case 'exclusiveMaximum':
      return `Must be less than ${formatValue(limit)}.`;
    case 'multipleOf':
      return `Must be a multiple of ${formatValue(params.multipleOf)}.`;
    case 'pattern':
      return 'Is not in the expected format.';
    case 'format':
      return formatMessage(params.format);
    case 'enum':
    case 'oneOf':
    case 'anyOf':
      return 'Choose one of the allowed options.';
    case 'const':
      return params.allowedValue === undefined
        ? 'Does not match.'
        : `Must be ${formatValue(params.allowedValue)}.`;
    case 'minItems':
      return `Choose at least ${formatValue(limit)} ${plural(limit, 'item')}.`;
    case 'maxItems':
      return `Choose at most ${formatValue(limit)} ${plural(limit, 'item')}.`;
    case 'uniqueItems':
      return 'Each item can only be chosen once.';
    case 'type':
      return typeMessage(params.type);
    // ajv-formats' limits, for dates and times.
    case 'formatMinimum':
      return `Must be ${formatValue(limit)} or later.`;
    case 'formatMaximum':
      return `Must be ${formatValue(limit)} or earlier.`;
    case 'formatExclusiveMinimum':
      return `Must be after ${formatValue(limit)}.`;
    case 'formatExclusiveMaximum':
      return `Must be before ${formatValue(limit)}.`;
    default:
      return 'This value is not valid.';
  }
}

/** Replaces `{name}` with `params.name`; unknown names are left as they are. */
export function interpolate(template: string, params: Record<string, unknown>): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name) ? formatValue(params[name]) : match,
  );
}

function fieldSegments(error: ErrorObject): string[] {
  const segments = error.instancePath.split('/').slice(1).map(unescapePointer);
  const missing: unknown = error.params.missingProperty;
  if (MISSING_PROPERTY_KEYWORDS.has(error.keyword) && typeof missing === 'string') {
    segments.push(missing);
  }
  return segments;
}

/** The field at the path, or the nearest enclosing field (e.g. `tags` for `/tags/0`). */
function findField(
  segments: string[],
  byName: Map<string, FieldDescriptor>,
): FieldDescriptor | undefined {
  for (let length = segments.length; length > 0; length -= 1) {
    const field = byName.get(segments.slice(0, length).join('.'));
    if (field) return field;
  }
  return undefined;
}

function toFieldError(
  error: ErrorObject,
  field: FieldDescriptor | undefined,
  options: MapErrorsOptions,
): FieldError {
  const params = scrubParams(error.params as Record<string, unknown>, field);
  const custom = customMessage(field, error.keyword);
  if (custom !== undefined) {
    return { keyword: error.keyword, message: interpolate(custom, params), params };
  }
  const defaultMessage = defaultErrorMessage(error.keyword, params);
  const translated = options.translateError?.({
    keyword: error.keyword,
    params,
    field: field?.name,
    label: field?.label,
    defaultMessage,
  });
  return { keyword: error.keyword, message: translated ?? defaultMessage, params };
}

/**
 * A password field's `const` and `enum` params hold the secret it is compared with, and
 * would end up in the message, the error object and the logs. They are dropped.
 */
function scrubParams(
  params: Record<string, unknown>,
  field: FieldDescriptor | undefined,
): Record<string, unknown> {
  if (!field || chooseWidget(field) !== 'password') return params;
  const rest = { ...params };
  delete rest.allowedValue;
  delete rest.allowedValues;
  return rest;
}

function customMessage(field: FieldDescriptor | undefined, keyword: string): string | undefined {
  const messages: unknown = field?.ui['ui:errorMessages'];
  if (!isPlainObject(messages)) return undefined;
  const message = messages[keyword];
  return typeof message === 'string' ? message : undefined;
}

function formatMessage(format: unknown): string {
  switch (format) {
    case 'email':
      return 'Enter a valid email address.';
    case 'date':
      return 'Enter a valid date (YYYY-MM-DD).';
    case 'time':
      return 'Enter a valid time.';
    case 'date-time':
      return 'Enter a valid date and time.';
    case 'uri':
      return 'Enter a valid web address.';
    default:
      return typeof format === 'string'
        ? `Must be a valid ${format}.`
        : 'Is not in the expected format.';
  }
}

function typeMessage(type: unknown): string {
  switch (String(type).split(',')[0]) {
    case 'string':
      return 'Must be text.';
    case 'number':
      return 'Must be a number.';
    case 'integer':
      return 'Must be a whole number.';
    case 'boolean':
      return 'Must be true or false.';
    case 'array':
      return 'Must be a list.';
    default:
      return 'Has the wrong type.';
  }
}

function plural(count: unknown, word: string): string {
  return count === 1 ? word : `${word}s`;
}

function formatValue(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(formatValue).join(', ');
  return value === undefined ? 'undefined' : JSON.stringify(value);
}
