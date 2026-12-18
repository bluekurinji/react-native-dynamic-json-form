import { StyleSheet, Text, View } from 'react-native';
import { ariaState, FieldShell, useFieldAccessibility } from './FieldShell';
import type { WidgetProps } from './types';
import { ChoicePressable } from './ChoicePressable';

/** A box with a tick for a boolean. Each press validates straight away. */
export function CheckboxWidget(props: WidgetProps) {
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
  const checked = value === true;
  const inactive = disabled || readonly;
  const size = 24;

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
      <ChoicePressable
        ref={inputRef}
        testID={`${name}-input`}
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        {...a11y.control}
        {...ariaState({ checked, disabled: inactive })}
        disabled={inactive}
        onPress={() => {
          onChange(!checked);
          onBlur();
        }}
        hitSlop={8}
        style={[styles.row, { minHeight: 44 }]}
      >
        <View
          style={[
            styles.box,
            {
              width: size,
              height: size,
              borderRadius: theme.radius / 2,
              borderColor: error ? theme.colors.error : theme.colors.border,
              backgroundColor: checked
                ? theme.colors.primary
                : inactive
                  ? theme.colors.disabled
                  : theme.colors.inputBackground,
              marginRight: theme.spacing.sm,
            },
          ]}
        >
          {checked ? (
            <Text
              style={{ color: theme.colors.onPrimary, fontSize: size * 0.7, lineHeight: size }}
              // An icon in a fixed-size box: it must not grow with the system text size.
              allowFontScaling={false}
              accessibilityElementsHidden
              importantForAccessibility="no"
            >
              ✓
            </Text>
          ) : null}
        </View>
        <Text
          testID={`${name}-label`}
          style={{ color: theme.colors.text, fontSize: theme.fontSize.label, flexShrink: 1 }}
        >
          {label}
          {required ? ' *' : ''}
        </Text>
      </ChoicePressable>
    </FieldShell>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  box: { borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
