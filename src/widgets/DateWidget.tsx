import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  type CalendarDate,
  type DateBounds,
  addMonths,
  compareDates,
  dateBounds,
  daysInMonth,
  formatDate,
  inBounds,
  monthGrid,
  monthName,
  parseDate,
  shortDate,
  spokenDate,
  today,
} from '../core/dates';
import type { Theme } from '../theme/theme';
import { ariaState, FieldShell, inputStyle, useFieldAccessibility } from './FieldShell';
import type { WidgetProps } from './types';
import { ChoicePressable } from './ChoicePressable';

/** Years shown at a time when choosing a year. */
const YEARS_PER_PAGE = 12;
const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/**
 * A button that opens a calendar, in plain React Native (React Native has no date picker of
 * its own). Gives `YYYY-MM-DD`, as JSON Schema `format: date` expects. Days outside
 * `formatMinimum` / `formatMaximum` (and the exclusive forms) cannot be chosen. Tapping the
 * month title switches to choosing a year, so a birthday is a few taps away.
 */
export function DateWidget(props: WidgetProps) {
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
    placeholder,
    help,
    description,
    theme,
    inputRef,
  } = props;
  const a11y = useFieldAccessibility({ required, description, help, error });
  const [open, setOpen] = useState(false);
  const inactive = disabled || readonly;
  const selected = parseDate(value);
  const bounds = dateBounds(schema);
  // A prefilled value that is not a real date is shown as it is, next to its error.
  const raw = typeof value === 'string' && value !== '' ? value : undefined;
  const shown = selected ? shortDate(selected) : (raw ?? placeholder ?? 'Select a date');

  const close = () => {
    setOpen(false);
    onBlur();
  };
  const choose = (next: CalendarDate | undefined) => {
    onChange(next ? formatDate(next) : undefined);
    close();
  };
  const now = today();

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
            color: selected || raw ? theme.colors.text : theme.colors.mutedText,
          }}
        >
          {shown}
        </Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <View style={styles.overlay}>
          <Pressable
            testID={`${name}-backdrop`}
            accessibilityLabel="Close"
            accessibilityRole="button"
            style={StyleSheet.absoluteFill}
            onPress={close}
          />
          <View
            testID={`${name}-calendar`}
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
            <Calendar
              name={name}
              label={label}
              selected={selected}
              initial={selected ?? clampToBounds(now, bounds)}
              today={now}
              bounds={bounds}
              theme={theme}
              onChoose={choose}
            />
            <View style={[styles.row, styles.footer, { marginTop: theme.spacing.sm }]}>
              {inBounds(now, bounds) ? (
                <TextButton
                  testID={`${name}-today`}
                  label="Today"
                  accessibilityLabel={`Today, ${spokenDate(now)}`}
                  theme={theme}
                  onPress={() => {
                    choose(now);
                  }}
                />
              ) : null}
              {!required && (selected || raw) ? (
                <TextButton
                  testID={`${name}-clear`}
                  label="Clear"
                  accessibilityLabel={`Clear ${label}`}
                  theme={theme}
                  onPress={() => {
                    choose(undefined);
                  }}
                />
              ) : null}
            </View>
          </View>
        </View>
      </Modal>
    </FieldShell>
  );
}

interface CalendarProps {
  name: string;
  label: string;
  selected: CalendarDate | undefined;
  initial: CalendarDate;
  today: CalendarDate;
  bounds: DateBounds;
  theme: Theme;
  onChoose: (date: CalendarDate) => void;
}

