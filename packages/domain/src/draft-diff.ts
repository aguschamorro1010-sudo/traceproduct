import { isEmptyValue, type PassportContent } from './template.js';

export interface FieldDifference {
  field: string;
  base: unknown;
  mine: unknown;
  theirs: unknown;
  /** Who moved away from the common base. `both` needs a decision. */
  changedBy: 'mine' | 'theirs' | 'both';
}

/** Key order does not matter: JSONB does not preserve it. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (typeof value === 'object' && value !== null) {
    return `{${Object.entries(value)
      .filter(([, item]) => item !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`)
      .join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

const same = (a: unknown, b: unknown) =>
  (isEmptyValue(a) && isEmptyValue(b)) || canonicalJson(a) === canonicalJson(b);

/** Three-way comparison used when saving a draft returns 409. */
export function diffDrafts(
  base: PassportContent,
  mine: PassportContent,
  theirs: PassportContent,
): FieldDifference[] {
  const keys = [...new Set([...Object.keys(base), ...Object.keys(mine), ...Object.keys(theirs)])];
  return keys.sort().flatMap((field) => {
    if (same(mine[field], theirs[field])) return [];
    const mineChanged = !same(base[field], mine[field]);
    const theirsChanged = !same(base[field], theirs[field]);
    return [
      {
        field,
        base: base[field],
        mine: mine[field],
        theirs: theirs[field],
        changedBy: mineChanged && theirsChanged ? 'both' : mineChanged ? 'mine' : 'theirs',
      } as const,
    ];
  });
}

export function mergeDrafts(
  theirs: PassportContent,
  mine: PassportContent,
  choices: Readonly<Record<string, 'mine' | 'theirs'>>,
): PassportContent {
  const chosen = Object.entries(choices).filter(([, choice]) => choice === 'mine');
  const merged = {
    ...theirs,
    ...Object.fromEntries(chosen.map(([field]) => [field, mine[field]])),
  };
  return Object.fromEntries(Object.entries(merged).filter(([, value]) => value !== undefined));
}
