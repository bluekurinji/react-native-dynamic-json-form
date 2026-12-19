import type {
  FieldDescriptor,
  FieldOption,
  FieldType,
  JSONSchema,
  JSONSchemaTypeName,
  OptionValue,
  UiSchema,
  UnsupportedFeature,
  UnsupportedFeatureKind,
} from './types';
import { escapePointer, humanize, isPlainObject, resolvePointer } from './utils';
import { hardenSchema, isTooComplex, MAX_SCHEMA_DEPTH, MAX_SCHEMA_NODES } from './schemaSafety';

export const WARNING_PREFIX = '[react-native-dynamic-json-form]';

const DRAFT_2020_12 = 'https://json-schema.org/draft/2020-12/schema';

const TYPE_NAMES: ReadonlySet<string> = new Set<JSONSchemaTypeName>([
  'string',
  'number',
  'integer',
  'boolean',
  'array',
  'object',
  'null',
]);

export interface ParseOptions {
  /** Called once for each part of the schema that is skipped or ignored. */
  onUnsupported?: (feature: UnsupportedFeature) => void;
  /** Set to false to stop the console warning. Defaults to true. */
  warn?: boolean;
}

export interface ParsedSchema {
  /** Renderable fields, in display order. */
  fields: FieldDescriptor[];
  /** What was skipped or ignored, in the order it was found. */
  unsupported: UnsupportedFeature[];
  /**
   * The schema to validate against. It is the input schema, except that skipped fields
   * accept any value and are no longer required, and ignored keywords are removed, so a
   * form is never blocked by a rule for something it cannot show.
   */
  validationSchema: JSONSchema;
  /**
   * Paths (as arrays of keys) of the fields that were skipped. The validation schema accepts
   * anything there, so a form should drop any value at these paths before submitting.
   */
  skippedPaths: string[][];
}

interface Problem {
  kind: UnsupportedFeatureKind;
  reason: string;
}

interface Context {
  root: JSONSchema;
  unsupported: UnsupportedFeature[];
  skippedPaths: string[][];
  options: ParseOptions;
}

interface Resolved {
  schema: JSONSchema;
  /** Local references followed on the way here, to detect cycles. */
  seen: ReadonlySet<string>;
}

interface PropertyInput {
  key: string;
  raw: unknown;
  schemaPath: string;
  path: string[];
  ui: UiSchema;
  groups: string[];
  required: boolean;
  seen: ReadonlySet<string>;
}

type PropertyOutcome =
  | { ok: true; fields: FieldDescriptor[]; validation?: JSONSchema }
  | { ok: false; problem: Problem };

/**
 * Turns a JSON Schema and an optional uiSchema into an ordered list of renderable fields.
 *
 * Parts of the schema that version 1 cannot render are skipped, not rejected: each one is
 * reported through `console.warn` and `options.onUnsupported`, and listed in `unsupported`.
 */
export function parseSchema(
  schema: JSONSchema,
  uiSchema: UiSchema = {},
  options: ParseOptions = {},
): ParsedSchema {
  const root: JSONSchema = isPlainObject(schema) ? schema : {};
  const ctx: Context = { root, unsupported: [], skippedPaths: [], options };
  const empty = (): ParsedSchema => ({
    fields: [],
    unsupported: ctx.unsupported,
    validationSchema: {},
    skippedPaths: [],
  });

  if (isTooComplex(schema)) {
    report(ctx, {
      kind: 'schema-too-complex',
      action: 'skipped-field',
      schemaPath: '',
      message: `Skipped the whole form: the schema is nested more than ${MAX_SCHEMA_DEPTH} levels deep or has more than ${MAX_SCHEMA_NODES} parts.`,
    });
    return empty();
  }

  if (typeof root.$schema === 'string' && !isDraft202012(root.$schema)) {
    report(ctx, {
      kind: 'schema-version',
      action: 'ignored-keyword',
      schemaPath: '/$schema',
      message: `Ignored $schema "${root.$schema}": only draft 2020-12 is supported, so the schema is read as draft 2020-12.`,
    });
  }

  const resolved = resolveRefs(ctx, root, new Set());
  if ('problem' in resolved) {
    report(ctx, {
      kind: resolved.problem.kind,
      action: 'skipped-field',
      schemaPath: '',
      message: `Skipped the whole form: ${resolved.problem.reason}.`,
    });
    return empty();
  }

  const typed = detectType(resolved.schema);
  if ('problem' in typed || typed.type !== 'object') {
    report(ctx, {
      kind: 'root-not-object',
      action: 'skipped-field',
      schemaPath: '',
      message: 'Skipped the whole form: the root schema must be an object with properties.',
    });
    return empty();
  }

  const { fields, validation } = walkObject(ctx, resolved, '', [], uiSchema, []);
  // A root that was a $ref lost its own $defs when it was replaced by its target.
  for (const key of ['$defs', 'definitions'] as const) {
    if (root[key] !== undefined && resolved.schema !== root) {
      validation[key] = { ...(root[key] as object), ...(validation[key] as object | undefined) };
    }
  }
  delete validation.$schema;
  delete validation.$id;
  const safe = hardenSchema(validation, {
    unsafePattern: (schemaPath, pattern) => {
      report(ctx, {
        kind: 'unsafe-pattern',
        action: 'ignored-keyword',
        schemaPath,
        message: `Ignored the pattern at ${schemaPath} (${describePattern(pattern)}): it is invalid or could make validation very slow.`,
      });
    },
  });
  return {
    fields,
    unsupported: ctx.unsupported,
    validationSchema: safe,
    skippedPaths: ctx.skippedPaths,
  };
}

