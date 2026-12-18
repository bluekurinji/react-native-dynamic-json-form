import { render, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { TextWidget } from '../../src/widgets';
import { ariaState, fieldAccessibilityProps } from '../../src/widgets/FieldShell';
import { widgetProps } from './helpers';

describe('ariaState', () => {
  // React Native Web 0.21 ignores accessibilityState; only aria-* props reach the browser.
  // The web smoke tests (e2e/a11y.spec.ts) check the result in a real browser with axe.
  it('gives each state as the aria-* prop React Native and React Native Web both read', () => {
    expect(
      ariaState({ checked: true, selected: false, disabled: true, expanded: false, busy: true }),
    ).toEqual({
      'aria-checked': true,
      'aria-selected': false,
      'aria-disabled': true,
      'aria-expanded': false,
      'aria-busy': true,
    });
  });

  it('leaves out states it was not given', () => {
    expect(ariaState({})).toEqual({
      'aria-checked': undefined,
      'aria-selected': undefined,
      'aria-disabled': undefined,
      'aria-expanded': undefined,
      'aria-busy': undefined,
    });
  });
});

describe('fieldAccessibilityProps', () => {
  const ids = { description: 'd', help: 'h', error: 'e', required: 'r' };
  const all = {
    required: true,
    description: 'Where from',
    help: 'Airport code',
    error: 'Too short',
  };

  it('on Android and iOS, says required, then description, help and error in the hint', () => {
    expect(fieldAccessibilityProps(all, ids, 'android')).toEqual({
      accessibilityHint: 'Required. Where from. Airport code. Too short',
    });
    expect(fieldAccessibilityProps({ required: false, help: 'Airport code' }, ids, 'ios')).toEqual({
      accessibilityHint: 'Airport code',
    });
    expect(fieldAccessibilityProps({ required: false }, ids, 'ios')).toEqual({
      accessibilityHint: undefined,
    });
  });

  it('on web, where hints are dropped, points at the texts and marks errors invalid', () => {
    expect(fieldAccessibilityProps(all, ids, 'web')).toEqual({
      'aria-describedby': 'r d h e',
      'aria-invalid': true,
    });
    expect(fieldAccessibilityProps({ required: false, help: 'Airport code' }, ids, 'web')).toEqual({
      'aria-describedby': 'h',
    });
    expect(fieldAccessibilityProps({ required: false }, ids, 'web')).toEqual({});
  });
});

describe('a field tells screen readers what it needs', () => {
  const props = () => widgetProps({ required: true, help: 'Airport code', error: 'Use 3 letters' });

  it('on Android and iOS, in the hint', async () => {
    await render(<TextWidget {...props()} />);
    expect(screen.getByTestId('field-input')).toHaveProp(
      'accessibilityHint',
      'Required. Airport code. Use 3 letters',
    );
  });

  it('on web, by pointing at the required, help and error texts', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    await render(<TextWidget {...props()} />);
    const input = screen.getByTestId('field-input');
    expect(input).toHaveProp('aria-invalid', true);
    const ids = String(input.props['aria-describedby']).split(' ');
    expect(ids).toHaveLength(3);
    const [required, help, error] = ids;
    expect(screen.getByText('Required')).toHaveProp('nativeID', required);
    expect(screen.getByTestId('field-help')).toHaveProp('nativeID', help);
    expect(screen.getByTestId('field-error')).toHaveProp('nativeID', error);
  });

  it('gives each field its own IDs, so two forms on a page do not clash', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    await render(
      <>
        <TextWidget {...props()} />
        <TextWidget {...props()} />
      </>,
    );
    const [first, second] = screen.getAllByTestId('field-input');
    expect(first?.props['aria-describedby']).not.toEqual(second?.props['aria-describedby']);
  });
});
