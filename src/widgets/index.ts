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
import { TimeWidget } from './TimeWidget';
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
  TimeWidget,
};
export { parseNumber } from './NumberWidget';
export { ariaState, FieldShell, useFieldAccessibility } from './FieldShell';
export { ChoicePressable } from './ChoicePressable';
export type {
  AccessibleState,
  FieldAccessibilityInput,
  FieldIds,
  FieldShellProps,
} from './FieldShell';
export type { WidgetComponent, WidgetProps, Widgets } from './types';

/** Every built-in widget name and its component. */
export const builtInWidgets: Readonly<Record<BuiltInWidget, WidgetComponent>> = {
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
  time: TimeWidget,
  multiselect: MultiselectWidget,
  radio: RadioWidget,
  switch: SwitchWidget,
};

/**
 * @deprecated Every built-in widget has its own component since 0.2.0, so nothing stands in
 * for another. Kept, empty, so existing imports keep working; it will be removed in 1.0.
 */
export const widgetStandIns: Readonly<Partial<Record<BuiltInWidget, BuiltInWidget>>> =
  Object.freeze({});

/** The component for a widget name: from `widgets` first, then the built-ins. */
export function resolveWidget(name: string, widgets: Widgets = {}): WidgetComponent | undefined {
  if (hasOwn(widgets, name)) return widgets[name];
  return hasOwn(builtInWidgets, name) ? builtInWidgets[name as BuiltInWidget] : undefined;
}

function hasOwn(object: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(object, key);
}
