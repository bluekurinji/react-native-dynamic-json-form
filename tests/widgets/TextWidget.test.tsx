import { fireEvent, render, screen } from '@testing-library/react-native';
import { MAX_TEXT_LENGTH } from '../../src/core/schemaSafety';
import { TextWidget } from '../../src/widgets/TextWidget';
import { widgetProps } from './helpers';

describe('TextWidget', () => {
  it('renders the label, help, description and required mark', async () => {
    await render(
      <TextWidget
        {...widgetProps({ required: true, help: 'Airport code', description: 'Where from' })}
      />,
    );
    expect(screen.getByTestId('field-label')).toHaveTextContent('Field *');
    expect(screen.getByText('Airport code')).toBeOnTheScreen();
    expect(screen.getByText('Where from')).toBeOnTheScreen();
  });

  it('shows the value', async () => {
    await render(<TextWidget {...widgetProps({ value: 'YYC' })} />);
    expect(screen.getByTestId('field-input')).toHaveDisplayValue('YYC');
  });

  it('shows numbers, nothing for null, and JSON for other values', async () => {
    const { rerender } = await render(<TextWidget {...widgetProps({ value: 12 })} />);
    expect(screen.getByTestId('field-input')).toHaveDisplayValue('12');
    await rerender(<TextWidget {...widgetProps({ value: null })} />);
    expect(screen.getByTestId('field-input')).toHaveDisplayValue('');
    await rerender(<TextWidget {...widgetProps({ value: { a: 1 } })} />);
    expect(screen.getByTestId('field-input')).toHaveDisplayValue('{"a":1}');
  });

  it('trims an email, such as the space a keyboard suggestion adds', async () => {
    const props = widgetProps({ widget: 'email' });
    await render(<TextWidget {...props} />);
    await fireEvent.changeText(screen.getByTestId('field-input'), ' zoe@example.com ');
    expect(props.onChange).toHaveBeenLastCalledWith('zoe@example.com');
    await fireEvent.changeText(screen.getByTestId('field-input'), '  ');
    expect(props.onChange).toHaveBeenLastCalledWith(undefined);
  });

  it('keeps spaces in other text', async () => {
    const props = widgetProps();
    await render(<TextWidget {...props} />);
    await fireEvent.changeText(screen.getByTestId('field-input'), ' two words ');
    expect(props.onChange).toHaveBeenLastCalledWith(' two words ');
  });

  it('changes the value, gives undefined when emptied, and reports blur', async () => {
    const props = widgetProps();
    await render(<TextWidget {...props} />);
    const input = screen.getByTestId('field-input');
    await fireEvent.changeText(input, 'YYZ');
    expect(props.onChange).toHaveBeenLastCalledWith('YYZ');
    await fireEvent.changeText(input, '');
    expect(props.onChange).toHaveBeenLastCalledWith(undefined);
    await fireEvent(input, 'blur');
    expect(props.onBlur).toHaveBeenCalledTimes(1);
  });

  it('shows the error as an alert and in the hint', async () => {
    await render(<TextWidget {...widgetProps({ error: 'Required', help: 'Code' })} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Required');
    expect(screen.getByTestId('field-input').props.accessibilityHint).toBe('Code. Required');
  });

  it.each([['disabled'], ['readonly']] as const)('cannot be edited when %s', async (flag) => {
    await render(<TextWidget {...widgetProps({ [flag]: true })} />);
    expect(screen.getByTestId('field-input')).toBeDisabled();
  });

  it('has an accessibility label', async () => {
    await render(<TextWidget {...widgetProps()} />);
    expect(screen.getByLabelText('Field')).toBeOnTheScreen();
  });

  it.each([
    ['email', 'keyboardType', 'email-address'],
    ['phone', 'keyboardType', 'phone-pad'],
    ['password', 'secureTextEntry', true],
    ['textarea', 'multiline', true],
    ['date', 'placeholder', 'YYYY-MM-DD'],
    ['time', 'placeholder', 'HH:MM:SSZ'],
  ])('stands in for %s', async (widget, prop, expected) => {
    await render(<TextWidget {...widgetProps({ widget })} />);
    expect(screen.getByTestId('field-input').props[prop]).toBe(expected);
  });

  it('limits text to MAX_TEXT_LENGTH when the schema sets no maxLength', async () => {
    await render(<TextWidget {...widgetProps()} />);
    expect(screen.getByTestId('field-input').props.maxLength).toBe(MAX_TEXT_LENGTH);
  });

  it('hides a password, keeps it out of autocorrect, and offers current-password by default', async () => {
    await render(<TextWidget {...widgetProps({ widget: 'password' })} />);
    const props = screen.getByTestId('field-input').props;
    expect(props).toMatchObject({
      secureTextEntry: true,
      autoCorrect: false,
      autoCapitalize: 'none',
      autoComplete: 'current-password',
      textContentType: 'password',
    });
  });

  it('asks for a new password when ui:autocomplete says so', async () => {
    const base = widgetProps({ widget: 'password' });
    const field = { ...base.field, ui: { 'ui:autocomplete': 'new-password' as const } };
    await render(<TextWidget {...base} field={field} />);
    expect(screen.getByTestId('field-input').props).toMatchObject({
      secureTextEntry: true,
      autoComplete: 'new-password',
      textContentType: 'newPassword',
    });
  });

  it('uses maxLength, placeholder and autofocus', async () => {
    await render(
      <TextWidget
        {...widgetProps({
          schema: { type: 'string', maxLength: 3 },
          placeholder: 'YYC',
          autofocus: true,
        })}
      />,
    );
    const input = screen.getByTestId('field-input');
    expect(input.props.maxLength).toBe(3);
    expect(input.props.placeholder).toBe('YYC');
    expect(input.props.autoFocus).toBe(true);
  });
});
