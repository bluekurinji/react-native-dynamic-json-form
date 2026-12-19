import type { JSONSchema } from './types';
import { escapePointer, isPlainObject } from './utils';

/** Deepest nesting of objects and arrays a schema may have. */
export const MAX_SCHEMA_DEPTH = 100;
/** How many objects and arrays a schema may contain in all. */
export const MAX_SCHEMA_NODES = 20_000;
/** Longest `pattern` that is compiled. */
export const MAX_PATTERN_LENGTH = 1_000;
/** Longest text a string field accepts when its schema sets no `maxLength`. */
export const MAX_TEXT_LENGTH = 10_000;
/** Most items an array field accepts when its schema sets no `maxItems`. */
export const MAX_ITEMS = 1_000;

/**
 * Whether a schema is too deep or too big to compile safely. Ajv overflows the stack on
 * very deep schemas, and a cyclic object never ends, so this counts without recursing.
 */
export function isTooComplex(schema: unknown): boolean {
  const pending: [unknown, number][] = [[schema, 1]];
  let nodes = 0;
  for (let next = pending.pop(); next; next = pending.pop()) {
    const [value, depth] = next;
    if (typeof value !== 'object' || value === null) continue;
    nodes += 1;
    if (depth > MAX_SCHEMA_DEPTH || nodes > MAX_SCHEMA_NODES) return true;
    for (const child of Object.values(value)) pending.push([child, depth + 1]);
  }
  return false;
}

/** A counted repeat: `{2}`, `{2,}`, `{2,5}`. */
const COUNTED = /^\{(\d+)(,(\d*))?\}/;
/** An escape: `\p{L}`, `\u{1F600}` and `\k<name>` have braces that are not a repeat. */
const ESCAPE = /^\\(?:[pPu]\{[^}]*\}|k<[^>]*>|[\s\S])/;
/** What may follow `(?` at the start of a group that is not a plain capture. */
const GROUP_PREFIX = /^\?(?:<[=!]|[:=!]|<[^>]*>)/;
/** A counted repeat with no upper limit, or a very high one, can run away like `*`. */
const HIGH_REPEAT = 100;

/** A group's place in the pattern, from just after its opening to its closing parenthesis. */
interface GroupRange {
  start: number;
  end: number;
  /** Where the `|` that split its branches are. */
  bars: number[];
}

interface Group {
  /** Whether the text before the group ended in an unbounded repeat. */
  before: boolean;
  /** Whether an earlier branch of this group ended in one. */
  anyBranch: boolean;
  start: number;
  bars: number[];
}

/** One piece of a branch: a character, an escape, a class, `.` or a whole nested group. */
interface Atom {
  src: string;
  /** Its repeat, such as `+` or `{2,3}`; empty when it has none. */
  quant: string;
}

const QUANTIFIER = /^(?:[*+?]|\{\d+(?:,\d*)?\})\??/;
/** Characters tried to tell whether two atoms can match the same one. */
const SAMPLE = [
  ...Array.from({ length: 256 }, (_, code) => String.fromCharCode(code)),
  'α',
  '中',
  '😀',
];

/** The index just past the group or class that opens at `start`. */
function skipPast(text: string, start: number): number {
  let depth = 0;
  let inClass = false;
  let j = start;
  do {
    const char = text.charAt(j);
    if (char === '\\') j += 1;
    else if (inClass) inClass = char !== ']';
    else if (char === '[') inClass = true;
    else if (char === '(') depth += 1;
    else if (char === ')') depth -= 1;
    j += 1;
  } while (j < text.length && (inClass || depth > 0));
  return j;
}

/** Splits one branch of a group into atoms. A nested group is one atom. */
function tokenize(text: string): Atom[] {
  const atoms: Atom[] = [];
  let i = 0;
  while (i < text.length) {
    const start = i;
    const char = text.charAt(i);
    if (char === '\\') i += (ESCAPE.exec(text.slice(i)) as RegExpExecArray)[0].length;
    else if (char === '[' || char === '(') i = skipPast(text, i);
    else i += String.fromCodePoint(text.codePointAt(i) as number).length;
    const src = text.slice(start, i);
    const quant = QUANTIFIER.exec(text.slice(i))?.[0] ?? '';
    i += quant.length;
    atoms.push({ src, quant });
  }
  return atoms;
}

function matcher(src: string): RegExp | undefined {
  try {
    return new RegExp(`^(?:${src})$`, 'u');
  } catch {
    return undefined; // for example a back-reference, which means nothing alone
  }
}

