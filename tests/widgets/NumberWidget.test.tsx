import { fireEvent, render, screen } from '@testing-library/react-native';
import { NumberWidget, parseNumber } from '../../src/widgets/NumberWidget';
import { widgetProps } from './helpers';

const numberProps = (overrides = {}) => widgetProps({ widget: 'number', ...overrides });

describe('parseNumber', () => {
  it.each<[string, unknown]>([
    ['', undefined],
    ['  ', undefined],
    ['12', 12],
    ['-1.5', -1.5],
    ['+3', 3],
    ['.5', 0.5],
    ['1.', 1],
    ['2e3', 2000],
    [' 7 ', 7],
    ['abc', 'abc'],
    ['1,5', '1,5'],
    ['-', '-'],
    ['1e999', '1e999'],
    ['9007199254740991', 9007199254740991],
    ['9007199254740993', '9007199254740993'],
    ['-12345678901234567890', '-12345678901234567890'],
  ])('%j → %j', (text, expected) => {
    expect(parseNumber(text)).toBe(expected);
  });
});

describe('NumberWidget', () => {
  it('renders the label', async () => {
    await render(<NumberWidget {...numberProps({ required: true })} />);
    expect(screen.getByTestId('field-label')).toHaveTextContent('Field *');
  });

  it('shows the value', async () => {
    await render(<NumberWidget {...numberProps({ value: 3 })} />);
    expect(screen.getByTestId('field-input')).toHaveDisplayValue('3');
  });

  it('changes the value to a number, keeps bad text, and clears to undefined', async () => {
    const props = numberProps();
    await render(<NumberWidget {...props} />);
    const input = screen.getByTestId('field-input');
    await fireEvent.changeText(input, '4.5');
    expect(props.onChange).toHaveBeenLastCalledWith(4.5);
    await fireEvent.changeText(input, 'x');
    expect(props.onChange).toHaveBeenLastCalledWith('x');
    await fireEvent.changeText(input, '');
    expect(props.onChange).toHaveBeenLastCalledWith(undefined);
    await fireEvent(input, 'blur');
    expect(props.onBlur).toHaveBeenCalled();
  });

  it('keeps what was typed while it matches the value, and follows outside changes', async () => {
    const props = numberProps({ value: undefined });
    const { rerender } = await render(<NumberWidget {...props} />);
    await fireEvent.changeText(screen.getByTestId('field-input'), '1.');
    await rerender(<NumberWidget {...props} value={1} />);
    expect(screen.getByTestId('field-input')).toHaveDisplayValue('1.');
    await rerender(<NumberWidget {...props} value={9} />);
    expect(screen.getByTestId('field-input')).toHaveDisplayValue('9');
  });

  it('shows the error', async () => {
    await render(<NumberWidget {...numberProps({ error: 'Must be a number.' })} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Must be a number.');
  });

  it('cannot be edited when disabled', async () => {
    await render(<NumberWidget {...numberProps({ disabled: true })} />);
    expect(screen.getByTestId('field-input')).toBeDisabled();
  });

  it('has an accessibility label', async () => {
    await render(<NumberWidget {...numberProps()} />);
    expect(screen.getByLabelText('Field')).toBeOnTheScreen();
  });

  it('uses the decimal pad for numbers and the number pad for integers that cannot be negative', async () => {
    const schema = { type: 'number' as const, minimum: 0 };
    const { rerender } = await render(<NumberWidget {...numberProps({ schema })} />);
    expect(screen.getByTestId('field-input').props).toMatchObject({
      keyboardType: 'decimal-pad',
      inputMode: 'decimal',
    });
    await rerender(<NumberWidget {...numberProps({ widget: 'integer', schema })} />);
    expect(screen.getByTestId('field-input').props.keyboardType).toBe('number-pad');
    const props = numberProps({ schema: { type: 'integer', exclusiveMinimum: 0 } });
    await rerender(<NumberWidget {...props} field={{ ...props.field, type: 'integer' }} />);
    expect(screen.getByTestId('field-input').props).toMatchObject({
      keyboardType: 'number-pad',
      inputMode: 'numeric',
    });
  });

  it.each([
    ['no minimum', { type: 'number' as const }],
    ['a negative minimum', { type: 'number' as const, minimum: -50 }],
    ['a negative exclusiveMinimum', { type: 'integer' as const, exclusiveMinimum: -1 }],
  ])('uses the signed numeric keyboard when the value can be negative: %s', async (_, schema) => {
    await render(<NumberWidget {...numberProps({ schema })} />);
    const input = screen.getByTestId('field-input');
    expect(input.props.keyboardType).toBe('numeric');
    expect(input.props.inputMode).toBeUndefined();
  });
});
