import { TextBox } from './TextWidget';
import type { WidgetProps } from './types';

/** A text box for a phone number: phone keypad and autofill. JSON Schema has no phone format, so add a `pattern` to check it. */
export function PhoneWidget(props: WidgetProps) {
  return <TextBox {...props} variant="phone" />;
}