/** Whether some one character can be matched by both atoms. Nested groups are not compared. */
function atomsOverlap(a: string, b: string): boolean {
  if (a === b || a === '.' || b === '.') return true;
  if (a.startsWith('(') || b.startsWith('(')) return false;
  const literal = /^[^\\[]$/u;
  if (literal.test(a) && literal.test(b)) return false;
  const first = matcher(a);
  const second = matcher(b);
  return !!first && !!second && SAMPLE.some((char) => first.test(char) && second.test(char));
}

/**
 * Whether two branches can match the same text, or one can be followed on from the other
 * in more than one way: `a` and `aa` in `(a|aa)+`. A branch that is the start of the other
 * counts only if what is left over can begin a branch, so `(ab|abc)+` is fine.
 */
function branchesOverlap(x: Atom[], y: Atom[], starts: string[]): boolean {
  const shared = Math.min(x.length, y.length);
  for (let i = 0; i < shared; i += 1) {
    const a = x[i] as Atom;
    const b = y[i] as Atom;
    if (!atomsOverlap(a.src, b.src)) return false;
    if (a.quant !== b.quant) return true;
  }
  const rest = (x.length > y.length ? x : y)[shared];
  return rest === undefined || starts.some((start) => atomsOverlap(rest.src, start));
}

/** Whether two branches of the group can both match the same text, so repeating it blows up. */
function hasOverlappingBranches(pattern: string, group: GroupRange): boolean {
  const cuts = [group.start - 1, ...group.bars, group.end];
  const branches = cuts
    .slice(1)
    .map((cut, index) => tokenize(pattern.slice((cuts[index] as number) + 1, cut)))
    .filter((branch) => branch.length > 0);
  const starts = branches.map((branch) => (branch[0] as Atom).src);
  return branches.some((x, index) =>
    branches.slice(index + 1).some((y) => branchesOverlap(x, y, starts)),
  );
}

/**
 * Whether a regular expression is safe to run on text a user types. Rejects what does not
 * compile (Ajv would throw), what is very long, and the two shapes that make a backtracking
 * engine take exponential time:
 * - a group that ends in an unbounded repeat and is itself repeated, such as `(a+)+`,
 *   `(a*)*` or `(a+b?)+`; a repeated group with something after the inner repeat, such as
 *   `(\w+\.)*`, is allowed;
 * - a repeated group with branches that can match the same text, such as `(a|aa)+`,
 *   `(\d|\w)+` or `(.|a)+`.
 * This is a heuristic and does not find every slow pattern: it does not look inside a
 * group nested in a branch, such as `((a|aa))+`, or compare branches of different shapes
 * such as `(a|a*b)+`. Do not rely on it for patterns from sources you do not trust.
 */
export function isSafePattern(pattern: string): boolean {
  if (pattern.length > MAX_PATTERN_LENGTH) return false;
  try {
    new RegExp(pattern, 'u');
  } catch {
    return false;
  }

  const groups: Group[] = [];
  let ends = false; // the text so far in this group ends in an unbounded repeat
  let anyBranch = false;
  let lastBefore = false; // `ends` before the last atom, to restore it for an optional atom
  let lastGroupEnds = false; // set when the last atom is a group
  let lastGroup: GroupRange | undefined; // set when the last atom is a group
  let inClass = false;
  let afterQuantifier = false;

  for (let i = 0; i < pattern.length; i += 1) {
    const char = pattern.charAt(i);
    if (inClass) {
      if (char === '\\') i += 1;
      else if (char === ']') inClass = false;
      continue;
    }

    let quantifier: { unbounded: boolean; optional: boolean } | undefined;
    if (char === '*') quantifier = { unbounded: true, optional: true };
    else if (char === '+') quantifier = { unbounded: true, optional: false };
    else if (char === '?') {
      // A `?` right after a repeat makes it lazy; it is not a new repeat.
      if (afterQuantifier) {
        afterQuantifier = false;
        continue;
      }
      quantifier = { unbounded: false, optional: true };
    } else if (char === '{') {
      // With the `u` flag a `{` that is not a quantifier does not compile, so this matches.
      const [text, min, range, max] = COUNTED.exec(pattern.slice(i)) as RegExpExecArray;
      const unbounded = range !== undefined && (max === '' || Number(max) > HIGH_REPEAT);
      quantifier = { unbounded, optional: Number(min) === 0 };
      i += text.length - 1;
    }

    if (quantifier) {
      if (quantifier.unbounded) {
        if (lastGroupEnds) return false;
        if (lastGroup && hasOverlappingBranches(pattern, lastGroup)) return false;
        ends = true;
      } else if (quantifier.optional) {
        ends = lastBefore || lastGroupEnds;
      }
      lastGroupEnds = false;
      lastGroup = undefined;
      afterQuantifier = true;
      continue;
    }
    afterQuantifier = false;

    if (char === '|') {
      anyBranch = anyBranch || ends;
      ends = false;
      lastGroupEnds = false;
      lastGroup = undefined;
      groups[groups.length - 1]?.bars.push(i);
    } else if (char === '(') {
      i += GROUP_PREFIX.exec(pattern.slice(i + 1))?.[0].length ?? 0;
      groups.push({ before: ends, anyBranch, start: i + 1, bars: [] });
      ends = false;
      anyBranch = false;
      lastGroupEnds = false;
      lastGroup = undefined;
    } else if (char === ')') {
      const group = groups.pop() as Group; // the pattern compiled, so its groups are balanced
      const body: boolean = ends || anyBranch;
      lastBefore = group.before;
      anyBranch = group.anyBranch;
      ends = body;
      lastGroupEnds = body;
      lastGroup = { start: group.start, end: i, bars: group.bars };
    } else {
      if (char === '[') inClass = true;
      else if (char === '\\') i += (ESCAPE.exec(pattern.slice(i)) as RegExpExecArray)[0].length - 1;
      lastBefore = ends;
      ends = false;
      lastGroupEnds = false;
      lastGroup = undefined;
    }
  }
  return true;
}

/** Keywords whose value is one schema. */
const SCHEMA_KEYWORDS = [
  'items',
  'additionalProperties',
  'unevaluatedProperties',
  'unevaluatedItems',
  'contains',
  'propertyNames',
  'not',
  'if',
  'then',
  'else',
];
/** Keywords whose value is a list of schemas. */
const LIST_KEYWORDS = ['allOf', 'anyOf', 'oneOf', 'prefixItems'];
/** Keywords whose value maps names to schemas. */
const MAP_KEYWORDS = ['properties', '$defs', 'definitions', 'dependentSchemas'];

export interface HardenReport {
  /** An unsafe or invalid `pattern` was removed from the schema at this JSON Pointer. */
  unsafePattern: (schemaPath: string, pattern: string) => void;
}

/**
 * A copy of a schema made safe to validate with:
 * - a `pattern` or `patternProperties` key that is unsafe (see isSafePattern) is removed;
 * - a string with no `maxLength` gets MAX_TEXT_LENGTH, and an array with no `maxItems` gets
 *   MAX_ITEMS, so input is always bounded.
 * The input is not changed.
 */
export function hardenSchema(schema: JSONSchema, report: HardenReport): JSONSchema {
  return harden(schema, '', report);
}

function harden(node: JSONSchema, path: string, report: HardenReport): JSONSchema {
  const result: JSONSchema = { ...node };

  if (typeof node.pattern === 'string' && !isSafePattern(node.pattern)) {
    report.unsafePattern(`${path}/pattern`, node.pattern);
    delete result.pattern;
  }
  if (isPlainObject(node.patternProperties)) {
    const kept: Record<string, unknown> = {};
    for (const [pattern, value] of Object.entries(node.patternProperties)) {
      if (!isSafePattern(pattern)) report.unsafePattern(`${path}/patternProperties`, pattern);
      else {
        kept[pattern] = hardenValue(value, `${path}/patternProperties`, report, pattern);
      }
    }
    result.patternProperties = kept as Record<string, JSONSchema>;
  }

  for (const keyword of SCHEMA_KEYWORDS) {
    const child = node[keyword];
    if (isPlainObject(child)) result[keyword] = harden(child, `${path}/${keyword}`, report);
  }
  for (const keyword of LIST_KEYWORDS) {
    const list = node[keyword];
    if (Array.isArray(list)) {
      result[keyword] = list.map((item: unknown, index) =>
        hardenValue(item, `${path}/${keyword}`, report, String(index)),
      );
    }
  }
  for (const keyword of MAP_KEYWORDS) {
    const map = node[keyword];
    if (isPlainObject(map)) {
      const next: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(map)) {
        next[key] = hardenValue(value, `${path}/${keyword}`, report, key);
      }
      result[keyword] = next;
    }
  }

  const types = Array.isArray(node.type) ? node.type : [node.type];
  const open = node.enum === undefined && node.const === undefined;
  if (open && types.includes('string') && node.maxLength === undefined) {
    result.maxLength = MAX_TEXT_LENGTH;
  }
  if (types.includes('array') && node.maxItems === undefined) result.maxItems = MAX_ITEMS;
  return result;
}

function hardenValue(value: unknown, path: string, report: HardenReport, key: string): unknown {
  return isPlainObject(value) ? harden(value, `${path}/${escapePointer(key)}`, report) : value;
}
