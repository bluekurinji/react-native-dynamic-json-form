import { Controller, type Control } from 'react-hook-form';
import type { Theme } from '../theme/theme';
import type { SchemaField } from './useSchemaForm';

export interface FieldControllerProps {
  field: SchemaField;
  control: Control;
  theme: Theme;
  disabled: boolean;
}

/** One field: React Hook Form state wired to the chosen widget. */
export function FieldController({ field, control, theme, disabled }: FieldControllerProps) {
  const { Component } = field;
  return (
    <Controller
      name={field.name}
      control={control}
      render={({ field: input, fieldState }) => (
        <Component
          name={field.name}
          value={input.value as unknown}
          onChange={input.onChange}
          onBlur={input.onBlur}
          inputRef={input.ref}
          label={field.label}
          error={fieldState.error?.message}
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
      )}
    />
  );
}
