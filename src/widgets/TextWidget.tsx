import { TextInput, type TextInputProps } from 'react-native';
import { FieldShell, accessibilityHint, inputStyle, toDisplayText } from './FieldShell';
import type { WidgetProps } from './types';

/** Keyboard and text settings per widget name the text widget can stand in for. */
const VARIANTS: Record<string, TextInputProps> = {
  email: {
    keyboardType: 'email-address',
    autoCapitalize: 'none',
    autoCorrect: false,
    autoComplete: 'email',
    textContentType: 'emailAddress',
    inputMode: 'email',
  },
  phone: {
    keyboardType: 'phone-pad',
    autoComplete: 'tel',
    textContentType: 'telephoneNumber',
    inputMode: 'tel',
  },
  password: {
    secureTextEntry: true,
    autoCapitalize: 'none',
    autoCorrect: false,
    autoComplete: 'password',
    textContentType: 'password',
  },
  textarea: { multiline: true, numberOfLines: 4, textAlignVertical: 'top' },
  date: { placeholder: 'YYYY-MM-DD', autoCorrect: false, autoCapitalize: 'none' },
  time: { placeholder: 'HH:MM:SSZ', autoCorrect: false, autoCapitalize: 'none' },
};

/**
 * A text box. An empty box gives `undefined`, so `required` applies. The email box drops
 * spaces at either end, such as the one Android keyboards add after a suggestion.
 */
export function TextWidget(props: WidgetProps) {
  const {
    name,
    value,
    onChange,
    onBlur,
    label,
    error,
    schema,
    disabled,
    readonly,
    required,
    autofocus,
    placeholder,
    help,
    description,
    widget,
    theme,
    inputRef,
  } = props;
  const variant = VARIANTS[widget] ?? {};
  const inactive = disabled || readonly;
  const text = toDisplayText(value);
  const maxLength = typeof schema.maxLength === 'number' ? schema.maxLength : undefined;
  const style = inputStyle(theme, Boolean(error), inactive);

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
        {...variant}
        ref={inputRef}
        testID={`${name}-input`}
        value={text}
        onChangeText={(next) => {
          const text = widget === 'email' ? next.trim() : next;
          onChange(text === '' ? undefined : text);
        }}
        onBlur={onBlur}
        placeholder={placeholder ?? variant.placeholder}
        placeholderTextColor={theme.colors.mutedText}
        editable={!inactive}
        autoFocus={autofocus}
        maxLength={maxLength}
        accessibilityLabel={label}
        accessibilityHint={accessibilityHint(help, error)}
        accessibilityState={{ disabled: inactive }}
        aria-invalid={Boolean(error)}
        aria-required={required}
        style={variant.multiline ? [style, { minHeight: 96 }] : style}
      />
    </FieldShell>
  );
}
