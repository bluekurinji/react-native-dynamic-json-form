import type { BuiltInWidget } from '../core/types';
import { CheckboxWidget } from './CheckboxWidget';
import { DateWidget } from './DateWidget';
import { EmailWidget } from './EmailWidget';
import { IntegerWidget } from './IntegerWidget';
import { MultiselectWidget } from './MultiselectWidget';
import { NumberWidget } from './NumberWidget';
import { PasswordWidget } from './PasswordWidget';
import { PhoneWidget } from './PhoneWidget';
import { RadioWidget } from './RadioWidget';
import { SelectWidget } from './SelectWidget';
import { SwitchWidget } from './SwitchWidget';
import { TextareaWidget } from './TextareaWidget';
import { TextWidget } from './TextWidget';
import type { WidgetComponent, Widgets } from './types';

export {
  CheckboxWidget,
  DateWidget,
  EmailWidget,
  IntegerWidget,
  MultiselectWidget,
  NumberWidget,
  PasswordWidget,
  PhoneWidget,
  RadioWidget,
  SelectWidget,
  SwitchWidget,
  TextareaWidget,
  TextWidget,
};
export { parseNumber } from './NumberWidget';
export { FieldShell } from './FieldShell';
export type { FieldShellProps } from './FieldShell';
export type { WidgetComponent, WidgetProps, Widgets } from './types';

/** The built-in widgets that have their own component. */
export const builtInWidgets: Readonly<Partial<Record<BuiltInWidget, WidgetComponent>>> = {
  text: TextWidget,
  textarea: TextareaWidget,
  email: EmailWidget,
  phone: PhoneWidget,
  password: PasswordWidget,
  number: NumberWidget,
  integer: IntegerWidget,
  checkbox: CheckboxWidget,
  select: SelectWidget,
  date: DateWidget,
  multiselect: MultiselectWidget,
  radio: RadioWidget,
  switch: SwitchWidget,
};

/**
 * Built-in names without their own component yet, and the widget that stands in.
 */
export const widgetStandIns: Readonly<Partial<Record<BuiltInWidget, BuiltInWidget>>> = {
  time: 'text',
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
