import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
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
  type TextInstance,
  type ViewInstance,
} from 'react-native';
import { useWatch, type UseFormReturn } from 'react-hook-form';
import { formatAnswer } from '../core/answers';
import { isPlainObject } from '../core/utils';
import { progressLabel, type StepOrientation } from '../core/layout';
import type { MappedErrors } from '../core/types';
import type { Theme } from '../theme/theme';
import { FieldController } from './FieldController';
import { StepPager } from './StepPager';
import type { SchemaField } from './useSchemaForm';
import { ariaState } from '../widgets/FieldShell';

export interface StepFormHandle {
  /** After a failed submit: go to the first field with an error. */
  showErrors: (errors: MappedErrors) => void;
}

export interface StepFormProps {
  fields: SchemaField[];
  form: UseFormReturn;
  theme: Theme;
  orientation: StepOrientation;
  disabled: boolean;
  submitLabel: string;
  hideSubmit: boolean;
  onSubmit: () => void;
  /** Errors that belong to no field, shown on the summary page. */
  formErrors: ReactNode;
}

const KEYS: Record<StepOrientation, { next: string[]; back: string[] }> = {
  vertical: { next: ['ArrowDown', 'PageDown'], back: ['ArrowUp', 'PageUp'] },
  horizontal: { next: ['ArrowRight'], back: ['ArrowLeft'] },
};

/**
 * One field at a time, then a summary with Submit. Moving on validates the field and stays
 * put while it is not valid; going back is always allowed. Swipes, Next / Back buttons and
 * (on web) arrow keys all move the same way. Each step change moves focus to the new step and
 * is announced to screen readers.
 */
export const StepForm = forwardRef<StepFormHandle, StepFormProps>(function StepForm(props, ref) {
  const { fields, form, theme, orientation, disabled, submitLabel, hideSubmit, onSubmit } = props;
  const [index, setIndex] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  const headingRef = useRef<TextInstance>(null);
  const firstAnswerRef = useRef<ViewInstance>(null);
  const moved = useRef(false);
  // An error to read out with the next step, after a blocked submit moved there.
  const pendingError = useRef<string | undefined>(undefined);
  const summaryIndex = fields.length;
  const onSummary = index >= summaryIndex;
  const field = fields[index];

  const announce = useCallback((text: string) => {
    if (Platform.OS === 'web') {
      // React Native Web's announceForAccessibility does nothing; a live region does.
      setAnnouncement(text);
    } else {
      AccessibilityInfo.announceForAccessibility(text);
    }
  }, []);

  const goTo = useCallback(
    (next: number) => {
      moved.current = true;
      setIndex(Math.max(0, Math.min(next, summaryIndex)));
    },
    [summaryIndex],
  );

  const canGoNext = useCallback(async (): Promise<boolean> => {
    if (!field) return false;
    if (disabled) return true;
    const valid = await form.trigger(field.name);
    if (!valid) {
      const message = form.getFieldState(field.name).error?.message;
      announce(`${field.label}: ${message ?? 'not valid'}`);
      form.setFocus(field.name);
    }
    return valid;
  }, [field, disabled, form, announce]);

  const goNext = useCallback(async (): Promise<boolean> => {
    if (!(await canGoNext())) return false;
    goTo(index + 1);
    return true;
  }, [canGoNext, goTo, index]);

  const goBack = useCallback((): boolean => {
    if (index === 0) return false;
    goTo(index - 1);
    return true;
  }, [goTo, index]);

  useImperativeHandle(
    ref,
    () => ({
      showErrors: (errors) => {
        const first = fields.findIndex((f) => errors.fields[f.name] !== undefined);
        const target = fields[first];
        if (!target) {
          // Only errors that belong to no field: they show on the summary.
          const message = errors.form[0]?.message;
          if (message) announce(message);
          return;
        }
        const message = errors.fields[target.name]?.message;
        if (first === index) {
          announce(`${progressLabel(index, summaryIndex)}: ${target.label}. ${message ?? ''}`);
          return;
        }
        // Read out with the step's name once the step has moved.
        pendingError.current = message;
        goTo(first);
      },
    }),
    [fields, goTo, announce, index, summaryIndex],
  );

  // After a move (not on first render): announce the step and move focus to it.
  const announcedIndex = useRef(index);
  useEffect(() => {
    if (!moved.current || announcedIndex.current === index) return;
    announcedIndex.current = index;
    const current = fields[index];
    const error = pendingError.current;
    pendingError.current = undefined;
    announce(
      current
        ? `${progressLabel(index, summaryIndex)}: ${current.label}${error ? `. ${error}` : ''}`
        : 'Review your answers',
    );
    if (Platform.OS === 'web') {
      if (current) form.setFocus(current.name);
      else firstAnswerRef.current?.focus();
    } else if (headingRef.current) {
      AccessibilityInfo.sendAccessibilityEvent(headingRef.current, 'focus');
    }
  }, [index, fields, summaryIndex, form, announce]);

  const onKeyDown = (event: {
    key: string;
    target?: { tagName?: string; isContentEditable?: boolean } | null;
    preventDefault?: () => void;
  }) => {
    const tag = event.target?.tagName;
    if (
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      event.target?.isContentEditable
    )
      return;
    const keys = KEYS[orientation];
    if (keys.next.includes(event.key)) {
      event.preventDefault?.();
      void goNext();
    } else if (keys.back.includes(event.key)) {
      event.preventDefault?.();
      goBack();
    }
  };

  const groups = field?.groups.join(' › ');
  const page = field ? (
    <View testID={`step-${field.name}`}>
      {groups ? (
        <Text
          style={{
            color: theme.colors.mutedText,
            fontSize: theme.fontSize.help,
            marginBottom: theme.spacing.sm,
          }}
        >
          {groups}
        </Text>
      ) : null}
      <FieldController field={field} control={form.control} theme={theme} disabled={disabled} />
    </View>
  ) : (
    <Summary
      fields={fields}
      form={form}
      theme={theme}
      firstRef={firstAnswerRef}
      onEdit={goTo}
      formErrors={props.formErrors}
    />
  );

  const percent = (Math.min(index + 1, summaryIndex) / Math.max(summaryIndex, 1)) * 100;

  return (
    <View
      testID="steps"
      style={styles.steps}
      // React Native Web passes key events through; React Native has no keyboard on these.
      {...({ onKeyDown } as object)}
    >
      <View style={{ marginBottom: theme.spacing.md }}>
        <Text
          ref={headingRef}
          testID="steps-progress"
          accessibilityRole="header"
          style={{ color: theme.colors.mutedText, fontSize: theme.fontSize.help }}
        >
          {onSummary ? 'Review' : progressLabel(index, summaryIndex)}
        </Text>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.track,
            { backgroundColor: theme.colors.disabled, marginTop: theme.spacing.xs },
          ]}
        >
          <View
            testID="steps-bar"
            style={[styles.bar, { width: `${percent}%`, backgroundColor: theme.colors.primary }]}
          />
        </View>
      </View>
      <StepPager
        index={index}
        orientation={orientation}
        canGoBack={index > 0}
        canGoNext={!onSummary}
        onNext={goNext}
        onBack={goBack}
      >
        {page}
      </StepPager>
      <View style={[styles.nav, { marginTop: theme.spacing.md }]}>
        <NavButton
          testID="steps-back"
          label="Back"
          disabled={index === 0}
          primary={false}
          theme={theme}
          onPress={goBack}
        />
        {onSummary ? (
          hideSubmit ? null : (
            <NavButton
              testID="submit"
              label={submitLabel}
              disabled={disabled}
              primary
              theme={theme}
              onPress={onSubmit}
            />
          )
        ) : (
          <NavButton
            testID="steps-next"
            label={index === summaryIndex - 1 ? 'Review' : 'Next'}
            disabled={false}
            primary
            theme={theme}
            onPress={() => {
              void goNext();
            }}
          />
        )}
      </View>
      {Platform.OS === 'web' ? (
        <Text testID="steps-announcement" aria-live="polite" style={styles.visuallyHidden}>
          {announcement}
        </Text>
      ) : null}
    </View>
  );
});

