import { fireEvent, render, screen } from '@testing-library/react-native';
import type { WidgetProps } from '../../src/widgets';
import {
  EmailWidget,
  IntegerWidget,
  PasswordWidget,
  PhoneWidget,
  TextareaWidget,
  TextWidget,
} from '../../src/widgets';
import { textVariant } from '../../src/widgets/TextWidget';
import { widgetProps } from './helpers';

type Case = [string, (props: WidgetProps) => React.JSX.Element, Record<string, unknown>];

const cases: Case[] = [
  ['textarea', TextareaWidget, { multiline: true, textAlignVertical: 'top' }],
  [
    'email',
    EmailWidget,
    {
      keyboardType: 'email-address',
      inputMode: 'email',
      autoComplete: 'email',
      autoCapitalize: 'none',
    },
  ],
  ['phone', PhoneWidget, { keyboardType: 'phone-pad', inputMode: 'tel', autoComplete: 'tel' }],
  [
    'password',
    PasswordWidget,
    { secureTextEntry: true, autoComplete: 'current-password', textContentType: 'password' },
  ],
];

describe.each(cases)('%s widget', (name, Widget, expected) => {
  it('renders the label and the value, with its keyboard and autofill settings', async () => {
    await render(<Widget {...widgetProps({ value: 'abc' })} />);
    expect(screen.getByTestId('field-label')).toHaveTextContent('Field');
    const input = screen.getByTestId('field-input');
    expect(input).toHaveDisplayValue('abc');
    for (const [prop, value] of Object.entries(expected)) expect(input).toHaveProp(prop, value);
  });

  it('reports changes, and undefined for an empty box', async () => {
    const props = widgetProps();
    await render(<Widget {...props} />);
    await fireEvent.changeText(screen.getByTestId('field-input'), 'xyz');
    expect(props.onChange).toHaveBeenLastCalledWith('xyz');
    await fireEvent.changeText(screen.getByTestId('field-input'), '');
    expect(props.onChange).toHaveBeenLastCalledWith(undefined);
  });

  it('shows the error and is labelled for screen readers', async () => {
    await render(<Widget {...widgetProps({ error: 'Too short', help: 'Help' })} />);
    expect(screen.getByTestId('field-error')).toHaveTextContent('Too short');
    const input = screen.getByLabelText('Field');
    expect(input).toHaveProp('accessibilityHint', 'Help. Too short');
  });

  it('cannot be edited when disabled', async () => {
    await render(<Widget {...widgetProps({ disabled: true })} />);
    expect(screen.getByTestId('field-input')).toHaveProp('editable', false);
  });

  it(`is the ${name} box whatever widget name it is given`, async () => {
    await render(<Widget {...widgetProps({ widget: 'text' })} />);
    for (const [prop, value] of Object.entries(expected)) {
      expect(screen.getByTestId('field-input')).toHaveProp(prop, value);
    }
  });
});

describe('integer widget', () => {
  it('uses the number pad and reads whole numbers', async () => {
    const props = widgetProps({
      widget: 'number',
      schema: { type: 'integer', minimum: 0 },
      value: 3,
    });
    await render(<IntegerWidget {...props} />);
    const input = screen.getByTestId('field-input');
    expect(input).toHaveDisplayValue('3');
    expect(input).toHaveProp('keyboardType', 'number-pad');
    await fireEvent.changeText(input, '42');
    expect(props.onChange).toHaveBeenLastCalledWith(42);
  });

  it('shows the error, is labelled, and cannot be edited when disabled', async () => {
    await render(
      <IntegerWidget {...widgetProps({ error: 'Must be a whole number.', disabled: true })} />,
    );
    expect(screen.getByTestId('field-error')).toHaveTextContent('Must be a whole number.');
    expect(screen.getByLabelText('Field')).toHaveProp('editable', false);
  });
});

describe('textVariant', () => {
  it('maps widget names, and keeps the date and time hints on a plain text box', () => {
    expect(textVariant('email')).toBe('email');
    expect(textVariant('text')).toBeUndefined();
    expect(textVariant('text', 'date')).toBe('date');
    expect(textVariant('text', 'time')).toBe('time');
    expect(textVariant('text', 'email')).toBeUndefined();
    expect(textVariant('toString')).toBeUndefined();
  });

  it('shows YYYY-MM-DD in a typed date box', async () => {
    const props = widgetProps();
    await render(<TextWidget {...props} field={{ ...props.field, format: 'date' }} />);
    expect(screen.getByTestId('field-input')).toHaveProp('placeholder', 'YYYY-MM-DD');
  });
});
