import { fireEvent, render, screen } from '@testing-library/react-native';
import { RadioWidget } from '../../src/widgets';
import { widgetProps } from './helpers';

const options = [
  { value: 'economy', label: 'Economy' },
  { value: 0, label: 'Zero' },
  { value: '', label: '(empty)' },
  { value: null, label: 'None' },
];
const props = (overrides = {}) => widgetProps({ widget: 'radio', options, ...overrides });

describe('RadioWidget', () => {
  it('renders the label and every choice as a radio button in a labelled group', async () => {
    await render(<RadioWidget {...props()} />);
    expect(screen.getByTestId('field-label')).toHaveTextContent('Field');
    // The group is not itself an accessibility element (on iOS that would merge the radio
    // buttons into one), so it is found by test ID.
    const group = screen.getByTestId('field-input');
    expect(group).toHaveProp('accessibilityRole', 'radiogroup');
    expect(group).toHaveProp('accessibilityLabel', 'Field');
    expect(screen.getAllByRole('radio').map((r) => r.props.accessibilityLabel as string)).toEqual([
      'Economy',
      'Zero',
      '(empty)',
      'None',
    ]);
  });

  it.each([
    ['economy', 'Economy'],
    [0, 'Zero'],
    ['', '(empty)'],
    [null, 'None'],
  ])('shows %p as chosen, matching exactly', async (value, chosen) => {
    await render(<RadioWidget {...props({ value })} />);
    expect(screen.getByRole('radio', { checked: true })).toHaveProp('accessibilityLabel', chosen);
    expect(screen.getAllByRole('radio', { checked: false })).toHaveLength(3);
  });

  it('chooses on press and validates straight away', async () => {
    const p = props();
    await render(<RadioWidget {...p} />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Zero' }));
    expect(p.onChange).toHaveBeenCalledWith(0);
    expect(p.onBlur).toHaveBeenCalledTimes(1);
  });

  it('can clear an optional field, but not a required one', async () => {
    const p = props({ value: 'economy' });
    const { rerender } = await render(<RadioWidget {...p} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Clear Field' }));
    expect(p.onChange).toHaveBeenCalledWith(undefined);
    await rerender(<RadioWidget {...p} required />);
    expect(screen.queryByTestId('field-clear')).toBeNull();
    await rerender(<RadioWidget {...props()} />);
    expect(screen.queryByTestId('field-clear')).toBeNull();
  });

  it('shows the error, also in the group hint', async () => {
    await render(<RadioWidget {...props({ error: 'Choose one.' })} />);
    expect(screen.getByTestId('field-error')).toHaveTextContent('Choose one.');
    expect(screen.getByTestId('field-input')).toHaveProp('accessibilityHint', 'Choose one.');
  });

  it('cannot be changed when disabled or read-only, and offers no Clear', async () => {
    const p = props({ disabled: true, value: 'economy' });
    const { rerender } = await render(<RadioWidget {...p} />);
    expect(screen.getByTestId('field-input')).toBeDisabled();
    for (const radio of screen.getAllByRole('radio')) expect(radio).toBeDisabled();
    expect(screen.queryByTestId('field-clear')).toBeNull();
    await rerender(<RadioWidget {...props({ readonly: true })} />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Economy' }));
    expect(p.onChange).not.toHaveBeenCalled();
  });

  it('renders an empty group when there are no options', async () => {
    await render(<RadioWidget {...widgetProps({ widget: 'radio' })} />);
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
  });
});
