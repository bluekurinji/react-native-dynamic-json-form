/** Colours, spacing, font sizes and corner radius used by every built-in widget. */
export interface Theme {
  colors: {
    /** Labels and entered text. */
    text: string;
    /** Help text, descriptions and placeholders. */
    mutedText: string;
    /** Behind the form. */
    background: string;
    /** Inside text boxes, selects and checkboxes. */
    inputBackground: string;
    border: string;
    /** Submit button, checked checkbox, selected option. */
    primary: string;
    /** Text and ticks drawn on `primary`. */
    onPrimary: string;
    error: string;
    /** Controls that are disabled or read-only. */
    disabled: string;
  };
  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
  };
  fontSize: {
    label: number;
    input: number;
    help: number;
    error: number;
    button: number;
  };
  /** Corner radius of inputs, buttons and the option list. */
  radius: number;
}

/** Any part of a theme. Missing values come from the default theme. */
export interface ThemeOverride {
  colors?: Partial<Theme['colors']>;
  spacing?: Partial<Theme['spacing']>;
  fontSize?: Partial<Theme['fontSize']>;
  radius?: number;
}

export const defaultTheme: Theme = {
  colors: {
    text: '#1c1c1e',
    mutedText: '#5f6368',
    background: '#ffffff',
    inputBackground: '#ffffff',
    border: '#8e8e93',
    primary: '#0b57d0',
    onPrimary: '#ffffff',
    error: '#b3261e',
    disabled: '#e8e8ea',
  },
  spacing: { xs: 4, sm: 8, md: 12, lg: 20 },
  fontSize: { label: 15, input: 16, help: 13, error: 13, button: 16 },
  radius: 8,
};

/**
 * The default colours for dark mode. Every text colour meets WCAG AA (4.5:1) on the
 * backgrounds it is used on, and borders meet 3:1, as the light theme does.
 */
export const darkTheme: Theme = {
  ...defaultTheme,
  colors: {
    text: '#e6e6e8',
    mutedText: '#a8abb0',
    background: '#121212',
    inputBackground: '#1e1e20',
    border: '#8e8e93',
    primary: '#a8c7fa',
    onPrimary: '#062e6f',
    error: '#f2b8b5',
    disabled: '#2c2c2e',
  },
};

/** How much bigger text is with the `largeText` preference, on top of the system text size. */
export const LARGE_TEXT_SCALE = 1.3;

/** The `theme` prop: an override for both modes, plus optional overrides per mode. */
export interface ThemeProp extends ThemeOverride {
  light?: ThemeOverride;
  dark?: ThemeOverride;
}

export type ColorScheme = 'light' | 'dark';

/** A base theme (the default one unless given) with the override on top. */
export function createTheme(override: ThemeOverride = {}, base: Theme = defaultTheme): Theme {
  return {
    colors: { ...base.colors, ...override.colors },
    spacing: { ...base.spacing, ...override.spacing },
    fontSize: { ...base.fontSize, ...override.fontSize },
    radius: override.radius ?? base.radius,
  };
}

/**
 * The theme a form uses: the light or dark base, then the app's overrides for both modes,
 * then its overrides for this mode; with `largeText`, every font size is scaled up.
 * `colorScheme` null (React Native could not tell) means light.
 */
export function resolveTheme(
  theme: ThemeProp = {},
  options: { colorScheme?: ColorScheme | null; largeText?: boolean } = {},
): Theme {
  const scheme: ColorScheme = options.colorScheme === 'dark' ? 'dark' : 'light';
  const { light, dark, ...both } = theme;
  const base = createTheme(both, scheme === 'dark' ? darkTheme : defaultTheme);
  const resolved = createTheme(scheme === 'dark' ? dark : light, base);
  if (!options.largeText) return resolved;
  const fontSize = Object.fromEntries(
    Object.entries(resolved.fontSize).map(([key, size]) => [
      key,
      Math.round(size * LARGE_TEXT_SCALE),
    ]),
  ) as Theme['fontSize'];
  return { ...resolved, fontSize };
}
