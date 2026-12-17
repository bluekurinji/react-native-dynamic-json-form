import { createTheme, defaultTheme } from '../../src/theme';

describe('createTheme', () => {
  it('returns the default theme with no override', () => {
    expect(createTheme()).toEqual(defaultTheme);
  });

  it('merges each part', () => {
    const theme = createTheme({
      colors: { primary: 'red' },
      spacing: { md: 99 },
      fontSize: { label: 20 },
      radius: 0,
    });
    expect(theme.colors.primary).toBe('red');
    expect(theme.colors.text).toBe(defaultTheme.colors.text);
    expect(theme.spacing).toEqual({ ...defaultTheme.spacing, md: 99 });
    expect(theme.fontSize.label).toBe(20);
    expect(theme.radius).toBe(0);
  });
});