function Summary(props: {
  fields: SchemaField[];
  form: UseFormReturn;
  theme: Theme;
  firstRef: React.RefObject<ViewInstance | null>;
  onEdit: (index: number) => void;
  formErrors: ReactNode;
}) {
  const { fields, form, theme, firstRef, onEdit, formErrors } = props;
  // Watching keeps the answers current when a value changes.
  const values = useWatch({ control: form.control }) as Record<string, unknown>;
  return (
    <View testID="steps-summary">
      <Text
        accessibilityRole="header"
        style={{
          color: theme.colors.text,
          fontSize: theme.fontSize.label + 2,
          fontWeight: '700',
          marginBottom: theme.spacing.md,
        }}
      >
        Review your answers
      </Text>
      {fields.map((f, i) => {
        const answer = formatAnswer(f, valueAt(values, f.path), f.widget);
        return (
          <Pressable
            key={f.name}
            ref={i === 0 ? firstRef : undefined}
            testID={`summary-${f.name}`}
            accessibilityRole="button"
            accessibilityHint="Edit this answer"
            onPress={() => {
              onEdit(i);
            }}
            style={[
              styles.answer,
              { borderColor: theme.colors.disabled, paddingVertical: theme.spacing.sm },
            ]}
          >
            <Text style={{ color: theme.colors.mutedText, fontSize: theme.fontSize.help }}>
              {f.label}
            </Text>
            <Text style={{ color: theme.colors.text, fontSize: theme.fontSize.input }}>
              {answer}
            </Text>
          </Pressable>
        );
      })}
      <View style={{ marginTop: theme.spacing.md }}>{formErrors}</View>
    </View>
  );
}

function valueAt(values: Record<string, unknown>, path: readonly string[]): unknown {
  return path.reduce<unknown>((node, key) => (isPlainObject(node) ? node[key] : undefined), values);
}

function NavButton(props: {
  testID: string;
  label: string;
  disabled: boolean;
  primary: boolean;
  theme: Theme;
  onPress: () => void;
}) {
  const { testID, label, disabled, primary, theme, onPress } = props;
  const background = primary
    ? disabled
      ? theme.colors.disabled
      : theme.colors.primary
    : 'transparent';
  const color = primary
    ? disabled
      ? theme.colors.mutedText
      : theme.colors.onPrimary
    : disabled
      ? theme.colors.mutedText
      : theme.colors.primary;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      {...ariaState({ disabled })}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.navButton,
        {
          backgroundColor: background,
          borderRadius: theme.radius,
          borderColor: primary ? background : theme.colors.border,
          paddingHorizontal: theme.spacing.lg,
        },
      ]}
    >
      <Text style={{ color, fontSize: theme.fontSize.button, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  steps: { flex: 1, minHeight: 320 },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  bar: { height: 4 },
  nav: { flexDirection: 'row', justifyContent: 'space-between' },
  navButton: {
    minHeight: 48,
    minWidth: 96,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  answer: { borderBottomWidth: 1 },
  visuallyHidden: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 },
});
