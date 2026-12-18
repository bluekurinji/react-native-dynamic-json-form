import { useCallback, useEffect, useRef } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { useController, type Control } from 'react-hook-form';
import type { Theme } from '../theme/theme';
import type { SchemaField } from './useSchemaForm';

export interface FieldControllerProps {
  field: SchemaField;
  control: Control;
  theme: Theme;
  disabled: boolean;
  /** Told the field's control element, so the form can move screen-reader focus to it. */
  registerElement?: (name: string, element: unknown) => void;
}

/** One field: React Hook Form state wired to the chosen widget. */
export function FieldController({
  field,
  control,
  theme,
  disabled,
  registerElement,
}: FieldControllerProps) {
  const { Component } = field;
  const {
    field: input,
    fieldState,
    formState: { submitCount },
  } = useController({ name: field.name, control });
  const error = fieldState.error?.message;

  // iOS ignores live regions, so VoiceOver would not hear a new error under the field it just
  // left. Say it, except on submit, where the form announces a summary instead.
  const previous = useRef({ error, submitCount });
  useEffect(() => {
    const before = previous.current;
    previous.current = { error, submitCount };
    if (Platform.OS !== 'ios' || !error || error === before.error) return;
    if (submitCount !== before.submitCount) return;
    AccessibilityInfo.announceForAccessibility(`${field.label}: ${error}`);
  }, [error, submitCount, field.label]);

  const { ref: hookRef } = input;
  const inputRef = useCallback(
    (element: unknown) => {
      hookRef(element);
      registerElement?.(field.name, element);
    },
    [hookRef, registerElement, field.name],
  );

  return (
    <Component
      name={field.name}
      value={input.value as unknown}
      onChange={input.onChange}
      onBlur={input.onBlur}
      inputRef={inputRef}
      label={field.label}
      error={error}
      schema={field.schema}
      uiSchema={field.ui}
      disabled={disabled || field.disabled}
      readonly={field.readonly}
      required={field.required}
      autofocus={field.autofocus}
      placeholder={field.placeholder}
      help={field.help}
      description={field.description}
      options={field.options}
      widget={field.widget}
      field={field}
      theme={theme}
    />
  );
}
