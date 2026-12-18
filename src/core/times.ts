/**
 * Times of day as JSON Schema `format: time` strings. RFC 3339 full-time needs seconds and a
 * time-zone offset (`14:30:00Z`, `14:30:00-07:00`), and ajv-formats enforces both: `14:30` and
 * `14:30:00` are not valid.
 */

export interface TimeOfDay {
  hour: number;
  minute: number;
  second: number;
  /** As written: `Z`, `+02:00`, `-0700`. */
  offset: string;
}

// ajv-formats also accepts an offset without the colon (`+0200`), so this does too.
const FULL_TIME = /^(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(z|[+-]\d{2}(?::?\d{2})?)$/i;

/** The time in a full-time string, or undefined when it is not a valid one. */
export function parseTime(value: unknown): TimeOfDay | undefined {
  if (typeof value !== 'string') return undefined;
  const match = FULL_TIME.exec(value);
  if (!match) return undefined;
  const [hour, minute, second] = match.slice(1, 4).map(Number) as [number, number, number];
  const offset = match[4] as string;
  if (hour > 23 || minute > 59 || second > 59) return undefined;
  const [offsetHours, offsetMinutes] = offsetParts(offset);
  if (offsetHours > 23 || offsetMinutes > 59) return undefined;
  return { hour, minute, second, offset: offset.toUpperCase() === 'Z' ? 'Z' : offset };
}

export function formatTime({ hour, minute, second, offset }: TimeOfDay): string {
  return `${pad(hour)}:${pad(minute)}:${pad(second)}${offset}`;
}

/** The device's offset from UTC now, as `Z` or `±HH:MM`. */
export function deviceOffset(now: Date = new Date()): string {
  const total = -now.getTimezoneOffset();
  if (total === 0) return 'Z';
  const sign = total > 0 ? '+' : '-';
  const abs = Math.abs(total);
  return `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

/** Whether two offsets are the same, however they are written (`Z` = `+00:00`, `+0200`). */
export function sameOffset(a: string, b: string): boolean {
  return offsetMinutes(a) === offsetMinutes(b);
}

/** "14:30", or "14:30 (UTC−07:00)" when the offset differs from the device's. */
export function shortTime(time: TimeOfDay, localOffset: string): string {
  const clock = `${pad(time.hour)}:${pad(time.minute)}`;
  if (sameOffset(time.offset, localOffset)) return clock;
  const minutes = offsetMinutes(time.offset);
  const zone =
    minutes === 0 ? 'UTC' : `UTC${minutes < 0 ? '−' : '+'}${formatOffsetDigits(Math.abs(minutes))}`;
  return `${clock} (${zone})`;
}

/** The time `minutes` later (or earlier, when negative), wrapping around midnight. */
export function addMinutes(time: TimeOfDay, minutes: number): TimeOfDay {
  const total = (((time.hour * 60 + time.minute + minutes) % 1440) + 1440) % 1440;
  return { ...time, hour: Math.floor(total / 60), minute: total % 60 };
}

/** Now on the device, rounded down to `step` minutes, with no seconds. */
export function currentTime(step = 5, now: Date = new Date()): TimeOfDay {
  const minute = now.getMinutes() - (now.getMinutes() % step);
  return { hour: now.getHours(), minute, second: 0, offset: deviceOffset(now) };
}

function offsetParts(offset: string): [number, number] {
  if (offset.toUpperCase() === 'Z') return [0, 0];
  const digits = offset.slice(1).replace(':', '');
  return [Number(digits.slice(0, 2)), Number(digits.slice(2) || '0')];
}

function offsetMinutes(offset: string): number {
  const [hours, minutes] = offsetParts(offset);
  return (offset.startsWith('-') ? -1 : 1) * (hours * 60 + minutes);
}

function formatOffsetDigits(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}
