import { useState } from 'react';
import { TextInput } from 'react-native';
import {
  ariaState,
  FieldShell,
  inputStyle,
  toDisplayText,
  useFieldAccessibility,
} from './FieldShell';
import type { WidgetProps } from './types';

const NUMBER = /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/;
const WHOLE = /^[-+]?\d+$/;

/**
 * Text to value: empty gives `undefined`, a number gives a number, and anything else stays
 * text, so validation reports "Must be a number." instead of silently dropping it. A whole
 * number too big to be exact (beyond 2^53 - 1) also stays text, rather than being rounded.
 */
export function parseNumber(text: string): unknown {
  const trimmed = text.trim();
  if (trimmed === '') return undefined;
  if (!NUMBER.test(trimmed) || !Number.isFinite(Number(trimmed))) return text;
  if (WHOLE.test(trimmed) && !Number.isSafeInteger(Number(trimmed))) return text;
  return Number(trimmed);
}

/**
 * Whether the schema lets the value go below zero. The number and decimal pads have no minus
 * key on iOS, and on Android they are not signed, so such fields need the `numeric` keyboard.
 */
export function allowsNegative(schema: WidgetProps['schema']): boolean {
  const { minimum, exclusiveMinimum } = schema;
  if (typeof minimum === 'number' && minimum >= 0) return false;
  if (typeof exclusiveMinimum === 'number' && exclusiveMinimum >= 0) return false;
  return true;
}

/** A text box for numbers and whole numbers (`integer`), with a number keyboard. */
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
    schema,
    theme,
    inputRef,
  } = props;
  const a11y = useFieldAccessibility({ required, description, help, error });
  const inactive = disabled || readonly;
  const whole = widget === 'integer' || field.type === 'integer';
  // inputMode wins over keyboardType in React Native and has no signed variant, so it is only
  // set for fields that cannot be negative.
  const keyboard = allowsNegative(schema)
    ? ({ keyboardType: 'numeric' } as const)
    : whole
      ? ({ keyboardType: 'number-pad', inputMode: 'numeric' } as const)
      : ({ keyboardType: 'decimal-pad', inputMode: 'decimal' } as const);
  // Keep what was typed ("1." or "-") while it maps to the same value as the form holds.
  const [text, setText] = useState(() => toDisplayText(value));
  const shown = Object.is(parseNumber(text), value) ? text : toDisplayText(value);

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
      <TextInput
        ref={inputRef}
        testID={`${name}-input`}
        value={shown}
        onChangeText={(next) => {
          setText(next);
          onChange(parseNumber(next));
        }}
        onBlur={onBlur}
        {...keyboard}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.mutedText}
        editable={!inactive}
        autoFocus={autofocus}
        accessibilityLabel={label}
        {...a11y.control}
        {...ariaState({ disabled: inactive })}
        style={inputStyle(theme, Boolean(error), inactive)}
      />
    </FieldShell>
  );
}
