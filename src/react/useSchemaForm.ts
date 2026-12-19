import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm, type FieldErrors, type UseFormReturn } from 'react-hook-form';
import { chooseWidget } from '../core/chooseWidget';
import { applyConditions } from '../core/conditions';
import { getDefaultValues } from '../core/defaults';
import { WARNING_PREFIX, parseSchema } from '../core/parseSchema';
import type {
  FieldDescriptor,
  JSONSchema,
  MappedErrors,
  Preferences,
  TranslateError,
  UiSchema,
  UnsupportedFeature,
  WidgetName,
} from '../core/types';
import { isPlainObject } from '../core/utils';
import { getSharedValidator, type Validator } from '../core/validate';
import { parseNumber, resolveWidget } from '../widgets';
import type { WidgetComponent, Widgets } from '../widgets/types';
import { cleanValues, createSchemaResolver, fromHookErrors } from './resolver';

export interface UseSchemaFormOptions {
  schema: JSONSchema;
  uiSchema?: UiSchema;
  /** Initial values; schema `default`s fill the rest. */
  formData?: Record<string, unknown>;
  preferences?: Preferences;
  /** Replace built-in widgets or add new ones. */
  widgets?: Widgets;
  translateError?: TranslateError;
  /** Called for each part of the schema that cannot be rendered. */
  onUnsupported?: (feature: UnsupportedFeature) => void;
  /** Set to false to stop console warnings. Defaults to true. */
  warn?: boolean;
  /** Your own validator, e.g. with extra formats. Defaults to the shared one. */
  validator?: Validator;
  /**
   * Drop every value that is not a rendered field (extra keys in `formData`, for example)
   * before validating, so it never reaches `onSubmit`. Defaults to false.
   */
  stripUnknownFields?: boolean;
}

/** A field ready to render: its description, chosen widget name and component. */
export interface SchemaField extends FieldDescriptor {
  widget: WidgetName;
  Component: WidgetComponent;
}

export interface UseSchemaFormResult {
  /** The React Hook Form instance, for anything this hook does not cover. */
  form: UseFormReturn;
  /** Fields to render, in display order. */
  fields: SchemaField[];
  /** What was skipped or ignored. */
  unsupported: UnsupportedFeature[];
  validationSchema: JSONSchema;
  /** Validates everything; calls onValid with the cleaned data or onInvalid with the errors. */
  submit: (
    onValid: (data: Record<string, unknown>) => unknown,
    onInvalid?: (errors: MappedErrors) => unknown,
  ) => Promise<void>;
  /** Back to the initial values, or to the given values. */
  reset: (values?: Record<string, unknown>) => void;
  /** Current values without `undefined`. */
  getValues: () => Record<string, unknown>;
  /** React Hook Form errors in the library's shape. */
  toErrors: (errors: FieldErrors) => MappedErrors;
}

/**
 * Everything SchemaForm does except the layout: parsing, widget choice, defaults and
 * validation through React Hook Form. Use it to place fields yourself.
 */
