import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useColorScheme,
  type HostInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useFormState, type Control } from 'react-hook-form';
import { firstFieldWithError, submitAnnouncement } from '../core/announce';
import { resolveLayout, stepOrientation, type FormLayout } from '../core/layout';
import type { MappedErrors } from '../core/types';
import { resolveTheme, type ColorScheme, type Theme, type ThemeProp } from '../theme/theme';
import { FieldController } from './FieldController';
import { cleanValues } from './resolver';
import { StepForm, type StepFormHandle } from './StepForm';
import { useSchemaForm, type UseSchemaFormOptions } from './useSchemaForm';
import { ariaState } from '../widgets/FieldShell';

export interface SchemaFormRef {
  /** Validates and, when valid, calls onSubmit. */
  submit: () => Promise<void>;
  /** Back to the initial values, or to the given values. */
  reset: (values?: Record<string, unknown>) => void;
  /** Current values without `undefined`. */
  getValues: () => Record<string, unknown>;
}

export interface SchemaFormProps extends UseSchemaFormOptions {
  /**
   * Colours, spacing, font sizes and radius. Applies in both light and dark mode; `light` and
   * `dark` add overrides for one mode only.
   */
  theme?: ThemeProp;
  /** Forces light or dark mode. By default the form follows the device setting. */
  colorScheme?: ColorScheme;
  /**
   * Forces a layout: the whole form (`full`), or one field at a time swiping top to bottom
   * (`steps-vertical`) or right to left (`steps-horizontal`). Without it the user's
   * `preferences.layout` applies, then `full`. Step layouts fill their parent, so give the
   * form a parent with a height (for example `flex: 1`), not a ScrollView.
   */
  layout?: FormLayout;
  /** Label of the built-in submit button. Defaults to "Submit". */
  submitLabel?: string;
  /** Hide the built-in button; submit with the ref instead. */
  hideSubmit?: boolean;
  /** Disables every field and the submit button. */
  disabled?: boolean;
  /** Called only with valid data. */
  onSubmit: (data: Record<string, unknown>) => unknown;
  /** Called when values or errors change. */
  onChange?: (data: Record<string, unknown>, errors: MappedErrors) => void;
  /** Called when submit is blocked by errors. */
  onError?: (errors: MappedErrors) => void;
  style?: StyleProp<ViewStyle>;
}

