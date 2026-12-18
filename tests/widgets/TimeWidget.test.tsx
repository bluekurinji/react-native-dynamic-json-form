import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { currentTime, deviceOffset, formatTime, shortTime } from '../../src/core/times';
import { validate } from '../../src/core/validate';
import { TimeWidget } from '../../src/widgets';
import { widgetProps } from './helpers';

const local = deviceOffset();
const props = (overrides = {}) =>
  widgetProps({ widget: 'time', schema: { type: 'string', format: 'time' }, ...overrides });

async function openPicker() {
  await fireEvent.press(screen.getByTestId('field-input'));
  return screen.getByTestId('field-picker');
}

describe('TimeWidget', () => {
  it('renders the label and a placeholder, or the given one', async () => {
    const { rerender } = await render(<TimeWidget {...props()} />);
    expect(screen.getByTestId('field-label')).toHaveTextContent('Field');
    expect(screen.getByText('Select a time')).toBeOnTheScreen();
    expect(screen.getByLabelText('Field: not selected')).toBeOnTheScreen();
    await rerender(<TimeWidget {...props({ placeholder: 'Pick-up time' })} />);
    expect(screen.getByText('Pick-up time')).toBeOnTheScreen();
  });

  it('shows a value in the device zone as HH:MM, and another zone with it', async () => {
    const { rerender } = await render(<TimeWidget {...props({ value: `14:30:00${local}` })} />);
    expect(screen.getByText('14:30')).toBeOnTheScreen();
    expect(screen.getByLabelText('Field: 14:30')).toBeOnTheScreen();
    const other = local === '+09:00' ? '+10:00' : '+09:00';
    await rerender(<TimeWidget {...props({ value: `14:30:00${other}` })} />);
    expect(screen.getByText(`14:30 (UTC${other})`)).toBeOnTheScreen();
  });

  it('shows a prefilled value that is not a valid time as it is', async () => {
    await render(<TimeWidget {...props({ value: '14:30', error: 'Enter a valid time.' })} />);
    expect(screen.getByText('14:30')).toBeOnTheScreen();
    expect(screen.getByTestId('field-error')).toHaveTextContent('Enter a valid time.');
  });

  it('chooses an hour and a minute, and gives a time Ajv accepts', async () => {
    const p = props({ value: `09:00:00${local}` });
    await render(<TimeWidget {...p} />);
    const picker = await openPicker();
    expect(within(picker).getByTestId('field-draft')).toHaveTextContent('09:00');
    await fireEvent.press(screen.getByRole('button', { name: 'Hour 14' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Minute 35' }));
    expect(screen.getByTestId('field-hour-14')).toHaveProp(
      'accessibilityState',
      expect.objectContaining({ selected: true }),
    );
    expect(p.onChange).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Set Field to 14:35' }));
    const given = `14:35:00${local}`;
    expect(p.onChange).toHaveBeenCalledWith(given);
    expect(validate({ type: 'string', format: 'time' }, given).valid).toBe(true);
    expect(p.onBlur).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('field-picker')).toBeNull();
  });

  it('steps a minute either way, across midnight', async () => {
    const p = props({ value: '23:59:00Z' });
    await render(<TimeWidget {...p} />);
    await openPicker();
    await fireEvent.press(screen.getByRole('button', { name: 'One minute later' }));
    expect(screen.getByTestId('field-draft')).toHaveTextContent(/^00:00/);
    await fireEvent.press(screen.getByRole('button', { name: 'One minute earlier' }));
    await fireEvent.press(screen.getByRole('button', { name: 'One minute earlier' }));
    await fireEvent.press(screen.getByTestId('field-done'));
    expect(p.onChange).toHaveBeenCalledWith('23:58:00Z');
  });

  it("keeps a value's own offset and drops its seconds", async () => {
    const p = props({ value: '08:15:42.5-0330' });
    await render(<TimeWidget {...p} />);
    await openPicker();
    await fireEvent.press(screen.getByTestId('field-done'));
    expect(p.onChange).toHaveBeenCalledWith('08:15:00-0330');
  });

  it('starts from now, rounded to 5 minutes, in the device zone', async () => {
    const p = props();
    await render(<TimeWidget {...p} />);
    const before = currentTime();
    await openPicker();
    expect(screen.getByTestId('field-draft')).toHaveTextContent(shortTime(before, local));
    await fireEvent.press(screen.getByTestId('field-done'));
    expect(p.onChange).toHaveBeenCalledWith(formatTime(before));
  });

  it('can clear an optional field, but not a required one', async () => {
    const p = props({ value: '10:00:00Z' });
    const { rerender } = await render(<TimeWidget {...p} />);
    await openPicker();
    await fireEvent.press(screen.getByRole('button', { name: 'Clear Field' }));
    expect(p.onChange).toHaveBeenCalledWith(undefined);
    await rerender(<TimeWidget {...p} required />);
    await openPicker();
    expect(screen.queryByTestId('field-clear')).toBeNull();
  });

  it('closes from the backdrop and the back button without changing the value', async () => {
    const p = props();
    const { container } = await render(<TimeWidget {...p} />);
    await openPicker();
    await fireEvent.press(screen.getByTestId('field-hour-3'));
    await fireEvent.press(screen.getByTestId('field-backdrop', { includeHiddenElements: true }));
    expect(screen.queryByTestId('field-picker')).toBeNull();
    await openPicker();
    const [modal] = container.queryAll((node) => node.props.onRequestClose !== undefined);
    if (!modal) throw new Error('no modal');
    await fireEvent(modal, 'requestClose');
    expect(screen.queryByTestId('field-picker')).toBeNull();
    expect(p.onBlur).toHaveBeenCalledTimes(2);
    expect(p.onChange).not.toHaveBeenCalled();
  });

  it('keeps the picker out of the backdrop button (web renders it as <button>)', async () => {
    await render(<TimeWidget {...props()} />);
    await openPicker();
    const hidden = { includeHiddenElements: true };
    const backdrop = screen.getByTestId('field-backdrop', hidden);
    expect(within(backdrop).queryByTestId('field-picker', hidden)).toBeNull();
  });

  it('shows the error in the hint, and cannot be opened when disabled or read-only', async () => {
    const { rerender } = await render(
      <TimeWidget {...props({ error: 'Enter a valid time.', disabled: true })} />,
    );
    expect(screen.getByTestId('field-error')).toHaveTextContent('Enter a valid time.');
    expect(screen.getByTestId('field-input')).toHaveProp(
      'accessibilityHint',
      'Enter a valid time.',
    );
    expect(screen.getByTestId('field-input')).toBeDisabled();
    await rerender(<TimeWidget {...props({ readonly: true })} />);
    await fireEvent.press(screen.getByTestId('field-input'));
    expect(screen.queryByTestId('field-picker')).toBeNull();
  });
});
