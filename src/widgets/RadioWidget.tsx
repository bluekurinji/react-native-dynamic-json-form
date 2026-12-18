import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ariaState, FieldShell, useFieldAccessibility } from './FieldShell';
import type { WidgetProps } from './types';
import { ChoicePressable } from './ChoicePressable';

/**
 * All choices shown at once, one selectable (a radio group). Each press validates straight
 * away. An optional field gets a Clear button once something is chosen, since a radio
 * button cannot be unticked.
 */
export function RadioWidget(props: WidgetProps) {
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
  const selectedIndex = options.findIndex((option) => Object.is(option.value, value));
  const choose = (next: unknown) => {
    onChange(next);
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
      <View
        testID={`${name}-input`}
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        {...a11y.control}
        {...ariaState({ disabled: inactive })}
      >
        {options.map((option, index) => {
          const checked = index === selectedIndex;
          return (
            <ChoicePressable
              key={`${index}-${String(option.value)}`}
              ref={index === Math.max(selectedIndex, 0) ? inputRef : undefined}
              testID={`${name}-option-${index}`}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              {...ariaState({ checked, disabled: inactive })}
              disabled={inactive}
              onPress={() => {
                choose(option.value);
              }}
              style={[styles.row, { minHeight: 44 }]}
            >
              <View
                style={[
                  styles.circle,
                  {
                    width: size,
                    height: size,
                    borderRadius: size / 2,
                    borderColor: checked
                      ? theme.colors.primary
                      : error
                        ? theme.colors.error
                        : theme.colors.border,
                    backgroundColor: inactive
                      ? theme.colors.disabled
                      : theme.colors.inputBackground,
                    marginRight: theme.spacing.sm,
                  },
                ]}
              >
                {checked ? (
                  <View
                    style={{
                      width: size / 2,
                      height: size / 2,
                      borderRadius: size / 4,
                      backgroundColor: theme.colors.primary,
                    }}
                  />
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
        {!required && selectedIndex >= 0 && !inactive ? (
          <Pressable
            testID={`${name}-clear`}
            accessibilityRole="button"
            accessibilityLabel={`Clear ${label}`}
            onPress={() => {
              choose(undefined);
            }}
            style={[styles.row, { minHeight: 44 }]}
          >
            <Text style={{ color: theme.colors.primary, fontSize: theme.fontSize.input }}>
              Clear
            </Text>
          </Pressable>
        ) : null}
      </View>
    </FieldShell>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  circle: { borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
