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

/** The default theme with the override on top. */
export function createTheme(override: ThemeOverride = {}): Theme {
  return {
    colors: { ...defaultTheme.colors, ...override.colors },
    spacing: { ...defaultTheme.spacing, ...override.spacing },
    fontSize: { ...defaultTheme.fontSize, ...override.fontSize },
    radius: override.radius ?? defaultTheme.radius,
  };
}
