import {
  addMonths,
  compareDates,
  dateBounds,
  daysInMonth,
  formatDate,
  inBounds,
  isLeapYear,
  monthGrid,
  monthName,
  nextDay,
  parseDate,
  previousDay,
  shortDate,
  spokenDate,
  today,
  weekday,
} from '../../src/core/dates';
import type { JSONSchema } from '../../src/core/types';
import { createValidator } from '../../src/core/validate';

const d = (year: number, month: number, day: number) => ({ year, month, day });

describe('isLeapYear / daysInMonth', () => {
  it.each([
    [2024, true],
    [2026, false],
    [1900, false],
    [2000, true],
  ])('%i leap: %p', (year, leap) => {
    expect(isLeapYear(year)).toBe(leap);
    expect(daysInMonth(year, 2)).toBe(leap ? 29 : 28);
  });

  it('knows 30- and 31-day months', () => {
    expect([1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => daysInMonth(2026, m))).toEqual([
      31, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
    ]);
  });
});

describe('parseDate / formatDate', () => {
  it('reads real dates and writes them back the same', () => {
    for (const text of ['2026-12-16', '2024-02-29', '0001-01-01', '9999-12-31']) {
      const date = parseDate(text);
      if (!date) throw new Error(`${text} did not parse`);
      expect(formatDate(date)).toBe(text);
    }
  });

  it.each([
    '2026-02-29',
    '2026-13-01',
    '2026-00-10',
    '2026-04-31',
    '2026-12-00',
    '26-12-16',
    '2026-1-1',
    ' 2026-12-16',
    '2026-12-16T00:00:00Z',
    '',
  ])('rejects %p', (text) => {
    expect(parseDate(text)).toBeUndefined();
  });

  it('rejects values that are not strings', () => {
    expect(parseDate(undefined)).toBeUndefined();
    expect(parseDate(20261216)).toBeUndefined();
  });

  // The calendar must only ever produce what Ajv accepts.
  it('agrees with ajv-formats about which dates are valid', () => {
    const validator = createValidator();
    const schema = { type: 'string', format: 'date' } as const;
    for (const text of ['2024-02-29', '2026-02-29', '2026-04-31', '2026-12-16', '2026-13-01']) {
      expect(validator.validate(schema, text).valid).toBe(parseDate(text) !== undefined);
    }
  });
});

