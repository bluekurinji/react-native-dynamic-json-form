import { NumberWidget } from './NumberWidget';
import type { WidgetProps } from './types';

/** A text box for whole numbers, with a number pad (or the signed keyboard when negatives are allowed). */
export function IntegerWidget(props: WidgetProps) {
  return <NumberWidget {...props} widget="integer" />;
}