export function useSchemaForm(options: UseSchemaFormOptions): UseSchemaFormResult {
  const { schema, uiSchema, formData, preferences, widgets, translateError, validator } = options;
  const { stripUnknownFields } = options;
  const warn = options.warn ?? true;

  // Callbacks may be new functions on every render; read the latest without reparsing.
  const onUnsupportedRef = useRef(options.onUnsupported);
  onUnsupportedRef.current = options.onUnsupported;
  const translateRef = useRef(translateError);
  translateRef.current = translateError;

  // Schemas often arrive as new objects with the same content (for example a new message).
  const schemaKey = JSON.stringify([schema, uiSchema ?? null]);
  const parsed = useMemo(
    () =>
      parseSchema(schema, uiSchema, {
        warn,
        onUnsupported: (feature) => onUnsupportedRef.current?.(feature),
      }),
    [schemaKey, warn],
  );

  const allFields = useMemo(
    () => buildFields(parsed.fields, preferences, widgets, warn),
    [parsed, preferences, widgets, warn],
  );

  const formDataKey = JSON.stringify(formData ?? null);
  const defaultValues = useMemo(
    () => initialValues(parsed.validationSchema, parsed.fields, formData),
    [parsed, formDataKey],
  );

  const resolver = useMemo(
    () =>
      createSchemaResolver({
        fields: allFields,
        validationSchema: parsed.validationSchema,
        skippedPaths: parsed.skippedPaths,
        stripUnknownFields,
        validator,
        translateError: (input) => translateRef.current?.(input),
      }),
    [allFields, parsed, validator, stripUnknownFields],
  );

  const form = useForm({
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues,
    resolver,
  });

  // Fields a condition hides (see applyConditions) are not rendered; the answers decide.
  const conditional = allFields.some((field) => field.when || field.requiredWhen);
  const shownFor = useCallback(
    (values: Record<string, unknown>) =>
      applyConditions(
        allFields,
        cleanValues(values),
        parsed.validationSchema,
        validator ?? getSharedValidator(),
      ).fields,
    [allFields, parsed, validator],
  );
  const initiallyShown = useMemo(() => shownFor(defaultValues), [shownFor, defaultValues]);
  const [shown, setShown] = useState(() => ({ source: allFields, list: initiallyShown }));
  const refreshShown = useCallback(() => {
    const list = shownFor(form.getValues());
    setShown((before) =>
      before.source === allFields && sameFields(before.list, list)
        ? before
        : { source: allFields, list },
    );
  }, [form, shownFor, allFields]);
  useEffect(() => {
    if (!conditional) return undefined;
    refreshShown();
    return form.subscribe({ formState: { values: true }, callback: refreshShown });
  }, [conditional, form, refreshShown]);
  const fields = !conditional
    ? allFields
    : shown.source === allFields
      ? shown.list
      : initiallyShown;

  // A new schema or new formData starts the form again.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    form.reset(defaultValues);
  }, [form, defaultValues]);

  const toErrors = useCallback(
    (errors: FieldErrors) => fromHookErrors(errors, allFields),
    [allFields],
  );

  const submit = useCallback<UseSchemaFormResult['submit']>(
    (onValid, onInvalid) =>
      form.handleSubmit(
        async (data) => {
          await onValid(data);
        },
        async (errors) => {
          await onInvalid?.(toErrors(errors));
        },
      )(),
    [form, toErrors],
  );

  const reset = useCallback(
    (values?: Record<string, unknown>) => {
      form.reset(
        values ? initialValues(parsed.validationSchema, parsed.fields, values) : defaultValues,
      );
    },
    [form, parsed, defaultValues],
  );

  const getValues = useCallback(() => cleanValues(form.getValues()), [form]);

  return {
    form,
    fields,
    unsupported: parsed.unsupported,
    validationSchema: parsed.validationSchema,
    submit,
    reset,
    getValues,
    toErrors,
  };
}

/**
 * Schema defaults with `formData` on top, each rendered field's value read the way its widget
 * reads typed text. Data from a server often has numbers and booleans as strings ("42",
 * "true") and blanks as "": shown as typed, they would fail validation with no visible cause.
 */
function initialValues(
  schema: JSONSchema,
  fields: readonly FieldDescriptor[],
  formData: Record<string, unknown> | undefined,
): Record<string, unknown> {
  const values = getDefaultValues(schema, formData);
  for (const field of fields) {
    const parent = parentOf(values, field.path);
    const key = field.path[field.path.length - 1];
    if (!parent || key === undefined || !Object.prototype.hasOwnProperty.call(parent, key)) {
      continue;
    }
    // An empty box holds `undefined`, which cleanValues drops before validation.
    parent[key] = fromText(field, parent[key]);
  }
  return values;
}

/** A string value as the field's widget would store it; other values unchanged. */
function fromText(field: FieldDescriptor, value: unknown): unknown {
  if (typeof value !== 'string') return value;
  if (field.options?.some((option) => option.value === value)) return value;
  if (field.type === 'number' || field.type === 'integer') return parseNumber(value);
  if (field.type === 'boolean') return value === 'true' ? true : value === 'false' ? false : value;
  return value === '' ? undefined : value;
}

function parentOf(values: Record<string, unknown>, path: readonly string[]) {
  let node: unknown = values;
  for (const key of path.slice(0, -1)) {
    node = isPlainObject(node) ? node[key] : undefined;
  }
  return isPlainObject(node) ? node : undefined;
}

/** Whether two lists hold the same fields, in the same order, with the same `required`. */
function sameFields(a: readonly SchemaField[], b: readonly SchemaField[]): boolean {
  return (
    a.length === b.length &&
    a.every((field, index) => {
      const other = b[index] as SchemaField;
      return field.name === other.name && field.required === other.required;
    })
  );
}

function buildFields(
  parsed: readonly FieldDescriptor[],
  preferences: Preferences | undefined,
  widgets: Widgets | undefined,
  warn: boolean,
): SchemaField[] {
  const result: SchemaField[] = [];
  for (const field of parsed) {
    let widget = chooseWidget(field, preferences);
    let Component = resolveWidget(widget, widgets);
    if (!Component) {
      const fallback = chooseWidget({ ...field, ui: {} }, preferences);
      const fallbackComponent = resolveWidget(fallback, widgets);
      if (warn) {
        console.warn(
          fallbackComponent
            ? `${WARNING_PREFIX} No widget named "${widget}" for field "${field.name}"; using "${fallback}". Pass it in the widgets prop.`
            : `${WARNING_PREFIX} Skipped field "${field.name}": no "${widget}" widget is available yet. Pass one in the widgets prop.`,
        );
      }
      if (!fallbackComponent) continue;
      widget = fallback;
      Component = fallbackComponent;
    }
    result.push({ ...field, widget, Component });
  }
  return result;
}
