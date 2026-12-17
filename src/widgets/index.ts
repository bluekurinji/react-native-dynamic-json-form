import type { BuiltInWidget } from '../core/types';
import { CheckboxWidget } from './CheckboxWidget';
import { NumberWidget } from './NumberWidget';
import { SelectWidget } from './SelectWidget';
import { TextWidget } from './TextWidget';
import type { WidgetComponent, Widgets } from './types';

export { CheckboxWidget, NumberWidget, SelectWidget, TextWidget };
export { parseNumber } from './NumberWidget';
export { FieldShell } from './FieldShell';
export type { FieldShellProps } from './FieldShell';
export type { WidgetComponent, WidgetProps, Widgets } from './types';

/** The built-in widgets that have their own component. */
export const builtInWidgets: Readonly<Partial<Record<BuiltInWidget, WidgetComponent>>> = {
  text: TextWidget,
  number: NumberWidget,
  checkbox: CheckboxWidget,
  select: SelectWidget,
};

/**
 * Built-in names without their own component yet, and the widget that stands in.
 * `multiselect` has no stand-in: those fields are not rendered until it exists.
 */
export const widgetStandIns: Readonly<Partial<Record<BuiltInWidget, BuiltInWidget>>> = {
  textarea: 'text',
  email: 'text',
  phone: 'text',
  password: 'text',
  date: 'text',
  time: 'text',
  integer: 'number',
  radio: 'select',
  switch: 'checkbox',
};

/**
 * The component for a widget name: from `widgets` first, then the built-ins, then the
 * built-in stand-in. Undefined when there is none.
 */
export function resolveWidget(name: string, widgets: Widgets = {}): WidgetComponent | undefined {
  if (hasOwn(widgets, name)) return widgets[name];
  if (hasOwn(builtInWidgets, name)) return builtInWidgets[name as BuiltInWidget];
  return hasOwn(widgetStandIns, name)
    ? resolveWidget(widgetStandIns[name as BuiltInWidget] as string, widgets)
    : undefined;
}

function hasOwn(object: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(object, key);
}
