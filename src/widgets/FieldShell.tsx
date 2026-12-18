import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Theme } from '../theme/theme';

export interface FieldShellProps {
  /** Used to build test IDs: `${name}-label`, `${name}-help`, `${name}-error`. */
  name: string;
  label: string;
  required: boolean;
  description?: string;
  help?: string;
  error?: string;
  theme: Theme;
  /** False for widgets that show the label themselves, such as a checkbox. */
  showLabel?: boolean;
  children: ReactNode;
}

/** Label, description, the control, help text and error message, stacked. */
export function FieldShell({
  name,
  label,
  required,
  description,
  help,
  error,
  theme,
  showLabel = true,
  children,
}: FieldShellProps) {
  const muted = { color: theme.colors.mutedText, fontSize: theme.fontSize.help };
  return (
    <View style={[styles.field, { marginBottom: theme.spacing.lg }]}>
      {showLabel ? (
        <Text
          testID={`${name}-label`}
          style={[
            styles.label,
            {
              color: theme.colors.text,
              fontSize: theme.fontSize.label,
              marginBottom: theme.spacing.xs,
            },
          ]}
        >
          {label}
          {required ? <Text accessibilityElementsHidden>{' *'}</Text> : null}
        </Text>
      ) : null}
      {description ? (
        <Text testID={`${name}-description`} style={[muted, { marginBottom: theme.spacing.xs }]}>
          {description}
        </Text>
      ) : null}
      {children}
      {help ? (
        <Text testID={`${name}-help`} style={[muted, { marginTop: theme.spacing.xs }]}>
          {help}
        </Text>
      ) : null}
      {error ? (
        <Text
          testID={`${name}-error`}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={{
            color: theme.colors.error,
            fontSize: theme.fontSize.error,
            marginTop: theme.spacing.xs,
          }}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { alignSelf: 'stretch' },
  label: { fontWeight: '600' },
});

/** Accessibility hint for a field: help text, then the error. */
export function accessibilityHint(help?: string, error?: string): string | undefined {
  const parts = [help, error].filter((part): part is string => Boolean(part));
  return parts.length > 0 ? parts.join('. ') : undefined;
}

/** Shared look of text boxes and the select button. */
export function inputStyle(theme: Theme, error: boolean, inactive: boolean) {
  return {
    borderWidth: 1,
    borderColor: error ? theme.colors.error : theme.colors.border,
    borderRadius: theme.radius,
    backgroundColor: inactive ? theme.colors.disabled : theme.colors.inputBackground,
    color: theme.colors.text,
    fontSize: theme.fontSize.input,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    minHeight: 44,
  };
}

/** What a text box shows for a value: text and numbers as they are, nothing for no value. */
export function toDisplayText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return value === undefined || value === null ? '' : JSON.stringify(value);
}

export interface AccessibleState {
  checked?: boolean;
  selected?: boolean;
  disabled?: boolean;
  expanded?: boolean;
  busy?: boolean;
}

/**
 * A control's state as `aria-*` props. React Native reads these on Android and iOS, and React
 * Native Web 0.21 turns them into HTML; it ignores `accessibilityState`, so a screen reader in
 * the browser would not hear "checked" or "disabled".
 */
export function ariaState(state: AccessibleState) {
  return {
    'aria-checked': state.checked,
    'aria-selected': state.selected,
    'aria-disabled': state.disabled,
    'aria-expanded': state.expanded,
    'aria-busy': state.busy,
  };
}