function describePattern(pattern: string): string {
  return pattern.length > 60 ? `${pattern.slice(0, 57)}...` : pattern;
}

/**
 * Orders property keys by `ui:order`, following react-jsonschema-form: `*` stands for every
 * key not listed; without `*`, unlisted keys go last. Unknown and repeated names are ignored.
 */
export function orderKeys(keys: string[], order: unknown): string[] {
  if (!Array.isArray(order)) return keys;
  const known = new Set(keys);
  const listed = [
    ...new Set(
      order.filter((k): k is string => typeof k === 'string' && (k === '*' || known.has(k))),
    ),
  ];
  const rest = keys.filter((k) => !listed.includes(k));
  const star = listed.indexOf('*');
  if (star === -1) return [...listed, ...rest];
  return [...listed.slice(0, star), ...rest, ...listed.slice(star + 1)];
}

/** A choice's label from its value. An empty string gets "(empty)" so it can be seen and tapped. */
function optionLabel(value: OptionValue): string {
  return value === '' ? '(empty)' : String(value);
}

/** Choices from `enum`, or from a `oneOf`/`anyOf` whose entries are all `const`. */
export function getOptions(schema: JSONSchema): FieldOption[] | undefined {
  if (Array.isArray(schema.enum)) {
    const values = schema.enum;
    if (values.length === 0 || !values.every(isOptionValue)) return undefined;
    return values.map((value) => ({ value, label: optionLabel(value) }));
  }
  const list = schema.oneOf ?? schema.anyOf;
  if (!Array.isArray(list) || list.length === 0) return undefined;
  const options: FieldOption[] = [];
  for (const entry of list) {
    if (!isPlainObject(entry) || !isOptionValue(entry.const)) return undefined;
    const label = typeof entry.title === 'string' ? entry.title : optionLabel(entry.const);
    options.push({ value: entry.const, label });
  }
  return options;
}

