import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { formatDate, spokenDate, today } from '../../src/core/dates';
import { DateWidget } from '../../src/widgets';
import { widgetProps } from './helpers';

const props = (overrides = {}) =>
  widgetProps({ widget: 'date', schema: { type: 'string', format: 'date' }, ...overrides });

async function openCalendar() {
  await fireEvent.press(screen.getByTestId('field-input'));
  return screen.getByTestId('field-calendar');
}

describe('DateWidget', () => {
  it('renders the label and a placeholder, or the given one', async () => {
    const { rerender } = await render(<DateWidget {...props()} />);
    expect(screen.getByTestId('field-label')).toHaveTextContent('Field');
    expect(screen.getByText('Select a date')).toBeOnTheScreen();
    expect(screen.getByLabelText('Field: Select a date')).toBeOnTheScreen();
    await rerender(<DateWidget {...props({ placeholder: 'When?' })} />);
    expect(screen.getByText('When?')).toBeOnTheScreen();
  });

  it('shows the value short, and its name includes the text shown (WCAG label in name)', async () => {
    await render(<DateWidget {...props({ value: '2026-12-16' })} />);
    expect(screen.getByText('16 Dec 2026')).toBeOnTheScreen();
    expect(screen.getByLabelText('Field: 16 Dec 2026')).toBeOnTheScreen();
  });

  it('shows a prefilled value that is not a real date as it is', async () => {
    await render(<DateWidget {...props({ value: '2026-02-30', error: 'Enter a valid date.' })} />);
    expect(screen.getByText('2026-02-30')).toBeOnTheScreen();
    expect(screen.getByTestId('field-error')).toHaveTextContent('Enter a valid date.');
  });

  it("opens on the value's month with it selected, and chooses a day", async () => {
    const p = props({ value: '2026-12-16' });
    await render(<DateWidget {...p} />);
    const calendar = await openCalendar();
    expect(within(calendar).getByText('December 2026 ▾')).toBeOnTheScreen();
    // The days are a radio group: the chosen day is checked.
    expect(screen.getByTestId('field-day-16')).toBeChecked();
    expect(screen.getByTestId('field-day-17')).not.toBeChecked();
    await fireEvent.press(screen.getByLabelText('Sunday 20 December 2026'));
    expect(p.onChange).toHaveBeenCalledWith('2026-12-20');
    expect(p.onBlur).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('field-calendar')).toBeNull();
  });

  it('moves between months across the year end', async () => {
    const p = props({ value: '2026-12-16' });
    await render(<DateWidget {...p} />);
    await openCalendar();
    await fireEvent.press(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByText('January 2027 ▾')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Previous month' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByText('November 2026 ▾')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('field-day-30'));
    expect(p.onChange).toHaveBeenCalledWith('2026-11-30');
  });

  it('jumps to a year in a few taps, for a birthday', async () => {
    const p = props({ value: '2026-03-10' });
    await render(<DateWidget {...p} />);
    await openCalendar();
    await fireEvent.press(screen.getByTestId('field-title'));
    expect(screen.getByText('Choose a year: 2016–2027')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Earlier years' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Earlier years' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Earlier years' }));
    expect(screen.getByText('Choose a year: 1980–1991')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Later years' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Earlier years' }));
    await fireEvent.press(screen.getByRole('radio', { name: '1990' }));
    expect(screen.getByText('March 1990 ▾')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('field-day-14'));
    expect(p.onChange).toHaveBeenCalledWith('1990-03-14');
  });

  it('cannot choose days, months or years outside formatMinimum / formatMaximum', async () => {
    const p = props({
      value: '2026-12-16',
      schema: {
        type: 'string',
        format: 'date',
        formatMinimum: '2026-12-10',
        formatExclusiveMaximum: '2027-01-05',
      },
    });
    await render(<DateWidget {...p} />);
    await openCalendar();
    expect(screen.getByTestId('field-day-9')).toBeDisabled();
    expect(screen.getByTestId('field-day-10')).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Previous month' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByTestId('field-day-4')).toBeEnabled();
    expect(screen.getByTestId('field-day-5')).toBeDisabled();
    await fireEvent.press(screen.getByTestId('field-day-5'));
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
    await fireEvent.press(screen.getByTestId('field-title'));
    expect(screen.getByRole('radio', { name: '2025' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: '2026' })).toBeEnabled();
    expect(screen.getByRole('radio', { name: '2027' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Earlier years' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Later years' })).toBeDisabled();
    expect(p.onChange).not.toHaveBeenCalled();
  });

  it('opens with nothing chosen on the nearest allowed month', async () => {
    await render(
      <DateWidget
        {...props({ schema: { type: 'string', format: 'date', formatMinimum: '3000-05-01' } })}
      />,
    );
    await openCalendar();
    expect(screen.getByText('May 3000 ▾')).toBeOnTheScreen();
    expect(screen.queryByTestId('field-today')).toBeNull();
  });

  it('opens a far-past maximum on that month too', async () => {
    await render(
      <DateWidget
        {...props({ schema: { type: 'string', format: 'date', formatMaximum: '1900-02-01' } })}
      />,
    );
    await openCalendar();
    expect(screen.getByText('February 1900 ▾')).toBeOnTheScreen();
  });

  it('chooses today, which is marked in the month', async () => {
    const p = props();
    await render(<DateWidget {...p} />);
    await openCalendar();
    const now = today();
    expect(screen.getByLabelText(`${spokenDate(now)}, today`)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: `Today, ${spokenDate(now)}` }));
    expect(p.onChange).toHaveBeenCalledWith(formatDate(now));
  });

  it('can clear an optional field, but not a required one', async () => {
    const p = props({ value: '2026-12-16' });
    const { rerender } = await render(<DateWidget {...p} />);
    await openCalendar();
    await fireEvent.press(screen.getByRole('button', { name: 'Clear Field' }));
    expect(p.onChange).toHaveBeenCalledWith(undefined);
    await rerender(<DateWidget {...p} required />);
    await openCalendar();
    expect(screen.queryByTestId('field-clear')).toBeNull();
  });

  it('closes from the backdrop and the back button without changing the value', async () => {
    const p = props();
    const { container } = await render(<DateWidget {...p} />);
    await openCalendar();
    await fireEvent.press(screen.getByTestId('field-backdrop', { includeHiddenElements: true }));
    expect(screen.queryByTestId('field-calendar')).toBeNull();
    await openCalendar();
    const [modal] = container.queryAll((node) => node.props.onRequestClose !== undefined);
    if (!modal) throw new Error('no modal');
    await fireEvent(modal, 'requestClose');
    expect(screen.queryByTestId('field-calendar')).toBeNull();
    expect(p.onBlur).toHaveBeenCalledTimes(2);
    expect(p.onChange).not.toHaveBeenCalled();
  });

  it('keeps the calendar out of the backdrop button (web renders it as <button>)', async () => {
    await render(<DateWidget {...props()} />);
    await openCalendar();
    const hidden = { includeHiddenElements: true };
    const backdrop = screen.getByTestId('field-backdrop', hidden);
    expect(within(backdrop).queryByTestId('field-calendar', hidden)).toBeNull();
  });

  it('shows the error in the hint, and cannot be opened when disabled or read-only', async () => {
    const { rerender } = await render(
      <DateWidget {...props({ error: 'Must be 2026-01-01 or later.', disabled: true })} />,
    );
    expect(screen.getByTestId('field-error')).toHaveTextContent('Must be 2026-01-01 or later.');
    expect(screen.getByTestId('field-input')).toHaveProp(
      'accessibilityHint',
      'Must be 2026-01-01 or later.',
    );
    expect(screen.getByTestId('field-input')).toBeDisabled();
    await rerender(<DateWidget {...props({ readonly: true })} />);
    await fireEvent.press(screen.getByTestId('field-input'));
    expect(screen.queryByTestId('field-calendar')).toBeNull();
  });
});
