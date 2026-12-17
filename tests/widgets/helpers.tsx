import type { FieldDescriptor } from '../../src/core/types';
import { defaultTheme } from '../../src/theme/theme';
import type { WidgetProps } from '../../src/widgets/types';

/** Widget props for a field named `field` labelled `Field`, with spies for the callbacks. */
export function widgetProps(overrides: Partial<WidgetProps> = {}): WidgetProps {
  const field: FieldDescriptor = {
    name: 'field',
    path: ['field'],
    schemaPath: '/properties/field',
    type: 'string',
    nullable: false,
    schema: { type: 'string' },
    ui: {},
    label: 'Field',
    required: false,
    disabled: false,
    readonly: false,
    autofocus: false,
    groups: [],
  };
  return {
    name: 'field',
    value: undefined,
    onChange: jest.fn(),
    onBlur: jest.fn(),
    label: 'Field',
    schema: field.schema,
    uiSchema: {},
    disabled: false,
    readonly: false,
    required: false,
    autofocus: false,
    widget: 'text',
    field,
    theme: defaultTheme,
    ...overrides,
  };
}
