import type { BuiltInWidget, FieldDescriptor, Preferences, WidgetName } from './types';

/** Up to this many choices default to radio buttons; more default to a select. */
export const RADIO_MAX_OPTIONS = 4;
/** Strings with a `maxLength` above this default to a textarea. */
export const TEXTAREA_MIN_MAX_LENGTH = 200;

export type WidgetInput = Pick<FieldDescriptor, 'type' | 'format' | 'options' | 'schema' | 'ui'>;

/**
 * Picks the control for a field, in this order:
 * 1. `ui:widget` from the uiSchema;
 * 2. the user's preferences;
 * 3. a default from the schema type and format.
 */
export function chooseWidget(field: WidgetInput, preferences: Preferences = {}): WidgetName {
  const fromUi = field.ui['ui:widget'];
  if (typeof fromUi === 'string' && fromUi !== '') return fromUi;
  return applyPreferences(defaultWidget(field), preferences);
}

/** The widget a field gets from its schema alone. */
export function defaultWidget(field: WidgetInput): BuiltInWidget {
  if (field.type === 'boolean') return 'checkbox';
  if (field.type === 'array') return 'multiselect';
  if (field.options) return field.options.length <= RADIO_MAX_OPTIONS ? 'radio' : 'select';
  if (field.type === 'integer') return 'integer';
  if (field.type === 'number') return 'number';
  switch (field.format) {
    case 'date':
      return 'date';
    case 'time':
      return 'time';
    case 'email':
      return 'email';
    case 'password':
      return 'password';
  }
  const maxLength = field.schema.maxLength;
  if (typeof maxLength === 'number' && maxLength > TEXTAREA_MIN_MAX_LENGTH) return 'textarea';
  return 'text';
}

function applyPreferences(widget: BuiltInWidget, preferences: Preferences): WidgetName {
  switch (widget) {
    case 'date':
      return preferences.dateInput === 'typed' ? 'text' : 'date';
    case 'checkbox':
      return preferences.booleanInput ?? 'checkbox';
    case 'radio':
    case 'select':
      return preferences.choiceInput ?? widget;
    default:
      return widget;
  }
}
