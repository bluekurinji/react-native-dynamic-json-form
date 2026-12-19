import type { JSONSchema } from './types';

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Escapes one JSON Pointer segment (RFC 6901). */
export function escapePointer(segment: string): string {
  return segment.replace(/~/g, '~0').replace(/\//g, '~1');
}

/** Unescapes one JSON Pointer segment (RFC 6901). */
export function unescapePointer(segment: string): string {
  return segment.replace(/~1/g, '/').replace(/~0/g, '~');
}

/**
 * Follows a local reference such as `#/$defs/address` inside `root`.
 * Returns undefined when the reference is not local or does not lead to a schema object.
 */
export function resolvePointer(root: JSONSchema, ref: string): JSONSchema | undefined {
  if (ref === '#') return root;
  if (!ref.startsWith('#/')) return undefined;
  let node: unknown = root;
  for (const raw of ref.slice(2).split('/')) {
    const segment = unescapePointer(decodeURIComponent(raw));
    if (
      typeof node !== 'object' ||
      node === null ||
      !Object.prototype.hasOwnProperty.call(node, segment)
    ) {
      return undefined;
    }
    node = (node as Record<string, unknown>)[segment];
  }
  return isPlainObject(node) ? node : undefined;
}

/** `passengerCount` → `Passenger count`; `home_airport` → `Home airport`. */
export function humanize(key: string): string {
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** A copy of `values` without the value at `path`. */
export function removePath(
  values: Record<string, unknown>,
  path: readonly string[],
): Record<string, unknown> {
  const [head, ...rest] = path;
  if (head === undefined || !Object.prototype.hasOwnProperty.call(values, head)) return values;
  const child = values[head];
  if (rest.length === 0) {
    return Object.fromEntries(Object.entries(values).filter(([key]) => key !== head));
  }
  return isPlainObject(child) ? { ...values, [head]: removePath(child, rest) } : values;
}

/** Deep copy for JSON-like data. */
export function cloneJson<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item: unknown) => cloneJson(item)) as T;
  if (isPlainObject(value)) {
    const copy: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) copy[key] = cloneJson(item);
    return copy as T;
  }
  return value;
}
