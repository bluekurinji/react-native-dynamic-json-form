import { accessibilityHint, ariaState } from '../../src/widgets/FieldShell';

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

describe('accessibilityHint', () => {
  it('joins help and error, skipping what is missing', () => {
    expect(accessibilityHint('Airport code', 'Required')).toBe('Airport code. Required');
    expect(accessibilityHint(undefined, 'Required')).toBe('Required');
    expect(accessibilityHint()).toBeUndefined();
  });
});