describe('compareDates, addMonths, nextDay, previousDay', () => {
  it('orders dates', () => {
    expect(compareDates(d(2026, 1, 1), d(2025, 12, 31))).toBeGreaterThan(0);
    expect(compareDates(d(2026, 3, 1), d(2026, 2, 28))).toBeGreaterThan(0);
    expect(compareDates(d(2026, 3, 1), d(2026, 3, 2))).toBeLessThan(0);
    expect(compareDates(d(2026, 3, 1), d(2026, 3, 1))).toBe(0);
  });

  it('moves by months across years, both ways', () => {
    expect(addMonths({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(addMonths({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
    expect(addMonths({ year: 2026, month: 6 }, -30)).toEqual({ year: 2023, month: 12 });
  });

  it('steps days across months and years', () => {
    expect(nextDay(d(2026, 12, 31))).toEqual(d(2027, 1, 1));
    expect(nextDay(d(2024, 2, 28))).toEqual(d(2024, 2, 29));
    expect(nextDay(d(2026, 5, 5))).toEqual(d(2026, 5, 6));
    expect(previousDay(d(2026, 3, 1))).toEqual(d(2026, 2, 28));
    expect(previousDay(d(2026, 1, 1))).toEqual(d(2025, 12, 31));
    expect(previousDay(d(2026, 5, 5))).toEqual(d(2026, 5, 4));
  });
});

describe('weekday and monthGrid', () => {
  it('knows the day of the week', () => {
    expect(weekday(d(2026, 12, 16))).toBe(3); // Wednesday
    expect(weekday(d(2000, 1, 1))).toBe(6); // Saturday
  });

  it('pads the month to whole weeks, Sunday first', () => {
    const weeks = monthGrid(2026, 12);
    expect(weeks[0]).toEqual([null, null, 1, 2, 3, 4, 5]); // 1 Dec 2026 is a Tuesday
    expect(weeks.at(-1)).toEqual([27, 28, 29, 30, 31, null, null]);
    expect(weeks.flat().filter((n) => n !== null)).toHaveLength(31);
    for (const week of weeks) expect(week).toHaveLength(7);
  });

  it('can start weeks on Monday', () => {
    expect(monthGrid(2026, 12, 1)[0]).toEqual([null, 1, 2, 3, 4, 5, 6]);
    expect(monthGrid(2026, 6, 1)[0]?.[0]).toBe(1); // 1 June 2026 is a Monday
  });
});

describe('names', () => {
  it('reads a date out in full and shows it short', () => {
    expect(spokenDate(d(2026, 12, 16))).toBe('Wednesday 16 December 2026');
    expect(shortDate(d(2026, 2, 3))).toBe('3 Feb 2026');
    expect(monthName(13)).toBe('');
  });

  it('gives today in local time', () => {
    expect(today(new Date(2026, 11, 16, 23, 59))).toEqual(d(2026, 12, 16));
    expect(today()).toEqual(expect.objectContaining({ year: expect.any(Number) as number }));
  });
});

describe('dateBounds / inBounds', () => {
  it('reads inclusive and exclusive limits, keeping the tighter one', () => {
    expect(dateBounds({})).toEqual({});
    expect(dateBounds({ formatMinimum: '2026-01-01', formatMaximum: '2026-12-31' })).toEqual({
      min: d(2026, 1, 1),
      max: d(2026, 12, 31),
    });
    expect(
      dateBounds({ formatExclusiveMinimum: '2026-12-31', formatExclusiveMaximum: '2027-03-01' }),
    ).toEqual({ min: d(2027, 1, 1), max: d(2027, 2, 28) });
    expect(
      dateBounds({ formatMinimum: '2026-06-01', formatExclusiveMinimum: '2026-01-01' }).min,
    ).toEqual(d(2026, 6, 1));
    expect(
      dateBounds({ formatMinimum: '2026-01-01', formatExclusiveMinimum: '2026-06-01' }).min,
    ).toEqual(d(2026, 6, 2));
    expect(
      dateBounds({ formatMaximum: '2026-06-01', formatExclusiveMaximum: '2026-12-01' }).max,
    ).toEqual(d(2026, 6, 1));
    expect(
      dateBounds({ formatMaximum: '2026-12-01', formatExclusiveMaximum: '2026-06-01' }).max,
    ).toEqual(d(2026, 5, 31));
    expect(dateBounds({ formatMinimum: 'soon' })).toEqual({});
  });

  it('checks a date against the limits, which are inclusive', () => {
    const bounds = { min: d(2026, 1, 1), max: d(2026, 12, 31) };
    expect(inBounds(d(2026, 1, 1), bounds)).toBe(true);
    expect(inBounds(d(2026, 12, 31), bounds)).toBe(true);
    expect(inBounds(d(2025, 12, 31), bounds)).toBe(false);
    expect(inBounds(d(2027, 1, 1), bounds)).toBe(false);
    expect(inBounds(d(1, 1, 1), {})).toBe(true);
  });

  it('matches what Ajv enforces for formatMinimum and formatExclusiveMaximum', () => {
    const validator = createValidator();
    const schema: JSONSchema = {
      type: 'string',
      format: 'date',
      formatMinimum: '2026-01-10',
      formatExclusiveMaximum: '2026-01-20',
    };
    const bounds = dateBounds(schema);
    for (let day = 8; day <= 22; day += 1) {
      const date = d(2026, 1, day);
      expect(validator.validate(schema, formatDate(date)).valid).toBe(inBounds(date, bounds));
    }
  });
});
