import type { ComponentType } from 'react';
import type {
  FieldDescriptor,
  FieldOption,
  JSONSchema,
  UiFieldOptions,
  WidgetName,
} from '../core/types';
import type { Theme } from '../theme/theme';

/** The props every widget gets, built-in or custom. */
export interface WidgetProps {
  /** React Hook Form name, e.g. `from` or `address.city`. */
  name: string;
  /** The current value; `undefined` when not set. */
  value: unknown;
  /** Call with the new value. Pass `undefined` to clear the field (not an empty string). */
  onChange: (value: unknown) => void;
  /** Call when the user leaves the field. Validation runs on blur. */
  onBlur: () => void;
  label: string;
  /** The message to show, or undefined when the field is valid. */
  error?: string;
  /** The field's JSON Schema. */
  schema: JSONSchema;
  /** The field's uiSchema options. */
  uiSchema: UiFieldOptions;
  /** True when the whole form or this field (`ui:disabled`) is disabled. */
  disabled: boolean;
  /** `ui:readonly` or `readOnly` in the schema: show the value, do not allow changes. */
  readonly: boolean;
  required: boolean;
  autofocus: boolean;
  placeholder?: string;
  help?: string;
  description?: string;
  /** Choices for select, radio and multiselect widgets. */
  options?: FieldOption[];
  /** The widget name that was chosen, e.g. `email`, or a custom name from the `widgets` prop. */
  widget: WidgetName;
  /** Everything parseSchema knows about the field. */
  field: FieldDescriptor;
  theme: Theme;
  /** Pass to the focusable element so the form can focus the first field with an error. */
  inputRef?: (instance: unknown) => void;
}

export type WidgetComponent = ComponentType<WidgetProps>;

/** Widgets by name: built-in names replace built-in widgets, other names add new ones. */
export type Widgets = Record<string, WidgetComponent>;
