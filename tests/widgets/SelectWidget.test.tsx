import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { SelectWidget } from '../../src/widgets/SelectWidget';
import { widgetProps } from './helpers';

const options = [
  { value: 'economy', label: 'Economy' },
  { value: 'business', label: 'Business' },
];
const selectProps = (overrides = {}) => widgetProps({ widget: 'select', options, ...overrides });

describe('SelectWidget', () => {
  it('renders the label and a placeholder', async () => {
    await render(<SelectWidget {...selectProps()} />);
    expect(screen.getByTestId('field-label')).toHaveTextContent('Field');
    expect(screen.getByText('Select…')).toBeOnTheScreen();
  });

  it('uses the given placeholder', async () => {
    await render(<SelectWidget {...selectProps({ placeholder: 'Pick a cabin' })} />);
    expect(screen.getByText('Pick a cabin')).toBeOnTheScreen();
  });

  it('shows the selected label', async () => {
    await render(<SelectWidget {...selectProps({ value: 'business' })} />);
    expect(screen.getByText('Business')).toBeOnTheScreen();
    expect(screen.getByLabelText('Field: Business')).toBeOnTheScreen();
  });

  it('opens the list, chooses an option, closes and validates', async () => {
    const props = selectProps();
    await render(<SelectWidget {...props} />);
    expect(screen.queryByTestId('field-options')).toBeNull();
    await fireEvent.press(screen.getByTestId('field-input'));
    expect(screen.getByTestId('field-options')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('field-option-1'));
    expect(props.onChange).toHaveBeenCalledWith('business');
    expect(props.onBlur).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('field-options')).toBeNull();
  });

  it('marks the selected option', async () => {
    await render(<SelectWidget {...selectProps({ value: 'economy' })} />);
    await fireEvent.press(screen.getByTestId('field-input'));
    // The options are radio buttons, so the chosen one is checked (aria-selected is not
    // allowed on a radio in the browser).
    expect(screen.getByTestId('field-option-0')).toBeChecked();
    expect(screen.getByTestId('field-option-1')).not.toBeChecked();
  });

  it('closes from the backdrop and from the back button, validating each time', async () => {
    const props = selectProps();
    const first = await render(<SelectWidget {...props} />);
    await fireEvent.press(screen.getByTestId('field-input'));
    // Hidden from screen readers: the sheet is accessibilityViewIsModal, and they close it
    // with Back / Escape or by choosing. It is a touch and mouse target only.
    await fireEvent.press(screen.getByTestId('field-backdrop', { includeHiddenElements: true }));
    expect(screen.queryByTestId('field-options')).toBeNull();
    await first.unmount();
    expect(screen.queryByTestId('field-options')).toBeNull();
    const { container } = await render(<SelectWidget {...props} />);
    await fireEvent.press(screen.getByTestId('field-input'));
    const [modal] = container.queryAll((node) => node.props.onRequestClose !== undefined);
    if (!modal) throw new Error('no modal');
    await fireEvent(modal, 'requestClose');
    expect(screen.queryByTestId('field-options')).toBeNull();
    expect(props.onBlur).toHaveBeenCalledTimes(2);
    expect(props.onChange).not.toHaveBeenCalled();
  });

  // React Native Web renders accessibilityRole="button" as an HTML <button>, so a backdrop
  // button around the sheet nested the option rows and Clear inside it: invalid HTML, and on
  // web a screen reader could read the whole list as one "Close" button.
  it('keeps the options and Clear out of the backdrop button', async () => {
    await render(<SelectWidget {...selectProps({ value: 'economy' })} />);
    await fireEvent.press(screen.getByTestId('field-input'));
    const hidden = { includeHiddenElements: true };
    const backdrop = screen.getByTestId('field-backdrop', hidden);
    expect(within(backdrop).queryByTestId('field-options', hidden)).toBeNull();
    expect(within(backdrop).queryByTestId('field-clear', hidden)).toBeNull();
    expect(within(backdrop).queryAllByRole('radio', hidden)).toHaveLength(0);
    // The sheet itself stays reachable by screen readers.
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Clear Field' })).toBeOnTheScreen();
  });

  it('stays open when the sheet itself is pressed', async () => {
    const props = selectProps();
    await render(<SelectWidget {...props} />);
    await fireEvent.press(screen.getByTestId('field-input'));
    await fireEvent.press(within(screen.getByTestId('field-options')).getByText('Field'));
    expect(screen.getByTestId('field-options')).toBeOnTheScreen();
    expect(props.onBlur).not.toHaveBeenCalled();
  });

  it('can clear an optional field, but not a required one', async () => {
    const props = selectProps({ value: 'economy' });
    const { rerender } = await render(<SelectWidget {...props} />);
    await fireEvent.press(screen.getByTestId('field-input'));
    await fireEvent.press(screen.getByTestId('field-clear'));
    expect(props.onChange).toHaveBeenCalledWith(undefined);
    await rerender(<SelectWidget {...props} required />);
    await fireEvent.press(screen.getByTestId('field-input'));
    expect(screen.queryByTestId('field-clear')).toBeNull();
  });

  it('shows the error', async () => {
    await render(<SelectWidget {...selectProps({ error: 'Choose one' })} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Choose one');
  });

  it('cannot be opened when disabled', async () => {
    await render(<SelectWidget {...selectProps({ disabled: true })} />);
    expect(screen.getByTestId('field-input')).toBeDisabled();
  });

  it('has an accessibility label, and works with no options', async () => {
    await render(<SelectWidget {...selectProps({ options: undefined })} />);
    expect(screen.getByLabelText('Field: not selected')).toBeOnTheScreen();
  });
});
