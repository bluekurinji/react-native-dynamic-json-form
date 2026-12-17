import {
  cloneJson,
  escapePointer,
  humanize,
  isPlainObject,
  resolvePointer,
  unescapePointer,
} from '../../src/core/utils';
import type { JSONSchema } from '../../src/core/types';

describe('isPlainObject', () => {
  it.each([
    [{}, true],
    [{ a: 1 }, true],
    [null, false],
    [[], false],
    ['x', false],
    [undefined, false],
  ])('%p → %p', (value, expected) => {
    expect(isPlainObject(value)).toBe(expected);
  });
});

describe('JSON Pointer escaping', () => {
  it('escapes ~ and / and round-trips', () => {
    expect(escapePointer('a/b~c')).toBe('a~1b~0c');
    expect(unescapePointer('a~1b~0c')).toBe('a/b~c');
    expect(unescapePointer(escapePointer('~1'))).toBe('~1');
  });
});

describe('resolvePointer', () => {
  const root: JSONSchema = {
    $defs: {
      airport: { type: 'string', title: 'Airport' },
      'a/b': { type: 'number' },
      'with space': { type: 'boolean' },
    },
  };

  it('returns the root for #', () => {
    expect(resolvePointer(root, '#')).toBe(root);
  });

  it('follows a local pointer', () => {
    expect(resolvePointer(root, '#/$defs/airport')).toEqual({ type: 'string', title: 'Airport' });
  });

  it('unescapes ~1 and percent-encoding', () => {
    expect(resolvePointer(root, '#/$defs/a~1b')).toEqual({ type: 'number' });
    expect(resolvePointer(root, '#/$defs/with%20space')).toEqual({ type: 'boolean' });
  });

  it('returns undefined for remote and anchor references', () => {
    expect(resolvePointer(root, 'https://example.com/schema.json')).toBeUndefined();
    expect(resolvePointer(root, '#anchor')).toBeUndefined();
  });

  it('returns undefined for a missing segment', () => {
    expect(resolvePointer(root, '#/$defs/missing')).toBeUndefined();
  });

  it('returns undefined when a segment passes through a non-object', () => {
    expect(resolvePointer(root, '#/$defs/airport/type/x')).toBeUndefined();
  });

  it('returns undefined when the target is not a schema object', () => {
    expect(resolvePointer(root, '#/$defs/airport/type')).toBeUndefined();
  });
});

describe('humanize', () => {
  it.each([
    ['passengerCount', 'Passenger count'],
    ['home_airport', 'Home airport'],
    ['return-date', 'Return date'],
    ['from', 'From'],
    ['URL', 'Url'],
    ['x', 'X'],
  ])('%s → %s', (key, label) => {
    expect(humanize(key)).toBe(label);
  });
});

describe('cloneJson', () => {
  it('deep-copies objects and arrays and keeps primitives', () => {
    const original = { a: [1, { b: 'c' }], d: null, e: true };
    const copy = cloneJson(original);
    expect(copy).toEqual(original);
    expect(copy).not.toBe(original);
    expect(copy.a).not.toBe(original.a);
    expect(copy.a[1]).not.toBe(original.a[1]);
    expect(cloneJson(5)).toBe(5);
    expect(cloneJson<unknown>(undefined)).toBeUndefined();
  });
});
