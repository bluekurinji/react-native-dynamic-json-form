import { TextBox } from './TextWidget';
import type { WidgetProps } from './types';

/** A text box for several lines. */
export function TextareaWidget(props: WidgetProps) {
  return <TextBox {...props} variant="textarea" />;
}
