import { StyleSheet, Text, View } from 'react-native';
import type { OptionValue } from '../core/types';
import { ariaState, FieldShell, useFieldAccessibility } from './FieldShell';
import type { WidgetProps } from './types';
import { ChoicePressable } from './ChoicePressable';

/**
 * Several choices from a list (an array of enum values), as a list of checkboxes. The value
 * keeps the options' order. Unticking everything gives `undefined`, so `required` applies;
 * `minItems`, `maxItems` and `uniqueItems` are left to validation, which runs on each press.
 */
export function MultiselectWidget(props: WidgetProps) {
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
    options = [],
    theme,
    inputRef,
  } = props;
  const a11y = useFieldAccessibility({ required, description, help, error });
  const inactive = disabled || readonly;
  const chosen = Array.isArray(value) ? (value as unknown[]) : [];
  const isChosen = (option: OptionValue) => chosen.some((item) => Object.is(item, option));
  const toggle = (option: OptionValue) => {
    const next = options
      .map((o) => o.value)
      .filter((v) => (Object.is(v, option) ? !isChosen(v) : isChosen(v)));
    onChange(next.length > 0 ? next : undefined);
    onBlur();
  };
  const size = 22;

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
    >
      <View testID={`${name}-input`} {...ariaState({ disabled: inactive })}>
        {options.map((option, index) => {
          const checked = isChosen(option.value);
          return (
            <ChoicePressable
              key={`${index}-${String(option.value)}`}
              ref={index === 0 ? inputRef : undefined}
              testID={`${name}-option-${index}`}
              accessibilityRole="checkbox"
              accessibilityLabel={option.label}
              {...(index === 0 ? a11y.control : {})}
              {...ariaState({ checked, disabled: inactive })}
              disabled={inactive}
              onPress={() => {
                toggle(option.value);
              }}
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
                    style={{
                      color: theme.colors.onPrimary,
                      fontSize: size * 0.7,
                      lineHeight: size,
                    }}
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
                style={{ color: theme.colors.text, fontSize: theme.fontSize.input, flexShrink: 1 }}
              >
                {option.label}
              </Text>
            </ChoicePressable>
          );
        })}
      </View>
    </FieldShell>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  box: { borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
