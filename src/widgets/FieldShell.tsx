import { useId, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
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
  /** From useFieldAccessibility: lets the control point at the help, error and description. */
  ids?: FieldIds;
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
  ids,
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
        <Text
          testID={`${name}-description`}
          nativeID={ids?.description}
          style={[muted, { marginBottom: theme.spacing.xs }]}
        >
          {description}
        </Text>
      ) : null}
      {children}
      {required && ids && Platform.OS === 'web' ? (
        // The * after the label is decoration; in the browser the control is described as
        // required by this text, which is hidden from sight but not from screen readers.
        <Text nativeID={ids.required} style={styles.visuallyHidden}>
          Required
        </Text>
      ) : null}
      {help ? (
        <Text
          testID={`${name}-help`}
          nativeID={ids?.help}
          style={[muted, { marginTop: theme.spacing.xs }]}
        >
          {help}
        </Text>
      ) : null}
      {error ? (
        <Text
          testID={`${name}-error`}
          nativeID={ids?.error}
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
  visuallyHidden: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 },
});

/** Unique IDs for the parts of one field, so the control can point at them. */
export interface FieldIds {
  description: string;
  help: string;
  error: string;
  required: string;
}

export interface FieldAccessibilityInput {
  required: boolean;
  description?: string;
  help?: string;
  error?: string;
}

/**
 * What a field's control needs to tell screen readers it is required, what its description and
 * help say, and what is wrong with it. Pass `ids` to FieldShell and spread `control` on the
 * control. On Android and iOS that is a hint ("Required. Airport code. This field is
 * required."); React Native Web drops hints, so in the browser it is `aria-describedby`
 * pointing at the texts FieldShell shows, and `aria-invalid` while there is an error.
 */
export function useFieldAccessibility(input: FieldAccessibilityInput) {
  const base = useId();
  const ids: FieldIds = {
    description: `${base}-description`,
    help: `${base}-help`,
    error: `${base}-error`,
    required: `${base}-required`,
  };
  return { ids, control: fieldAccessibilityProps(input, ids, Platform.OS) };
}

/** The props useFieldAccessibility gives the control, for the given platform. */
export function fieldAccessibilityProps(
  { required, description, help, error }: FieldAccessibilityInput,
  ids: FieldIds,
  platform: string,
) {
  if (platform !== 'web') {
    const parts = [required ? 'Required' : undefined, description, help, error];
    const hint = parts.filter((part): part is string => Boolean(part)).join('. ');
    return { accessibilityHint: hint || undefined };
  }
  const describedBy = [
    required ? ids.required : undefined,
    description ? ids.description : undefined,
    help ? ids.help : undefined,
    error ? ids.error : undefined,
  ].filter((id): id is string => id !== undefined);
  // React Native's types do not list these web-only props; React Native Web forwards them.
  return {
    ...(describedBy.length > 0 ? { 'aria-describedby': describedBy.join(' ') } : {}),
    ...(error ? { 'aria-invalid': true } : {}),
  } as object;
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
