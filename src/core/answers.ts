import { parseDate, shortDate } from './dates';
import { deviceOffset, parseTime, shortTime } from './times';
import type { FieldDescriptor } from './types';

/** Shown for a question with no answer. */
export const NO_ANSWER = '—';

/**
 * A field's value as a person reads it, for the summary at the end of a step-by-step form:
 * choice labels instead of values, Yes/No, dates and times in short form, and passwords hidden.
 */
export function formatAnswer(
  field: Pick<FieldDescriptor, 'type' | 'format' | 'options'>,
  value: unknown,
  widget?: string,
  localOffset: string = deviceOffset(),
): string {
  if (field.options) {
    const label = (v: unknown) => field.options?.find((o) => Object.is(o.value, v))?.label;
    if (Array.isArray(value)) {
      return value.length > 0 ? value.map((v) => label(v) ?? String(v)).join(', ') : NO_ANSWER;
    }
    const found = label(value);
    if (found !== undefined) return found;
  }
  if (value === undefined || value === null || value === '') return NO_ANSWER;
  if (widget === 'password') return '••••••';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (field.format === 'date') {
    const date = parseDate(value);
    if (date) return shortDate(date);
  }
  if (field.format === 'time') {
    const time = parseTime(value);
    if (time) return shortTime(time, localOffset);
  }
  if (Array.isArray(value)) return value.length > 0 ? value.map(String).join(', ') : NO_ANSWER;
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'bigint') return String(value);
  if (typeof value === 'function' || typeof value === 'symbol') return NO_ANSWER;
  return JSON.stringify(value);
}
