import { TextBox } from './TextWidget';
import type { WidgetProps } from './types';

/** A text box that hides what is typed, with password autofill. */
export function PasswordWidget(props: WidgetProps) {
  return <TextBox {...props} variant="password" />;
}