function walkObject(
  ctx: Context,
  resolved: Resolved,
  schemaPath: string,
  prefix: string[],
  ui: UiSchema,
  groups: string[],
): { fields: FieldDescriptor[]; validation: JSONSchema } {
  const { schema, seen } = resolved;
  const at = schemaPath === '' ? '/' : schemaPath;
  const validation: JSONSchema = { ...schema };

  if (schema.if !== undefined || schema.then !== undefined || schema.else !== undefined) {
    report(ctx, {
      kind: 'conditional',
      action: 'ignored-keyword',
      schemaPath,
      message: `Ignored if/then/else at ${at}: conditional fields are not supported yet.`,
    });
    delete validation.if;
    delete validation.then;
    delete validation.else;
  }
  if (schema.dependentSchemas !== undefined) {
    report(ctx, {
      kind: 'dependent-schemas',
      action: 'ignored-keyword',
      schemaPath: `${schemaPath}/dependentSchemas`,
      message: `Ignored dependentSchemas at ${at}: it is not supported yet.`,
    });
    delete validation.dependentSchemas;
  }
  if (isPlainObject(schema.additionalProperties) || schema.patternProperties !== undefined) {
    report(ctx, {
      kind: 'additional-properties',
      action: 'ignored-keyword',
      schemaPath,
      message: `Ignored additionalProperties/patternProperties schemas at ${at}: properties with free-form names cannot be shown yet.`,
    });
  }

  const properties = isPlainObject(schema.properties) ? schema.properties : {};
  const required = Array.isArray(schema.required) ? schema.required : [];
  const nextProperties: Record<string, JSONSchema> = { ...properties };
  const skipped = new Set<string>();
  const fields: FieldDescriptor[] = [];

  for (const key of orderKeys(Object.keys(properties), ui['ui:order'])) {
    const input: PropertyInput = {
      key,
      raw: properties[key],
      schemaPath: `${schemaPath}/properties/${escapePointer(key)}`,
      path: [...prefix, key],
      ui: childUi(ui, key),
      groups,
      required: required.includes(key),
      seen,
    };
    const outcome = parseProperty(ctx, input);
    if (!outcome.ok) {
      const name = input.path.join('.');
      report(ctx, {
        kind: outcome.problem.kind,
        action: 'skipped-field',
        schemaPath: input.schemaPath,
        field: name,
        message: `Skipped field "${name}" (${input.schemaPath}): ${outcome.problem.reason}.`,
      });
      nextProperties[key] = {};
      skipped.add(key);
      ctx.skippedPaths.push(input.path);
      continue;
    }
    fields.push(...outcome.fields);
    if (outcome.validation) nextProperties[key] = outcome.validation;
  }

  if (isPlainObject(schema.properties)) validation.properties = nextProperties;
  if (skipped.size > 0 && Array.isArray(schema.required)) {
    validation.required = required.filter((key) => !skipped.has(key));
  }
  return { fields, validation };
}

function parseProperty(ctx: Context, input: PropertyInput): PropertyOutcome {
  const { key, raw } = input;
  if (key === '' || key.includes('.')) {
    return fail(
      'invalid-name',
      'property names that are empty or contain "." cannot be form fields',
    );
  }
  if (!isPlainObject(raw)) return fail('unknown-type', 'its schema is not an object');

  const resolved = resolveRefs(ctx, raw, input.seen);
  if ('problem' in resolved) return { ok: false, problem: resolved.problem };
  const { schema } = resolved;

  const typed = detectType(schema);
  if ('problem' in typed) return { ok: false, problem: typed.problem };

  if (typed.type === 'object') {
    if (!isPlainObject(schema.properties)) {
      return fail(
        'additional-properties',
        'objects without listed properties are not supported yet',
      );
    }
    const group = labelFor(input.ui, schema, key);
    const child = walkObject(ctx, resolved, input.schemaPath, input.path, input.ui, [
      ...input.groups,
      group,
    ]);
    return { ok: true, fields: child.fields, validation: child.validation };
  }

  let options: FieldOption[] | undefined;
  if (typed.type === 'array') {
    if (!isPlainObject(schema.items)) {
      return fail('array-items', 'arrays need an items schema with a list of choices');
    }
    const items = resolveRefs(ctx, schema.items, resolved.seen);
    if ('problem' in items) return { ok: false, problem: items.problem };
    const itemType = detectType(items.schema);
    if ('type' in itemType && itemType.type === 'object') {
      return fail('object-in-array', 'objects inside arrays are not supported yet');
    }
    options = getOptions(items.schema);
    if (!options) {
      return fail(
        'array-items',
        'arrays are only supported as a choice from a list (items with enum, or oneOf/anyOf of const)',
      );
    }
  } else {
    options = getOptions(schema);
  }

  if (typed.type === 'string' && isFileUpload(schema)) {
    return fail('file-upload', 'file upload is not supported yet');
  }

  return { ok: true, fields: [buildField(input, schema, typed.type, typed.nullable, options)] };
}

function buildField(
  input: PropertyInput,
  schema: JSONSchema,
  type: FieldType,
  nullable: boolean,
  options: FieldOption[] | undefined,
): FieldDescriptor {
  const { ui } = input;
  const field: FieldDescriptor = {
    name: input.path.join('.'),
    path: input.path,
    schemaPath: input.schemaPath,
    type,
    nullable,
    schema,
    ui,
    label: labelFor(ui, schema, input.key),
    required: input.required,
    disabled: ui['ui:disabled'] === true,
    readonly: ui['ui:readonly'] === true || schema.readOnly === true,
    autofocus: ui['ui:autofocus'] === true,
    groups: input.groups,
  };
  const description = text(ui['ui:description']) ?? text(schema.description);
  if (description !== undefined) field.description = description;
  const placeholder = text(ui['ui:placeholder']);
  if (placeholder !== undefined) field.placeholder = placeholder;
  const help = text(ui['ui:help']);
  if (help !== undefined) field.help = help;
  const format = text(schema.format);
  if (format !== undefined) field.format = format;
  if (options) field.options = options;
  return field;
}

