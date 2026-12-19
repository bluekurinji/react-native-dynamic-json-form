import type { FieldCondition, FieldDescriptor, JSONSchema } from './types';
import { isPlainObject, removePath, resolvePointer } from './utils';
import type { Validator } from './validate';

export interface AppliedConditions<T extends FieldDescriptor> {
  /** The fields that apply to the values, in the order given, with `required` brought up to date. */
  fields: T[];
  /** The values without those of the hidden fields. */
  values: Record<string, unknown>;
}

/**
 * Works out which fields apply to the current values, for schemas that use `if`/`then`/`else`
 * or `dependentSchemas`. A field that a branch adds is hidden until its condition holds, and a
 * field a branch lists in `required` is required only then.
 *
 * Hidden fields lose their values in the result, so they are neither validated nor submitted.
 * That can hide more fields (a condition may read a value that was just removed), so it
 * repeats until nothing changes. Conditions are tested with the same validator and the same
 * hardened schema as the form, so a pattern that was dropped there is dropped here too.
 *
 * Inputs are never mutated.
 */
export function applyConditions<T extends FieldDescriptor>(
  fields: readonly T[],
  values: Record<string, unknown>,
  validationSchema: JSONSchema,
  validator: Validator,
): AppliedConditions<T> {
  if (!fields.some((field) => field.when || field.requiredWhen)) {
    return { fields: [...fields], values };
  }

  const evaluate = (current: Record<string, unknown>): T[] => {
    const holds = (condition: FieldCondition) =>
      conditionHolds(condition, current, validationSchema, validator);
    const result: T[] = [];
    for (const field of fields) {
      if (field.when && !field.when.every(holds)) continue;
      const required =
        field.required ||
        (field.requiredWhen !== undefined &&
          field.requiredWhen.some((group) => group.every(holds)));
      result.push(required === field.required ? field : { ...field, required });
    }
    return result;
  };

  let current = values;
  let active = evaluate(current);
  for (let round = 0; round < fields.length; round += 1) {
    const shown = new Set(active.map((field) => field.name));
    let stripped = current;
    for (const field of fields) {
      if (!shown.has(field.name)) stripped = removePath(stripped, field.path);
    }
    const next = evaluate(stripped);
    const stable =
      next.length === active.length &&
      next.every((field, index) => field.name === (active[index] as T).name);
    current = stripped;
    active = next;
    if (stable) break;
  }
  return { fields: active, values: current };
}

function conditionHolds(
  condition: FieldCondition,
  values: Record<string, unknown>,
  schema: JSONSchema,
  validator: Validator,
): boolean {
  const parent = condition.path.reduce<unknown>(
    (node, key) => (isPlainObject(node) ? node[key] : undefined),
    values,
  );
  const object = isPlainObject(parent) ? parent : {};
  const matched =
    condition.type === 'present'
      ? object[condition.key] !== undefined
      : matchesIf(condition.pointer, object, schema, validator);
  return matched === condition.holds;
}

/** Whether the object satisfies the `if` schema at the pointer. A schema Ajv cannot compile never matches. */
function matchesIf(
  pointer: string,
  object: Record<string, unknown>,
  schema: JSONSchema,
  validator: Validator,
): boolean {
  const test = resolvePointer(schema, `#${pointer}`);
  if (!test) return false;
  // `$ref`s inside the test point into the root's definitions.
  const { $defs, definitions } = schema;
  try {
    return validator.validate({ $defs, definitions, ...test }, object).valid;
  } catch {
    return false;
  }
}
