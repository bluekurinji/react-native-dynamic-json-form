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

  it('uses the decimal keyboard for numbers and the number pad for integers', async () => {
    const { rerender } = await render(<NumberWidget {...numberProps()} />);
    expect(screen.getByTestId('field-input').props.keyboardType).toBe('decimal-pad');
    await rerender(<NumberWidget {...numberProps({ widget: 'integer' })} />);
    expect(screen.getByTestId('field-input').props.keyboardType).toBe('number-pad');
    const props = numberProps();
    await rerender(<NumberWidget {...props} field={{ ...props.field, type: 'integer' }} />);
    expect(screen.getByTestId('field-input').props.keyboardType).toBe('number-pad');
  });
});
