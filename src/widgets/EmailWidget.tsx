import { TextBox } from './TextWidget';
import type { WidgetProps } from './types';

/** A text box for an email address: email keyboard and autofill, no capitals, trimmed. */
export function EmailWidget(props: WidgetProps) {
  return <TextBox {...props} variant="email" />;
}
