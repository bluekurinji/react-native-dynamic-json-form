/** JSON Schema primitive type names (draft 2020-12). */
export type JSONSchemaTypeName =
  'string' | 'number' | 'integer' | 'boolean' | 'array' | 'object' | 'null';

/**
 * The parts of a JSON Schema (draft 2020-12) this library reads.
 * Any other keyword is allowed and passed to Ajv untouched.
 */
export interface JSONSchema {
  $schema?: string;
  $id?: string;
  $ref?: string;
  $defs?: Record<string, JSONSchema>;
  title?: string;
  description?: string;
  type?: JSONSchemaTypeName | JSONSchemaTypeName[];
  default?: unknown;
  const?: unknown;
  enum?: unknown[];
  oneOf?: JSONSchema[];
  anyOf?: JSONSchema[];
  allOf?: JSONSchema[];
  properties?: Record<string, JSONSchema>;
  required?: string[];
  additionalProperties?: boolean | JSONSchema;
  patternProperties?: Record<string, JSONSchema>;
  items?: JSONSchema;
  minItems?: number;
  maxItems?: number;
  uniqueItems?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  format?: string;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
  multipleOf?: number;
  readOnly?: boolean;
  contentEncoding?: string;
  contentMediaType?: string;
  if?: JSONSchema;
  then?: JSONSchema;
  else?: JSONSchema;
  dependentSchemas?: Record<string, JSONSchema>;
  [keyword: string]: unknown;
}

/** uiSchema options for one field, in react-jsonschema-form naming. */
export interface UiFieldOptions {
  'ui:widget'?: string;
  'ui:title'?: string;
  'ui:description'?: string;
  'ui:placeholder'?: string;
  'ui:help'?: string;
  /** Message per JSON Schema keyword. `{name}` is replaced with the Ajv error param `name`. */
  'ui:errorMessages'?: Record<string, string>;
  'ui:disabled'?: boolean;
  'ui:readonly'?: boolean;
  'ui:autofocus'?: boolean;
  /**
   * For a password field: `new-password` when the user is choosing a password (sign-up, change
   * password), so the system can suggest one. Defaults to `current-password`.
   */
  'ui:autocomplete'?: 'current-password' | 'new-password';
}

/**
 * uiSchema for an object: its own `ui:order`, plus one entry per property.
 * A property entry is UiFieldOptions for a field, or a nested UiSchema for a nested object.
 */
export interface UiSchema extends UiFieldOptions {
  'ui:order'?: string[];
  [property: string]: unknown;
}

export type BuiltInWidget =
  | 'text'
  | 'textarea'
  | 'number'
  | 'integer'
  | 'email'
  | 'phone'
  | 'password'
  | 'date'
  | 'time'
  | 'select'
  | 'multiselect'
  | 'checkbox'
  | 'radio'
  | 'switch';

/** A built-in widget name, or the name of a custom widget passed through the `widgets` prop. */
export type WidgetName = BuiltInWidget | (string & {});

/** The user's preferred controls. Each preference applies only to the fields it is about. */
export interface Preferences {
  /** `calendar` uses the date picker; `typed` uses a text box. */
  dateInput?: 'calendar' | 'typed';
  /** For booleans. */
  booleanInput?: 'checkbox' | 'switch';
  /** For a single choice from a list, whatever its length. */
  choiceInput?: 'radio' | 'select';
  /** Read by the theme, not by widget choice. */
  largeText?: boolean;
  /**
   * How the form is laid out: the whole form (`full`, the default), or one field at a time,
   * swiping top to bottom (`steps-vertical`) or right to left (`steps-horizontal`).
   * The app's `layout` prop wins over this.
   */
  layout?: 'full' | 'steps-vertical' | 'steps-horizontal';
}

export type FieldType = 'string' | 'number' | 'integer' | 'boolean' | 'array';

export type OptionValue = string | number | boolean | null;

export interface FieldOption {
  value: OptionValue;
  label: string;
}

/**
 * A test on the values of one object, taken from `if`/`then`/`else` or `dependentSchemas`.
 * It holds when the test's result equals `holds`.
 */
export type FieldCondition = { path: string[]; holds: boolean } & (
  | {
      type: 'if';
      /** JSON Pointer to the `if` schema inside the validation schema. */
      pointer: string;
    }
  | {
      type: 'present';
      /** The property that must have a value, for `dependentSchemas`. */
      key: string;
    }
);

/** One renderable field, produced by parseSchema. */
export interface FieldDescriptor {
  /** React Hook Form name: property keys joined with dots, e.g. `address.city`. */
  name: string;
  /** Property keys from the root object to this field. */
  path: string[];
  /** JSON Pointer to the field's schema, e.g. `/properties/address/properties/city`. */
  schemaPath: string;
  type: FieldType;
  /** True when the schema also allows `null`. */
  nullable: boolean;
  /** The field's schema, with any local `$ref` resolved. */
  schema: JSONSchema;
  ui: UiFieldOptions;
  label: string;
  description?: string;
  placeholder?: string;
  help?: string;
  required: boolean;
  disabled: boolean;
  readonly: boolean;
  autofocus: boolean;
  format?: string;
  /** Choices, from `enum` or a `oneOf`/`anyOf` of `const`s (for arrays: from `items`). */
  options?: FieldOption[];
  /** Labels of the nested objects this field sits in, outermost first. */
  groups: string[];
  /**
   * The field is shown only while every condition holds (see applyConditions). Set for fields
   * that `then`, `else` or `dependentSchemas` add.
   */
  when?: FieldCondition[];
  /**
   * The field is also required while all conditions of any one group hold, for a `required`
   * list inside `then`, `else` or `dependentSchemas`.
   */
  requiredWhen?: FieldCondition[][];
}

export type UnsupportedFeatureKind =
  | 'conditional'
  | 'dependent-schemas'
  | 'additional-properties'
  | 'object-in-array'
  | 'array-items'
  | 'remote-ref'
  | 'unresolved-ref'
  | 'circular-ref'
  | 'file-upload'
  | 'unknown-type'
  | 'multiple-types'
  | 'null-type'
  | 'invalid-name'
  | 'schema-version'
  | 'root-not-object'
  | 'schema-too-complex'
  | 'unsafe-pattern';

/** A part of the schema the form cannot render yet. */
export interface UnsupportedFeature {
  kind: UnsupportedFeatureKind;
  /** JSON Pointer to the part of the schema that was skipped or ignored. */
  schemaPath: string;
  /** `skipped-field`: the field is not rendered. `ignored-keyword`: the keyword has no effect. */
  action: 'skipped-field' | 'ignored-keyword';
  /** Field name (dotted) when a field was skipped. */
  field?: string;
  message: string;
}

export interface FieldError {
  keyword: string;
  message: string;
  params: Record<string, unknown>;
}

export interface MappedErrors {
  /** One error per field name. */
  fields: Record<string, FieldError>;
  /** Errors that do not belong to any rendered field. */
  form: FieldError[];
}

export interface TranslateErrorInput {
  keyword: string;
  params: Record<string, unknown>;
  /** Field name, or undefined for a form-level error. */
  field?: string;
  label?: string;
  defaultMessage: string;
}

/** Returns a message, or undefined to keep the default. */
export type TranslateError = (error: TranslateErrorInput) => string | undefined;
