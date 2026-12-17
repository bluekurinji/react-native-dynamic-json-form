import type { JSONSchema } from './types';
import { cloneJson, isPlainObject, resolvePointer } from './utils';

/**
 * Initial form values: schema `default`s, with `formData` on top. An object's own
 * `default` beats the defaults of its properties. Values in `formData` always win; `undefined`
 * in `formData` counts as not set. Keys in `formData` that the schema does not describe
 * are kept. Inputs are never mutated.
 */
export function getDefaultValues(schema: JSONSchema, formData?: unknown): Record<string, unknown> {
  const root = isPlainObject(schema) ? schema : {};
  const defaults = defaultFor(root, root, new Set());
  const base = isPlainObject(defaults) ? defaults : {};
  return isPlainObject(formData) ? mergeDeep(base, formData) : base;
}

function defaultFor(node: JSONSchema, root: JSONSchema, seen: ReadonlySet<string>): unknown {
  let current = node;
  const chain = new Set(seen);
  while (typeof current.$ref === 'string') {
    const ref = current.$ref;
    const target = chain.has(ref) ? undefined : resolvePointer(root, ref);
    const siblings: JSONSchema = { ...current };
    delete siblings.$ref;
    if (!target) {
      current = siblings;
      break;
    }
    chain.add(ref);
    current = { ...target, ...siblings };
  }

  const own = cloneJson(current.default);
  if (!isPlainObject(current.properties)) return own;

  const result: Record<string, unknown> = isPlainObject(own) ? own : {};
  for (const [key, property] of Object.entries(current.properties)) {
    if (result[key] !== undefined || !isPlainObject(property)) continue;
    const value = defaultFor(property, root, chain);
    if (value !== undefined) result[key] = value;
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

function mergeDeep(
  base: Record<string, unknown>,
  override: Record<string, unknown>,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    if (value === undefined) continue;
    const existing = result[key];
    result[key] =
      isPlainObject(existing) && isPlainObject(value)
        ? mergeDeep(existing, value)
        : cloneJson(value);
  }
  return result;
}
