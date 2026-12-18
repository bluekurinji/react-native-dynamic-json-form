import { NO_ANSWER, formatAnswer } from '../../src/core/answers';

const text = { type: 'string' as const };
const choices = {
  type: 'string' as const,
  options: [
    { value: 'w', label: 'Window' },
    { value: null, label: 'No preference' },
    { value: 0, label: 'Zero' },
  ],
};

describe('formatAnswer', () => {
  it('shows a dash for no answer', () => {
    for (const value of [undefined, null, '']) expect(formatAnswer(text, value)).toBe(NO_ANSWER);
    expect(formatAnswer({ ...choices, type: 'array' }, [])).toBe(NO_ANSWER);
    expect(formatAnswer({ type: 'array' }, [])).toBe(NO_ANSWER);
  });

  it('shows choice labels, matching values exactly, including null and 0', () => {
    expect(formatAnswer(choices, 'w')).toBe('Window');
    expect(formatAnswer(choices, null)).toBe('No preference');
    expect(formatAnswer(choices, 0)).toBe('Zero');
    expect(formatAnswer(choices, 'other')).toBe('other');
    expect(formatAnswer({ ...choices, type: 'array' }, ['w', 0, 'x'])).toBe('Window, Zero, x');
  });

  it('shows Yes or No, hides passwords, and keeps text and numbers', () => {
    expect(formatAnswer({ type: 'boolean' }, true)).toBe('Yes');
    expect(formatAnswer({ type: 'boolean' }, false)).toBe('No');
    expect(formatAnswer(text, 'hunter22', 'password')).toBe('••••••');
    expect(formatAnswer(text, 'YYC')).toBe('YYC');
    expect(formatAnswer({ type: 'number' }, 12.5)).toBe('12.5');
    expect(formatAnswer({ type: 'array' }, ['a', 'b'])).toBe('a, b');
    expect(formatAnswer(text, { a: 1 })).toBe('{"a":1}');
    expect(formatAnswer(text, () => 1)).toBe(NO_ANSWER);
    expect(formatAnswer(text, Symbol('x'))).toBe(NO_ANSWER);
    expect(formatAnswer(text, 10n)).toBe('10');
  });

  it('shows dates and times short, and invalid ones as they are', () => {
    const date = { type: 'string' as const, format: 'date' };
    const time = { type: 'string' as const, format: 'time' };
    expect(formatAnswer(date, '2026-12-16')).toBe('16 Dec 2026');
    expect(formatAnswer(date, '2026-02-30')).toBe('2026-02-30');
    expect(formatAnswer(time, '14:30:00-07:00', 'time', '-07:00')).toBe('14:30');
    expect(formatAnswer(time, '14:30:00Z', 'time', '-07:00')).toBe('14:30 (UTC)');
    expect(formatAnswer(time, '14:30')).toBe('14:30');
    expect(formatAnswer(time, '14:30:00Z')).toMatch(/^14:30/);
  });
});
