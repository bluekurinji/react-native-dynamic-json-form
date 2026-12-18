import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  type TimeOfDay,
  addMinutes,
  currentTime,
  deviceOffset,
  formatTime,
  parseTime,
  shortTime,
} from '../core/times';
import type { Theme } from '../theme/theme';
import { ariaState, FieldShell, inputStyle, useFieldAccessibility } from './FieldShell';
import type { WidgetProps } from './types';
import { ChoicePressable } from './ChoicePressable';

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);

/**
 * A button that opens an hour grid and a minute grid (5-minute steps, plus a minute either
 * way), in plain React Native. Gives `HH:MM:SS` with an offset, as JSON Schema `format: time`
 * requires: a value's own offset is kept, and a new time gets the device's current offset.
 */
export function TimeWidget(props: WidgetProps) {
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
    theme,
    inputRef,
  } = props;
  const a11y = useFieldAccessibility({ required, description, help, error });
  const [draft, setDraft] = useState<TimeOfDay | null>(null);
  const inactive = disabled || readonly;
  const selected = parseTime(value);
  const local = deviceOffset();
  const raw = typeof value === 'string' && value !== '' ? value : undefined;
  const shown = selected ? shortTime(selected, local) : (raw ?? placeholder ?? 'Select a time');

  const close = () => {
    setDraft(null);
    onBlur();
  };
  const commit = (next: TimeOfDay | undefined) => {
    onChange(next ? formatTime(next) : undefined);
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
        {...ariaState({ disabled: inactive, expanded: draft !== null })}
        disabled={inactive}
        onPress={() => {
          setDraft(selected ?? currentTime());
        }}
        style={[inputStyle(theme, Boolean(error), inactive), styles.button]}
      >
        <Text
          style={{
            flex: 1,
            fontSize: theme.fontSize.input,
            color: selected || raw ? theme.colors.text : theme.colors.mutedText,
          }}
        >
          {shown}
        </Text>
      </Pressable>
      <Modal visible={draft !== null} transparent animationType="fade" onRequestClose={close}>
        <View style={styles.overlay}>
          <Pressable
            testID={`${name}-backdrop`}
            accessibilityLabel="Close"
            accessibilityRole="button"
            style={StyleSheet.absoluteFill}
            onPress={close}
          />
          {draft ? (
            <View
              testID={`${name}-picker`}
              accessibilityViewIsModal
              style={[
                styles.sheet,
                {
                  backgroundColor: theme.colors.background,
                  borderRadius: theme.radius,
                  padding: theme.spacing.md,
                },
              ]}
            >
              <View style={styles.row}>
                <Step
                  testID={`${name}-earlier`}
                  label="−1 minute"
                  symbol="−1"
                  theme={theme}
                  onPress={() => {
                    setDraft(addMinutes(draft, -1));
                  }}
                />
                <Text
                  testID={`${name}-draft`}
                  accessibilityRole="header"
                  accessibilityLiveRegion="polite"
                  style={[
                    styles.draft,
                    { color: theme.colors.text, fontSize: theme.fontSize.input * 2 },
                  ]}
                >
                  {shortTime(draft, local)}
                </Text>
                <Step
                  testID={`${name}-later`}
                  label="+1 minute"
                  symbol="+1"
                  theme={theme}
                  onPress={() => {
                    setDraft(addMinutes(draft, 1));
                  }}
                />
              </View>
              <Grid
                name={`${name}-hour`}
                title="Hour"
                values={HOURS}
                columns={6}
                current={draft.hour}
                theme={theme}
                onChoose={(hour) => {
                  setDraft({ ...draft, hour });
                }}
              />
              <Grid
                name={`${name}-minute`}
                title="Minute"
                values={MINUTES}
                columns={6}
                current={draft.minute}
                theme={theme}
                onChoose={(minute) => {
                  setDraft({ ...draft, minute });
                }}
              />
              <View style={[styles.row, styles.footer, { marginTop: theme.spacing.sm }]}>
                {!required && (selected || raw) ? (
                  <TextButton
                    testID={`${name}-clear`}
                    label="Clear"
                    accessibilityLabel={`Clear ${label}`}
                    theme={theme}
                    onPress={() => {
                      commit(undefined);
                    }}
                  />
                ) : null}
                <TextButton
                  testID={`${name}-done`}
                  label="Done"
                  accessibilityLabel={`Done: set ${label} to ${shortTime(draft, local)}`}
                  theme={theme}
                  onPress={() => {
                    commit({ ...draft, second: 0 });
                  }}
                />
              </View>
            </View>
          ) : null}
        </View>
      </Modal>
    </FieldShell>
  );
}

function Grid(props: {
  name: string;
  title: string;
  values: number[];
  columns: number;
  current: number;
  theme: Theme;
  onChoose: (value: number) => void;
}) {
  const { name, title, values, columns, current, theme, onChoose } = props;
  return (
    <View style={{ marginTop: theme.spacing.sm }}>
      <Text
        accessibilityRole="header"
        style={{ color: theme.colors.mutedText, fontSize: theme.fontSize.help }}
      >
        {title}
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={title} style={styles.grid}>
        {values.map((v) => {
          const isCurrent = v === current;
          const text = String(v).padStart(2, '0');
          return (
            <ChoicePressable
              key={v}
              testID={`${name}-${v}`}
              accessibilityRole="radio"
              accessibilityLabel={`${title} ${text}`}
              {...ariaState({ checked: isCurrent })}
              onPress={() => {
                onChoose(v);
              }}
              style={[
                styles.cell,
                {
                  width: `${100 / columns}%`,
                  borderRadius: theme.radius,
                  backgroundColor: isCurrent ? theme.colors.primary : 'transparent',
                },
              ]}
            >
              <Text
                style={{
                  fontSize: theme.fontSize.input,
                  color: isCurrent ? theme.colors.onPrimary : theme.colors.text,
                }}
              >
                {text}
              </Text>
            </ChoicePressable>
          );
        })}
      </View>
    </View>
  );
}

function Step(props: {
  testID: string;
  label: string;
  symbol: string;
  theme: Theme;
  onPress: () => void;
}) {
  const { testID, label, symbol, theme, onPress } = props;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.step, { borderRadius: theme.radius, borderColor: theme.colors.border }]}
    >
      <Text style={{ color: theme.colors.primary, fontSize: theme.fontSize.input }}>{symbol}</Text>
    </Pressable>
  );
}

function TextButton(props: {
  testID: string;
  label: string;
  accessibilityLabel: string;
  theme: Theme;
  onPress: () => void;
}) {
  const { testID, label, accessibilityLabel, theme, onPress } = props;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: theme.spacing.md }}
    >
      <Text style={{ color: theme.colors.primary, fontSize: theme.fontSize.input }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', alignItems: 'center' },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    padding: 16,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: { width: '100%', maxWidth: 420, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  footer: { justifyContent: 'flex-end' },
  draft: { flex: 1, textAlign: 'center', fontVariant: ['tabular-nums'] },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  step: {
    minHeight: 44,
    minWidth: 56,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
