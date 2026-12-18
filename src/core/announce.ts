import type { MappedErrors } from './types';

/**
 * What to tell a screen reader user when submit is blocked: how many fields need attention,
 * then the first problem in display order, as "2 fields need attention. Name: This field is
 * required." Errors that belong to no field count too. Undefined when there is nothing wrong.
 */
export function submitAnnouncement(
  errors: MappedErrors,
  fields: readonly { name: string; label: string }[],
): string | undefined {
  const withErrors = fields.flatMap((field) => {
    const error = errors.fields[field.name];
    return error ? [`${field.label}: ${error.message}`] : [];
  });
  const count = withErrors.length + errors.form.length;
  if (count === 0) return undefined;
  const problem = withErrors[0] ?? errors.form[0]?.message;
  const summary =
    count === 1 ? '1 field needs attention' : `${String(count)} fields need attention`;
  return problem ? `${summary}. ${problem}` : `${summary}.`;
}

/** The first field, in display order, that has an error. */
export function firstFieldWithError<T extends { name: string }>(
  errors: MappedErrors,
  fields: readonly T[],
): T | undefined {
  return fields.find((field) => errors.fields[field.name] !== undefined);
}
