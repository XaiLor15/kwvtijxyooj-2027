// Field-level diff used before writing to the database, so a save only sends
// what the user actually changed. null, undefined and "" count as the same
// "empty" value (forms turn missing values into "").

function isEmpty(v: unknown): boolean {
  return v === null || v === undefined || v === "";
}

function same(a: unknown, b: unknown): boolean {
  if (isEmpty(a) && isEmpty(b)) return true;
  if (typeof a === "object" || typeof b === "object")
    return JSON.stringify(a) === JSON.stringify(b);
  return a === b;
}

export function changedFields<T extends Record<string, unknown>>(
  before: T,
  after: T,
  ignore: readonly string[] = [],
): Partial<T> {
  const out: Partial<T> = {};
  for (const key of Object.keys(after)) {
    if (ignore.includes(key)) continue;
    if (!same(before[key], after[key])) (out as Record<string, unknown>)[key] = after[key];
  }
  return out;
}
