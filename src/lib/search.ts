// Shared search used by every search box in the app.
//
// What it forgives, so people find what they mean:
//  - upper/lower case, extra spaces, punctuation ("Nkaj-Zeb", "nkaj  zeb")
//  - word order ("Zeb Nkaj" finds "Nkaj Zeb"); every word must match somewhere
//  - Lao vowel and tone marks (ສົມ ≈ ສມ) and Latin accents (é ≈ e)
//  - Hmong (RPA) tone letters at the end of a word (Nkaj ≈ Nkag ≈ Nka)
//  - member codes with or without zeros (m12 ≈ m0012 ≈ 12)
//  - Lao digits (໑໒ ≈ 12)

type Field = string | number | null | undefined;

const LAO_MARKS = /[\u0EB1\u0EB4-\u0EBC\u0EC8-\u0ECD]/g;
const LATIN_MARKS = /[\u0300-\u036F]/g;
const INVISIBLE = /[\u200B-\u200D\u2060\uFEFF]/g;
const PUNCT = /[.,;:!?'"`~()[\]{}<>/\\|_\-\u2013\u2014+*=&^%$@]+/g;
const LAO_DIGITS = /[\u0ED0-\u0ED9]/g;

/** Lower-case, mark-free, single-spaced text used for matching. */
export function normalizeSearchText(v?: Field): string {
  return String(v ?? "")
    .normalize("NFKD")
    .replace(LATIN_MARKS, "")
    .normalize("NFC")
    .replace(INVISIBLE, "")
    .replace(LAO_DIGITS, (d) => String(d.charCodeAt(0) - 0x0ed0))
    .toLowerCase()
    .replace(LAO_MARKS, "")
    .replace(PUNCT, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Hmong RPA writes the tone as a final consonant (b j v s g m d) after a vowel.
const HMONG_TONE = /([aeiouw])[bjvsgmd]\b/g;
const toneless = (s: string) => s.replace(HMONG_TONE, "$1");

// "m0012" / "m12" → "m12": codes compare without leading zeros.
const CODE = /\bm0*(\d+)\b/g;
const codeless = (s: string) => s.replace(CODE, "m$1");

function prep(v: string) {
  const n = codeless(normalizeSearchText(v));
  return { exact: n, loose: toneless(n) };
}

function tokens(query: string) {
  const q = prep(query);
  return {
    exact: q.exact.split(" ").filter(Boolean),
    loose: q.loose.split(" ").filter(Boolean),
  };
}

/** True when every word of the query is found in the fields (any order). */
export function matchesSearchTokens(query: string, ...fields: Field[]): boolean {
  return searchScore(query, ...fields) > 0;
}

/**
 * Relevance of a record for the query; 0 means no match. The first field is
 * treated as the main one (usually the name): matches there rank higher.
 */
export function searchScore(query: string, ...fields: Field[]): number {
  const t = tokens(query);
  if (t.exact.length === 0) return 1;
  const main = prep(String(fields[0] ?? ""));
  const all = prep(fields.filter((f) => f != null && f !== "").join(" "));

  let score: number;
  if (t.exact.every((w) => all.exact.includes(w))) score = 40;
  else if (t.loose.every((w) => all.loose.includes(w))) score = 15;
  else return 0;

  const q = t.exact.join(" ");
  if (main.exact === q) score += 60;
  else if (main.exact.startsWith(q)) score += 45;
  else if (t.exact.every((w) => (" " + main.exact).includes(" " + w))) score += 30;
  else if (t.exact.every((w) => main.exact.includes(w))) score += 20;
  else if (t.loose.every((w) => main.loose.includes(w))) score += 10;
  return score;
}

/**
 * Filter and sort a list by relevance (best first). Ties keep the original
 * order. With an empty query the list is returned unchanged.
 */
export function searchList<T>(
  items: readonly T[],
  query: string,
  fields: (item: T) => Field[],
): T[] {
  if (!normalizeSearchText(query)) return [...items];
  return items
    .map((item, i) => ({ item, i, s: searchScore(query, ...fields(item)) }))
    .filter((r) => r.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((r) => r.item);
}

/** Filter only, keeping the original order (for tables with their own sort). */
export function filterList<T>(
  items: readonly T[],
  query: string,
  fields: (item: T) => Field[],
): T[] {
  if (!normalizeSearchText(query)) return [...items];
  return items.filter((item) => matchesSearchTokens(query, ...fields(item)));
}

/** cmdk `filter` prop: rank items by our search instead of its fuzzy match. */
export function commandFilter(value: string, search: string, keywords?: string[]): number {
  const s = searchScore(search, value, ...(keywords ?? []));
  return s > 0 ? s / 100 : 0;
}

/** Codes a member can be found by: "m0012", "12". */
export const memberCodes = (id: number) => [`m${String(id).padStart(4, "0")}`, String(id)];