/** A complete, validated form from a JSON Schema. */
export const SchemaForm = forwardRef<SchemaFormRef, SchemaFormProps>(
  function SchemaForm(props, ref) {
    const {
      theme: themeProp,
      colorScheme,
      layout: layoutProp,
      submitLabel = 'Submit',
      hideSubmit = false,
      disabled = false,
      onSubmit,
      onChange,
      onError,
      style,
      ...options
    } = props;
    const systemScheme = useColorScheme();
    const scheme = colorScheme ?? systemScheme;
    const largeText = options.preferences?.largeText === true;
    const theme = useMemo(
      () => resolveTheme(themeProp, { colorScheme: scheme, largeText }),
      [themeProp, scheme, largeText],
    );
    const schemaForm = useSchemaForm(options);
    const { form, fields, submit, reset, getValues, toErrors } = schemaForm;

    const orientation = stepOrientation(resolveLayout(layoutProp, options.preferences?.layout));
    const steps = useRef<StepFormHandle>(null);
    const handlers = useRef({ onSubmit, onChange, onError });
    // Each field's control, so a blocked submit can move screen-reader focus to the first error.
    const elements = useRef(new Map<string, unknown>());
    const registerElement = useCallback((name: string, element: unknown) => {
      if (element) elements.current.set(name, element);
      else elements.current.delete(name);
    }, []);
    // In the browser, announcements go through this live region (see FormAnnouncement).
    const [announcement, setAnnouncement] = useState('');
    const fieldsRef = useRef(fields);
    fieldsRef.current = fields;
    handlers.current = { onSubmit, onChange, onError };

    const announceBlockedSubmit = (errors: MappedErrors) => {
      const text = submitAnnouncement(errors, fieldsRef.current);
      if (!text) return;
      if (Platform.OS === 'web') {
        // React Hook Form has moved keyboard focus to the first field with an error. A live
        // region announces only changes, so the same message twice gets a trailing space.
        setAnnouncement((before) => (before === text ? `${text} ` : text));
        return;
      }
      AccessibilityInfo.announceForAccessibility(text);
      const first = firstFieldWithError(errors, fieldsRef.current);
      const element = first ? elements.current.get(first.name) : undefined;
      if (element) {
        // Refs given to widgets' inputRef are React Native host instances.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-class-instance-assignment
        AccessibilityInfo.sendAccessibilityEvent(element as HostInstance, 'focus');
      }
    };

    const runSubmit = useMemo(
      () => () =>
        submit(
          (data) => handlers.current.onSubmit(data),
          (errors) => {
            if (steps.current) {
              // The step layout goes to the field and reads out its error itself.
              steps.current.showErrors(errors);
            } else {
              announceBlockedSubmit(errors);
            }
            handlers.current.onError?.(errors);
          },
        ),
      [submit],
    );

    useImperativeHandle(ref, () => ({ submit: runSubmit, reset, getValues }), [
      runSubmit,
      reset,
      getValues,
    ]);

    useEffect(
      () =>
        form.subscribe({
          formState: { values: true, errors: true },
          callback: (state) => {
            handlers.current.onChange?.(cleanValues(state.values), toErrors(state.errors ?? {}));
          },
        }),
      [form, toErrors],
    );

    const formErrors = <FormErrors control={form.control} theme={theme} toErrors={toErrors} />;
    if (orientation) {
      return (
        <View style={[styles.fill, { backgroundColor: theme.colors.background }, style]}>
          <StepForm
            ref={steps}
            fields={fields}
            form={form}
            theme={theme}
            orientation={orientation}
            disabled={disabled}
            submitLabel={submitLabel}
            hideSubmit={hideSubmit}
            formErrors={formErrors}
            onSubmit={() => {
              void runSubmit();
            }}
          />
        </View>
      );
    }

    let lastGroups = '';
    const rendered: ReactNode[] = [];
    for (const field of fields) {
      const groups = field.groups.join(' › ');
      if (groups !== lastGroups && groups !== '') {
        rendered.push(
          <Text
            key={`group-${field.name}`}
            accessibilityRole="header"
            style={{
              color: theme.colors.text,
              fontSize: theme.fontSize.label + 2,
              fontWeight: '700',
              marginBottom: theme.spacing.md,
            }}
          >
            {groups}
          </Text>,
        );
      }
      lastGroups = groups;
      rendered.push(
        <FieldController
          key={field.name}
          field={field}
          control={form.control}
          theme={theme}
          disabled={disabled}
          registerElement={registerElement}
        />,
      );
    }

    return (
      <View style={[{ backgroundColor: theme.colors.background }, style]}>
        {rendered}
        {formErrors}
        <FormAnnouncement text={announcement} />
        {hideSubmit ? null : (
          <SubmitButton
            label={submitLabel}
            disabled={disabled}
            theme={theme}
            control={form.control}
            onPress={() => {
              void runSubmit();
            }}
          />
        )}
      </View>
    );
  },
);

/** A visually hidden live region: how the browser hears a blocked submit. */
function FormAnnouncement({ text }: { text: string }) {
  if (Platform.OS !== 'web') return null;
  return (
    <Text testID="form-announcement" aria-live="polite" style={styles.visuallyHidden}>
      {text}
    </Text>
  );
}

function FormErrors({
  control,
  theme,
  toErrors,
}: {
  control: Control;
  theme: Theme;
  toErrors: (errors: Parameters<ReturnType<typeof useSchemaForm>['toErrors']>[0]) => MappedErrors;
}) {
  const { errors } = useFormState({ control });
  const formErrors = toErrors(errors).form;
  if (formErrors.length === 0) return null;
  return (
    <View testID="form-errors" accessibilityRole="alert" style={{ marginBottom: theme.spacing.md }}>
      {formErrors.map((error, index) => (
        <Text
          key={index}
          accessibilityLiveRegion="polite"
          style={{ color: theme.colors.error, fontSize: theme.fontSize.error }}
        >
          {error.message}
        </Text>
      ))}
    </View>
  );
}

function SubmitButton({
  label,
  disabled,
  theme,
  control,
  onPress,
}: {
  label: string;
  disabled: boolean;
  theme: Theme;
  control: Control;
  onPress: () => void;
}) {
  const { isSubmitting } = useFormState({ control });
  const inactive = disabled || isSubmitting;
  return (
    <Pressable
      testID="submit"
      accessibilityRole="button"
      accessibilityLabel={label}
      {...ariaState({ disabled: inactive, busy: isSubmitting })}
      disabled={inactive}
      onPress={onPress}
      style={[
        styles.submit,
        {
          backgroundColor: inactive ? theme.colors.disabled : theme.colors.primary,
          borderRadius: theme.radius,
          paddingVertical: theme.spacing.md,
          paddingHorizontal: theme.spacing.lg,
        },
      ]}
    >
      <Text
        style={{
          color: inactive ? theme.colors.mutedText : theme.colors.onPrimary,
          fontSize: theme.fontSize.button,
          fontWeight: '600',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  visuallyHidden: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 },
  fill: { flex: 1 },
  submit: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});

export { FieldController };