function resolveRefs(
  ctx: Context,
  schema: JSONSchema,
  seen: ReadonlySet<string>,
): Resolved | { problem: Problem } {
  let current = schema;
  const chain = new Set(seen);
  while (typeof current.$ref === 'string') {
    const ref = current.$ref;
    if (!ref.startsWith('#')) {
      return { problem: { kind: 'remote-ref', reason: `remote $ref "${ref}" is not supported` } };
    }
    if (chain.has(ref)) {
      return { problem: { kind: 'circular-ref', reason: `$ref "${ref}" refers back to itself` } };
    }
    const target = resolvePointer(ctx.root, ref);
    if (!target) {
      return {
        problem: { kind: 'unresolved-ref', reason: `$ref "${ref}" could not be resolved` },
      };
    }
    chain.add(ref);
    const siblings: JSONSchema = { ...current };
    delete siblings.$ref;
    current = { ...target, ...siblings };
  }
  return { schema: current, seen: chain };
}

type EditableType = Exclude<JSONSchemaTypeName, 'null'>;

function detectType(
  schema: JSONSchema,
): { type: EditableType; nullable: boolean } | { problem: Problem } {
  const declared: unknown = schema.type;
  if (Array.isArray(declared)) {
    const names = declared.filter((t): t is string => typeof t === 'string');
    const nonNull = names.filter((t) => t !== 'null');
    if (nonNull.length > 1) {
      return {
        problem: {
          kind: 'multiple-types',
          reason: `more than one type (${nonNull.join(', ')}) is not supported`,
        },
      };
    }
    return checkType(nonNull[0] ?? 'null', nonNull.length < names.length);
  }
  if (declared !== undefined) return checkType(declared, false);

  if (isPlainObject(schema.properties)) return { type: 'object', nullable: false };
  const options = getOptions(schema);
  if (options) {
    const values = options.map((o) => o.value);
    const nonNull = values.filter((v) => v !== null);
    const kinds = new Set(nonNull.map((v) => typeof v));
    const [only] = [...kinds];
    if (kinds.size === 1 && (only === 'string' || only === 'number' || only === 'boolean')) {
      return { type: only, nullable: nonNull.length < values.length };
    }
  }
  return { problem: { kind: 'unknown-type', reason: 'its type could not be determined' } };
}

function checkType(
  name: unknown,
  nullable: boolean,
): { type: EditableType; nullable: boolean } | { problem: Problem } {
  if (name === 'null') {
    return {
      problem: { kind: 'null-type', reason: 'a field that can only be null cannot be edited' },
    };
  }
  if (typeof name !== 'string' || !TYPE_NAMES.has(name)) {
    return { problem: { kind: 'unknown-type', reason: 'its type could not be determined' } };
  }
  return { type: name as EditableType, nullable };
}

function isFileUpload(schema: JSONSchema): boolean {
  return (
    schema.contentEncoding !== undefined ||
    schema.contentMediaType !== undefined ||
    schema.format === 'data-url' ||
    schema.format === 'binary'
  );
}

function isOptionValue(value: unknown): value is OptionValue {
  return (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  );
}

function isDraft202012(uri: string): boolean {
  return uri.replace(/#$/, '').replace(/^http:/, 'https:') === DRAFT_2020_12;
}

function childUi(ui: UiSchema, key: string): UiSchema {
  const value = ui[key];
  return isPlainObject(value) ? value : {};
}

function labelFor(ui: UiSchema, schema: JSONSchema, key: string): string {
  return text(ui['ui:title']) ?? text(schema.title) ?? humanize(key);
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function fail(kind: UnsupportedFeatureKind, reason: string): PropertyOutcome {
  return { ok: false, problem: { kind, reason } };
}

function report(ctx: Context, feature: UnsupportedFeature): void {
  ctx.unsupported.push(feature);
  if (ctx.options.warn !== false) {
    // Read through globalThis: the core has no DOM or Node typings.
    (globalThis as unknown as { console: { warn(message: string): void } }).console.warn(
      `${WARNING_PREFIX} ${feature.message}`,
    );
  }
  ctx.options.onUnsupported?.(feature);
}
