import {
  addMinutes,
  currentTime,
  deviceOffset,
  formatTime,
  parseTime,
  sameOffset,
  shortTime,
} from '../../src/core/times';
import { validate } from '../../src/core/validate';

const t = (hour: number, minute: number, offset = 'Z', second = 0) => ({
  hour,
  minute,
  second,
  offset,
});

describe('parseTime / formatTime', () => {
  it.each([
    ['14:30:00Z', t(14, 30)],
    ['14:30:00z', t(14, 30)],
    ['00:00:59-07:00', t(0, 0, '-07:00', 59)],
    ['23:59:00+05:30', t(23, 59, '+05:30')],
    ['09:15:00.250+0200', t(9, 15, '+0200')],
    ['09:15:00+02', t(9, 15, '+02')],
  ])('reads %p', (text, time) => {
    expect(parseTime(text)).toEqual(time);
  });

  it.each([
    '14:30',
    '14:30:00',
    '24:00:00Z',
    '12:60:00Z',
    '12:00:60Z',
    '12:00:00+24:00',
    '12:00:00+01:60',
    '2:00:00Z',
    'noon',
    '',
  ])('rejects %p', (text) => {
    expect(parseTime(text)).toBeUndefined();
  });

  it('rejects values that are not strings', () => {
    expect(parseTime(1430)).toBeUndefined();
    expect(parseTime(undefined)).toBeUndefined();
  });

  it('writes seconds and the offset, so Ajv accepts what the widget gives', () => {
    for (const time of [t(14, 30), t(0, 5, '-07:00'), t(23, 59, '+05:30', 9)]) {
      const text = formatTime(time);
      expect(parseTime(text)).toEqual(time);
      expect(validate({ type: 'string', format: 'time' }, text).valid).toBe(true);
    }
    expect(formatTime(t(9, 5, '-07:00'))).toBe('09:05:00-07:00');
  });

  it('agrees with ajv-formats about which times are valid', () => {
    const schema = { type: 'string', format: 'time' } as const;
    for (const text of [
      '14:30:00Z',
      '14:30:00',
      '14:30',
      '24:00:00Z',
      '09:15:00+0200',
      '12:00:60Z',
    ]) {
      expect(validate(schema, text).valid).toBe(parseTime(text) !== undefined);
    }
  });
});

describe('offsets', () => {
  it("writes the device's offset", () => {
    const at = (minutesBehindUtc: number) =>
      ({ getTimezoneOffset: () => minutesBehindUtc }) as unknown as Date;
    expect(deviceOffset(at(0))).toBe('Z');
    expect(deviceOffset(at(420))).toBe('-07:00');
    expect(deviceOffset(at(-330))).toBe('+05:30');
    expect(deviceOffset()).toMatch(/^(Z|[+-]\d{2}:\d{2})$/);
  });

  it('compares offsets however they are written', () => {
    expect(sameOffset('Z', '+00:00')).toBe(true);
    expect(sameOffset('+0200', '+02:00')).toBe(true);
    expect(sameOffset('+02', '+02:00')).toBe(true);
    expect(sameOffset('-07:00', '+07:00')).toBe(false);
  });

  it('shows the zone only when it is not the device’s', () => {
    expect(shortTime(t(14, 30, '-07:00'), '-07:00')).toBe('14:30');
    expect(shortTime(t(14, 30, 'Z'), '-07:00')).toBe('14:30 (UTC)');
    expect(shortTime(t(9, 5, '-0330'), 'Z')).toBe('09:05 (UTC−03:30)');
    expect(shortTime(t(9, 5, '+05:30'), 'Z')).toBe('09:05 (UTC+05:30)');
  });
});

describe('addMinutes / currentTime', () => {
  it('wraps around midnight both ways', () => {
    expect(addMinutes(t(23, 59), 1)).toEqual(t(0, 0));
    expect(addMinutes(t(0, 0), -1)).toEqual(t(23, 59));
    expect(addMinutes(t(10, 30, '+01:00', 15), 45)).toEqual(t(11, 15, '+01:00', 15));
  });

  it('rounds now down to the step, with no seconds', () => {
    const now = new Date(2026, 11, 16, 14, 37, 42);
    expect(currentTime(5, now)).toEqual(t(14, 35, deviceOffset(now)));
    expect(currentTime(1, now).minute).toBe(37);
    expect(currentTime().second).toBe(0);
  });
});
