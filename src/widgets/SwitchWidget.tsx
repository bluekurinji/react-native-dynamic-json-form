import { StyleSheet, Switch, Text, View } from 'react-native';
import { FieldShell, useFieldAccessibility } from './FieldShell';
import type { WidgetProps } from './types';

/**
 * An on/off switch for a boolean, with the label beside it. React Native's Switch has the
 * `switch` role on Android and iOS, and React Native Web renders it as a checkbox input with
 * `role="switch"`. Each change validates straight away.
 */
export function SwitchWidget(props: WidgetProps) {
  const {
    name,
    value,
    onChange,
    onBlur,
    label,
    error,
    disabled,
    readonly,
    required,
    help,
    description,
    theme,
    inputRef,
  } = props;
  const a11y = useFieldAccessibility({ required, description, help, error });
  const inactive = disabled || readonly;

  return (
    <FieldShell
      ids={a11y.ids}
      name={name}
      label={label}
      required={required}
      description={description}
      help={help}
      error={error}
      theme={theme}
      showLabel={false}
    >
      <View style={[styles.row, { minHeight: 44 }]}>
        <Text
          testID={`${name}-label`}
          importantForAccessibility="no"
          accessibilityElementsHidden
          style={{
            color: theme.colors.text,
            fontSize: theme.fontSize.label,
            flexShrink: 1,
            marginRight: theme.spacing.md,
          }}
        >
          {label}
          {required ? ' *' : ''}
        </Text>
        <Switch
          ref={inputRef}
          testID={`${name}-input`}
          value={value === true}
          onValueChange={(next) => {
            onChange(next);
            onBlur();
          }}
          disabled={inactive}
          trackColor={{
            false: error ? theme.colors.error : theme.colors.border,
            true: theme.colors.primary,
          }}
          thumbColor={theme.colors.inputBackground}
          ios_backgroundColor={error ? theme.colors.error : theme.colors.border}
          accessibilityLabel={label}
          {...a11y.control}
        />
      </View>
    </FieldShell>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
