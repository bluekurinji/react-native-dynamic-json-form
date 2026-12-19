import { TextInput, type TextInputProps } from 'react-native';
import { MAX_TEXT_LENGTH } from '../core/schemaSafety';
import {
  ariaState,
  FieldShell,
  inputStyle,
  toDisplayText,
  useFieldAccessibility,
} from './FieldShell';
import type { WidgetProps } from './types';

/** Keyboard and text settings for each kind of text box. */
const VARIANTS = {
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
    // `password` is Android-only in React Native 0.88; `current-password` works on both.
    autoComplete: 'current-password',
    textContentType: 'password',
  },
  textarea: { multiline: true, numberOfLines: 4, textAlignVertical: 'top' },
  date: { placeholder: 'YYYY-MM-DD', autoCorrect: false, autoCapitalize: 'none' },
  time: { placeholder: 'HH:MM:SSZ', autoCorrect: false, autoCapitalize: 'none' },
} satisfies Record<string, TextInputProps>;

export type TextVariant = keyof typeof VARIANTS;

/**
 * The kind of text box for a widget name. A plain `text` box for a `date` or `time` field (the
 * user prefers typed dates, or the uiSchema asks for text) keeps the date or time hint.
 */
export function textVariant(widget: string, format?: string): TextVariant | undefined {
  if (Object.prototype.hasOwnProperty.call(VARIANTS, widget)) return widget as TextVariant;
  if (widget === 'text' && (format === 'date' || format === 'time')) return format;
  return undefined;
}

/** A one-line text box. Also the box behind the date and time widgets' typed mode. */
export function TextWidget(props: WidgetProps) {
  return <TextBox {...props} variant={textVariant(props.widget, props.field.format)} />;
}

/**
 * A text box. An empty box gives `undefined`, so `required` applies. The email box drops
 * spaces at either end, such as the one Android keyboards add after a suggestion.
 */
export function TextBox(props: WidgetProps & { variant: TextVariant | undefined }) {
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
    theme,
    inputRef,
  } = props;
  const a11y = useFieldAccessibility({ required, description, help, error });
  const variant: TextInputProps = props.variant ? VARIANTS[props.variant] : {};
  const newPassword =
    props.variant === 'password' && props.field.ui['ui:autocomplete'] === 'new-password';
  const inactive = disabled || readonly;
  const text = toDisplayText(value);
  const maxLength = typeof schema.maxLength === 'number' ? schema.maxLength : MAX_TEXT_LENGTH;
  const style = inputStyle(theme, Boolean(error), inactive);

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
        {...variant}
        {...(newPassword ? { autoComplete: 'new-password', textContentType: 'newPassword' } : {})}
        ref={inputRef}
        testID={`${name}-input`}
        value={text}
        onChangeText={(next) => {
          const text = props.variant === 'email' ? next.trim() : next;
          onChange(text === '' ? undefined : text);
        }}
        onBlur={onBlur}
        placeholder={placeholder ?? variant.placeholder}
        placeholderTextColor={theme.colors.mutedText}
        editable={!inactive}
        autoFocus={autofocus}
        maxLength={maxLength}
        accessibilityLabel={label}
        {...a11y.control}
        {...ariaState({ disabled: inactive })}
        aria-invalid={Boolean(error)}
        aria-required={required}
        style={variant.multiline ? [style, { minHeight: 96 }] : style}
      />
    </FieldShell>
  );
}
