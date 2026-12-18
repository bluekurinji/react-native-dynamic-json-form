import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { OptionValue } from '../core/types';
import { ariaState, FieldShell, inputStyle, useFieldAccessibility } from './FieldShell';
import type { WidgetProps } from './types';
import { ChoicePressable } from './ChoicePressable';

/**
 * A button that opens a list of choices. Plain React Native (a Modal), so it works the same
 * on Android, iOS and web, with no native picker to install.
 */
export function SelectWidget(props: WidgetProps) {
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
    placeholder,
    help,
    description,
    options = [],
    theme,
    inputRef,
  } = props;
  const a11y = useFieldAccessibility({ required, description, help, error });
  const [open, setOpen] = useState(false);
  const inactive = disabled || readonly;
  const selected = options.find((option) => Object.is(option.value, value));
  const shown = selected?.label ?? placeholder ?? 'Select…';

  const close = () => {
    setOpen(false);
    onBlur();
  };
  const choose = (next: OptionValue | undefined) => {
    onChange(next);
    close();
  };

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
      <Pressable
        ref={inputRef}
        testID={`${name}-input`}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${shown}`}
        {...a11y.control}
        {...ariaState({ disabled: inactive, expanded: open })}
        disabled={inactive}
        onPress={() => {
          setOpen(true);
        }}
        style={[inputStyle(theme, Boolean(error), inactive), styles.button]}
      >
        <Text
          style={{
            flex: 1,
            fontSize: theme.fontSize.input,
            color: selected ? theme.colors.text : theme.colors.mutedText,
          }}
        >
          {shown}
        </Text>
        <Text
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={{ color: theme.colors.mutedText, fontSize: theme.fontSize.input }}
        >
          ▾
        </Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        {/* The backdrop sits behind the sheet, not around it: React Native Web renders a
            button role as an HTML <button>, and the options must not be nested inside it. */}
        <View style={styles.overlay}>
          <Pressable
            testID={`${name}-backdrop`}
            accessibilityLabel="Close"
            accessibilityRole="button"
            style={StyleSheet.absoluteFill}
            onPress={close}
          />
          <View
            testID={`${name}-options`}
            accessibilityViewIsModal
            style={[
              styles.sheet,
              {
                backgroundColor: theme.colors.background,
                borderRadius: theme.radius,
                padding: theme.spacing.sm,
              },
            ]}
          >
            <Text
              accessibilityRole="header"
              style={{
                color: theme.colors.text,
                fontSize: theme.fontSize.label,
                fontWeight: '600',
                padding: theme.spacing.sm,
              }}
            >
              {label}
            </Text>
            <ScrollView>
              {options.map((option, index) => {
                const isSelected = option === selected;
                return (
                  <ChoicePressable
                    key={`${index}-${String(option.value)}`}
                    testID={`${name}-option-${index}`}
                    accessibilityRole="radio"
                    accessibilityLabel={option.label}
                    {...ariaState({ checked: isSelected })}
                    onPress={() => {
                      choose(option.value);
                    }}
                    style={{
                      minHeight: 44,
                      justifyContent: 'center',
                      paddingHorizontal: theme.spacing.md,
                      borderRadius: theme.radius,
                      backgroundColor: isSelected ? theme.colors.primary : 'transparent',
                    }}
                  >
                    <Text
                      style={{
                        fontSize: theme.fontSize.input,
                        color: isSelected ? theme.colors.onPrimary : theme.colors.text,
                      }}
                    >
                      {option.label}
                    </Text>
                  </ChoicePressable>
                );
              })}
              {!required && selected ? (
                <Pressable
                  testID={`${name}-clear`}
                  accessibilityRole="button"
                  accessibilityLabel={`Clear ${label}`}
                  onPress={() => {
                    choose(undefined);
                  }}
                  style={{ minHeight: 44, justifyContent: 'center', padding: theme.spacing.md }}
                >
                  <Text style={{ fontSize: theme.fontSize.input, color: theme.colors.mutedText }}>
                    Clear
                  </Text>
                </Pressable>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </FieldShell>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center' },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: { maxHeight: '80%', width: '100%', maxWidth: 480, alignSelf: 'center' },
});
