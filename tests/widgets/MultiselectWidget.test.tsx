import { fireEvent, render, screen } from '@testing-library/react-native';
import { MultiselectWidget } from '../../src/widgets';
import { widgetProps } from './helpers';

const options = [
  { value: 'a', label: 'Apple' },
  { value: 0, label: 'Zero' },
  { value: 'c', label: 'Cherry' },
];
const props = (overrides = {}) =>
  widgetProps({ widget: 'multiselect', options, schema: { type: 'array' }, ...overrides });

describe('MultiselectWidget', () => {
  it('renders the label and a labelled checkbox per choice', async () => {
    await render(<MultiselectWidget {...props()} />);
    expect(screen.getByTestId('field-label')).toHaveTextContent('Field');
    expect(
      screen.getAllByRole('checkbox').map((c) => c.props.accessibilityLabel as string),
    ).toEqual(['Apple', 'Zero', 'Cherry']);
  });

  it('ticks the chosen values, matching exactly, and ignores a value that is not an array', async () => {
    const { rerender } = await render(<MultiselectWidget {...props({ value: [0, 'c'] })} />);
    expect(screen.getByRole('checkbox', { name: 'Zero' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Cherry' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Apple' })).not.toBeChecked();
    await rerender(<MultiselectWidget {...props({ value: 'a' })} />);
    expect(screen.queryAllByRole('checkbox', { checked: true })).toHaveLength(0);
  });

  it('adds in the options order, removes, and validates on each press', async () => {
    const p = props({ value: ['c'] });
    const { rerender } = await render(<MultiselectWidget {...p} />);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Apple' }));
    expect(p.onChange).toHaveBeenLastCalledWith(['a', 'c']);
    await rerender(<MultiselectWidget {...p} value={['a', 'c']} />);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Apple' }));
    expect(p.onChange).toHaveBeenLastCalledWith(['c']);
    expect(p.onBlur).toHaveBeenCalledTimes(2);
  });

  it('gives undefined when the last tick is removed, so required applies', async () => {
    const p = props({ value: ['c'] });
    await render(<MultiselectWidget {...p} />);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Cherry' }));
    expect(p.onChange).toHaveBeenLastCalledWith(undefined);
  });

  it('shows the error, with the hint on the first choice', async () => {
    await render(<MultiselectWidget {...props({ error: 'Choose at most 2.' })} />);
    expect(screen.getByTestId('field-error')).toHaveTextContent('Choose at most 2.');
    expect(screen.getByRole('checkbox', { name: 'Apple' })).toHaveProp(
      'accessibilityHint',
      'Choose at most 2.',
    );
  });

  it('cannot be changed when disabled or read-only', async () => {
    const p = props({ disabled: true });
    const { rerender } = await render(<MultiselectWidget {...p} />);
    for (const box of screen.getAllByRole('checkbox')) expect(box).toBeDisabled();
    await rerender(<MultiselectWidget {...p} disabled={false} readonly />);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Apple' }));
    expect(p.onChange).not.toHaveBeenCalled();
  });

  it('renders nothing to tick with no options', async () => {
    await render(<MultiselectWidget {...widgetProps({ widget: 'multiselect' })} />);
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  });
});
