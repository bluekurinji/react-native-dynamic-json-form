import {
  LARGE_TEXT_SCALE,
  createTheme,
  darkTheme,
  defaultTheme,
  resolveTheme,
} from '../../src/theme';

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

describe('resolveTheme', () => {
  it('is the default theme in light mode, and when the scheme is unknown', () => {
    expect(resolveTheme()).toEqual(defaultTheme);
    expect(resolveTheme({}, { colorScheme: null })).toEqual(defaultTheme);
    expect(resolveTheme({}, { colorScheme: 'light' })).toEqual(defaultTheme);
  });

  it('uses the dark colours in dark mode, keeping sizes', () => {
    const theme = resolveTheme({}, { colorScheme: 'dark' });
    expect(theme).toEqual(darkTheme);
    expect(theme.fontSize).toEqual(defaultTheme.fontSize);
  });

  it('applies the shared override in both modes, then the one for the mode', () => {
    const prop = {
      colors: { primary: 'brand' },
      radius: 2,
      light: { colors: { background: 'paper' } },
      dark: { colors: { background: 'ink', primary: 'brand-dark' } },
    };
    const light = resolveTheme(prop, { colorScheme: 'light' });
    expect(light.colors).toEqual({ ...defaultTheme.colors, primary: 'brand', background: 'paper' });
    expect(light.radius).toBe(2);
    const dark = resolveTheme(prop, { colorScheme: 'dark' });
    expect(dark.colors).toEqual({ ...darkTheme.colors, primary: 'brand-dark', background: 'ink' });
    expect(dark.radius).toBe(2);
  });

  it('scales every font size with largeText, after the overrides', () => {
    const theme = resolveTheme({ fontSize: { input: 20 } }, { largeText: true });
    expect(theme.fontSize).toEqual({
      label: Math.round(defaultTheme.fontSize.label * LARGE_TEXT_SCALE),
      input: 26,
      help: Math.round(defaultTheme.fontSize.help * LARGE_TEXT_SCALE),
      error: Math.round(defaultTheme.fontSize.error * LARGE_TEXT_SCALE),
      button: Math.round(defaultTheme.fontSize.button * LARGE_TEXT_SCALE),
    });
    expect(theme.colors).toEqual(defaultTheme.colors);
  });

  it('can build on another base theme', () => {
    expect(createTheme({ radius: 1 }, darkTheme)).toEqual({ ...darkTheme, radius: 1 });
  });
});
