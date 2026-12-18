/**
 * Calendar dates as JSON Schema `format: date` strings (RFC 3339 full-date, `YYYY-MM-DD`).
 * Pure functions with no time zones: a date is a year, a month (1-12) and a day.
 */

export interface CalendarDate {
  year: number;
  /** 1 to 12. */
  month: number;
  day: number;
}

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** Sunday first, as `Date.getUTCDay()` counts. */
export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const FULL_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/** The date in a `YYYY-MM-DD` string, or undefined when it is not a real date. */
export function parseDate(value: unknown): CalendarDate | undefined {
  if (typeof value !== 'string') return undefined;
  const match = FULL_DATE.exec(value);
  if (!match) return undefined;
  const [year, month, day] = match.slice(1).map(Number) as [number, number, number];
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return undefined;
  return { year, month, day };
}

export function formatDate({ year, month, day }: CalendarDate): string {
  return `${String(year).padStart(4, '0')}-${pad(month)}-${pad(day)}`;
}

/** Negative when a is earlier, 0 when equal, positive when later. */
export function compareDates(a: CalendarDate, b: CalendarDate): number {
  return a.year - b.year || a.month - b.month || a.day - b.day;
}

/** The first of the month `count` months away (count may be negative). */
export function addMonths(date: Pick<CalendarDate, 'year' | 'month'>, count: number) {
  const index = date.year * 12 + (date.month - 1) + count;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** 0 for Sunday to 6 for Saturday. */
export function weekday(date: CalendarDate): number {
  return new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay();
}

/**
 * The month as weeks of 7 cells, each a day number or null for the padding before the 1st
 * and after the last day. `weekStart` is the first column: 0 Sunday, 1 Monday.
 */
export function monthGrid(year: number, month: number, weekStart = 0): (number | null)[][] {
  const lead = (weekday({ year, month, day: 1 }) - weekStart + 7) % 7;
  const cells: (number | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= daysInMonth(year, month); day += 1) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Today in the device's time zone. */
export function today(now: Date = new Date()): CalendarDate {
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

/** "Wednesday 16 December 2026": read out for each day in the calendar. */
export function spokenDate(date: CalendarDate): string {
  return `${WEEKDAY_NAMES[weekday(date)]} ${date.day} ${monthName(date.month)} ${date.year}`;
}

/** "16 Dec 2026": a short, unambiguous way to show a chosen date. */
export function shortDate(date: CalendarDate): string {
  return `${date.day} ${monthName(date.month).slice(0, 3)} ${date.year}`;
}

export function monthName(month: number): string {
  return MONTH_NAMES[month - 1] ?? '';
}

/** The earliest and latest dates a schema allows (ajv-formats' formatMinimum and friends). */
export interface DateBounds {
  min?: CalendarDate;
  max?: CalendarDate;
}

export function dateBounds(schema: Record<string, unknown>): DateBounds {
  const bounds: DateBounds = {};
  const min = parseDate(schema.formatMinimum);
  const exclusiveMin = parseDate(schema.formatExclusiveMinimum);
  const max = parseDate(schema.formatMaximum);
  const exclusiveMax = parseDate(schema.formatExclusiveMaximum);
  const after = exclusiveMin && nextDay(exclusiveMin);
  const before = exclusiveMax && previousDay(exclusiveMax);
  bounds.min = latest(min, after);
  bounds.max = earliest(max, before);
  if (!bounds.min) delete bounds.min;
  if (!bounds.max) delete bounds.max;
  return bounds;
}

export function inBounds(date: CalendarDate, { min, max }: DateBounds): boolean {
  return !(min && compareDates(date, min) < 0) && !(max && compareDates(date, max) > 0);
}

export function nextDay(date: CalendarDate): CalendarDate {
  if (date.day < daysInMonth(date.year, date.month)) return { ...date, day: date.day + 1 };
  return { ...addMonths(date, 1), day: 1 };
}

export function previousDay(date: CalendarDate): CalendarDate {
  if (date.day > 1) return { ...date, day: date.day - 1 };
  const month = addMonths(date, -1);
  return { ...month, day: daysInMonth(month.year, month.month) };
}

function latest(a?: CalendarDate, b?: CalendarDate) {
  if (!a || !b) return a ?? b;
  return compareDates(a, b) >= 0 ? a : b;
}

function earliest(a?: CalendarDate, b?: CalendarDate) {
  if (!a || !b) return a ?? b;
  return compareDates(a, b) <= 0 ? a : b;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}
