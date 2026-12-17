import { useState } from 'react';
import { TextInput } from 'react-native';
import { FieldShell, accessibilityHint, inputStyle, toDisplayText } from './FieldShell';
import type { WidgetProps } from './types';

const NUMBER = /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/;

/**
 * Text to value: empty gives `undefined`, a number gives a number, and anything else stays
 * text, so validation reports "Must be a number." instead of silently dropping it.
 */
export function parseNumber(text: string): unknown {
  const trimmed = text.trim();
  if (trimmed === '') return undefined;
  return NUMBER.test(trimmed) ? Number(trimmed) : text;
}

/** A text box for numbers and whole numbers (`integer`), with the number keyboard. */
export function NumberWidget(props: WidgetProps) {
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
    autofocus,
    placeholder,
    help,
    description,
    widget,
    field,
    theme,
    inputRef,
  } = props;
  const inactive = disabled || readonly;
  const whole = widget === 'integer' || field.type === 'integer';
  // Keep what was typed ("1." or "-") while it maps to the same value as the form holds.
  const [text, setText] = useState(() => toDisplayText(value));
  const shown = Object.is(parseNumber(text), value) ? text : toDisplayText(value);

  return (
    <FieldShell
      name={name}
      label={label}
      required={required}
      description={description}
      help={help}
      error={error}
      theme={theme}
    >
      <TextInput
        ref={inputRef}
        testID={`${name}-input`}
        value={shown}
        onChangeText={(next) => {
          setText(next);
          onChange(parseNumber(next));
        }}
        onBlur={onBlur}
        keyboardType={whole ? 'number-pad' : 'decimal-pad'}
        inputMode={whole ? 'numeric' : 'decimal'}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.mutedText}
        editable={!inactive}
        autoFocus={autofocus}
        accessibilityLabel={label}
        accessibilityHint={accessibilityHint(help, error)}
        accessibilityState={{ disabled: inactive }}
        style={inputStyle(theme, Boolean(error), inactive)}
      />
    </FieldShell>
  );
}
