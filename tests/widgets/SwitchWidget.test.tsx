import { fireEvent, render, screen } from '@testing-library/react-native';
import { SwitchWidget } from '../../src/widgets';
import { widgetProps } from './helpers';

const props = (overrides = {}) => widgetProps({ widget: 'switch', ...overrides });

describe('SwitchWidget', () => {
  it('renders the label once for screen readers, on the switch', async () => {
    await render(<SwitchWidget {...props({ required: true })} />);
    expect(screen.getByTestId('field-label', { includeHiddenElements: true })).toHaveTextContent(
      'Field *',
    );
    expect(screen.getByRole('switch', { name: 'Field' })).toBeOnTheScreen();
  });

  it('shows the value: on only for true', async () => {
    const { rerender } = await render(<SwitchWidget {...props({ value: true })} />);
    expect(screen.getByRole('switch')).toHaveProp('value', true);
    await rerender(<SwitchWidget {...props({ value: 'true' })} />);
    expect(screen.getByRole('switch')).toHaveProp('value', false);
  });

  it('reports the change and validates straight away', async () => {
    const p = props();
    await render(<SwitchWidget {...p} />);
    await fireEvent(screen.getByRole('switch'), 'valueChange', true);
    expect(p.onChange).toHaveBeenCalledWith(true);
    expect(p.onBlur).toHaveBeenCalledTimes(1);
  });

  it('shows the error, also in the hint', async () => {
    await render(<SwitchWidget {...props({ error: 'You must accept.' })} />);
    expect(screen.getByTestId('field-error')).toHaveTextContent('You must accept.');
    expect(screen.getByRole('switch')).toHaveProp('accessibilityHint', 'You must accept.');
  });

  it('is disabled when disabled or read-only', async () => {
    const { rerender } = await render(<SwitchWidget {...props({ disabled: true })} />);
    expect(screen.getByRole('switch')).toBeDisabled();
    await rerender(<SwitchWidget {...props({ readonly: true })} />);
    expect(screen.getByRole('switch')).toBeDisabled();
  });
});