/** A month of days, or a page of years to jump to. */
function Calendar({
  name,
  label,
  selected,
  initial,
  today: now,
  bounds,
  theme,
  onChoose,
}: CalendarProps) {
  const [month, setMonth] = useState({ year: initial.year, month: initial.month });
  const [yearPage, setYearPage] = useState<number | null>(null);
  const titleStyle = {
    color: theme.colors.text,
    fontSize: theme.fontSize.label,
    fontWeight: '600' as const,
  };

  if (yearPage !== null) {
    const years = Array.from({ length: YEARS_PER_PAGE }, (_, i) => yearPage + i);
    const yearAllowed = (year: number) =>
      !(bounds.min && year < bounds.min.year) && !(bounds.max && year > bounds.max.year);
    return (
      <View testID={`${name}-years`}>
        <View style={styles.row}>
          <NavButton
            testID={`${name}-previous`}
            label="Earlier years"
            symbol="‹"
            disabled={!yearAllowed(yearPage - 1)}
            theme={theme}
            onPress={() => {
              setYearPage(yearPage - YEARS_PER_PAGE);
            }}
          />
          <Text accessibilityRole="header" style={[titleStyle, styles.title]}>
            {`Choose a year: ${years[0]}–${years.at(-1)}`}
          </Text>
          <NavButton
            testID={`${name}-next`}
            label="Later years"
            symbol="›"
            disabled={!yearAllowed(yearPage + YEARS_PER_PAGE)}
            theme={theme}
            onPress={() => {
              setYearPage(yearPage + YEARS_PER_PAGE);
            }}
          />
        </View>
        <View accessibilityRole="radiogroup" accessibilityLabel="Year" style={styles.yearGrid}>
          {years.map((year) => {
            const current = year === month.year;
            const allowed = yearAllowed(year);
            return (
              <ChoicePressable
                key={year}
                testID={`${name}-year-${year}`}
                accessibilityRole="radio"
                accessibilityLabel={String(year)}
                {...ariaState({ checked: current, disabled: !allowed })}
                disabled={!allowed}
                onPress={() => {
                  setMonth({ year, month: month.month });
                  setYearPage(null);
                }}
                style={[
                  styles.year,
                  {
                    borderRadius: theme.radius,
                    backgroundColor: current ? theme.colors.primary : 'transparent',
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: theme.fontSize.input,
                    color: current
                      ? theme.colors.onPrimary
                      : allowed
                        ? theme.colors.text
                        : theme.colors.mutedText,
                  }}
                >
                  {year}
                </Text>
              </ChoicePressable>
            );
          })}
        </View>
      </View>
    );
  }

  const previous = addMonths(month, -1);
  const next = addMonths(month, 1);
  const previousAllowed =
    !bounds.min ||
    compareDates({ ...previous, day: daysInMonth(previous.year, previous.month) }, bounds.min) >= 0;
  const nextAllowed = !bounds.max || compareDates({ ...next, day: 1 }, bounds.max) <= 0;
  const title = `${monthName(month.month)} ${month.year}`;

  return (
    <View testID={`${name}-days`}>
      <View style={styles.row}>
        <NavButton
          testID={`${name}-previous`}
          label="Previous month"
          symbol="‹"
          disabled={!previousAllowed}
          theme={theme}
          onPress={() => {
            setMonth(previous);
          }}
        />
        <Pressable
          testID={`${name}-title`}
          accessibilityRole="button"
          accessibilityLabel={`${title}. Choose a year for ${label}`}
          onPress={() => {
            setYearPage(month.year - (month.year % YEARS_PER_PAGE));
          }}
          style={[styles.title, styles.cell]}
        >
          <Text style={titleStyle}>{title} ▾</Text>
        </Pressable>
        <NavButton
          testID={`${name}-next`}
          label="Next month"
          symbol="›"
          disabled={!nextAllowed}
          theme={theme}
          onPress={() => {
            setMonth(next);
          }}
        />
      </View>
      <View
        style={styles.row}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {WEEKDAY_LETTERS.map((letter, i) => (
          <Text
            key={i}
            style={[
              styles.weekday,
              { color: theme.colors.mutedText, fontSize: theme.fontSize.help },
            ]}
          >
            {letter}
          </Text>
        ))}
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={title}>
        {monthGrid(month.year, month.month).map((week, w) => (
          <View key={w} style={styles.row}>
            {week.map((day, i) => {
              if (day === null) return <View key={i} style={styles.cell} />;
              const date = { ...month, day };
              const isSelected = selected !== undefined && compareDates(date, selected) === 0;
              const isToday = compareDates(date, now) === 0;
              const allowed = inBounds(date, bounds);
              return (
                <ChoicePressable
                  key={i}
                  testID={`${name}-day-${day}`}
                  accessibilityRole="radio"
                  accessibilityLabel={`${spokenDate(date)}${isToday ? ', today' : ''}`}
                  {...ariaState({ checked: isSelected, disabled: !allowed })}
                  disabled={!allowed}
                  onPress={() => {
                    onChoose(date);
                  }}
                  style={[
                    styles.cell,
                    {
                      borderRadius: theme.radius,
                      backgroundColor: isSelected ? theme.colors.primary : 'transparent',
                      borderWidth: isToday && !isSelected ? 1 : 0,
                      borderColor: theme.colors.primary,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: theme.fontSize.input,
                      color: isSelected
                        ? theme.colors.onPrimary
                        : allowed
                          ? theme.colors.text
                          : theme.colors.mutedText,
                      textDecorationLine: allowed ? 'none' : 'line-through',
                    }}
                  >
                    {day}
                  </Text>
                </ChoicePressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

function NavButton(props: {
  testID: string;
  label: string;
  symbol: string;
  disabled: boolean;
  theme: Theme;
  onPress: () => void;
}) {
  const { testID, label, symbol, disabled, theme, onPress } = props;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      {...ariaState({ disabled })}
      disabled={disabled}
      onPress={onPress}
      style={styles.cell}
    >
      <Text
        style={{
          fontSize: theme.fontSize.input * 1.5,
          color: disabled ? theme.colors.disabled : theme.colors.primary,
        }}
      >
        {symbol}
      </Text>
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

/** Today, or the nearest allowed date, so the calendar opens somewhere choosable. */
function clampToBounds(date: CalendarDate, { min, max }: DateBounds): CalendarDate {
  if (min && compareDates(date, min) < 0) return min;
  if (max && compareDates(date, max) > 0) return max;
  return date;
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
  title: { flex: 1, textAlign: 'center' },
  cell: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  weekday: { flex: 1, textAlign: 'center', paddingVertical: 4 },
  yearGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  year: { width: '25%', minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
