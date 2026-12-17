import { fireEvent, render, screen } from '@testing-library/react-native';
import { CheckboxWidget } from '../../src/widgets/CheckboxWidget';
import { widgetProps } from './helpers';

const boxProps = (overrides = {}) => widgetProps({ widget: 'checkbox', ...overrides });

describe('CheckboxWidget', () => {
  it('renders the label next to the box', async () => {
    await render(<CheckboxWidget {...boxProps({ required: true })} />);
    expect(screen.getByTestId('field-label')).toHaveTextContent('Field *');
  });

  it('shows the value', async () => {
    const { rerender } = await render(<CheckboxWidget {...boxProps({ value: true })} />);
    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(screen.getByText('✓', { includeHiddenElements: true })).toBeOnTheScreen();
    await rerender(<CheckboxWidget {...boxProps({ value: undefined })} />);
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });

  it('toggles and validates at once', async () => {
    const props = boxProps({ value: false });
    const { rerender } = await render(<CheckboxWidget {...props} />);
    await fireEvent.press(screen.getByRole('checkbox'));
    expect(props.onChange).toHaveBeenLastCalledWith(true);
    expect(props.onBlur).toHaveBeenCalledTimes(1);
    await rerender(<CheckboxWidget {...props} value={true} />);
    await fireEvent.press(screen.getByRole('checkbox'));
    expect(props.onChange).toHaveBeenLastCalledWith(false);
  });

  it('shows the error', async () => {
    await render(<CheckboxWidget {...boxProps({ error: 'Must be checked' })} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Must be checked');
  });

  it.each([['disabled'], ['readonly']] as const)('cannot be changed when %s', async (flag) => {
    const props = boxProps({ [flag]: true });
    await render(<CheckboxWidget {...props} />);
    expect(screen.getByRole('checkbox')).toBeDisabled();
    await fireEvent.press(screen.getByRole('checkbox'));
    expect(props.onChange).not.toHaveBeenCalled();
  });

  it('has an accessibility label', async () => {
    await render(<CheckboxWidget {...boxProps()} />);
    expect(screen.getByRole('checkbox', { name: 'Field' })).toBeOnTheScreen();
  });
});
