// Family counts by father (members.parent), shared by the Elders and
// Leadership pages.
import type { Member } from "@/lib/models";

export interface FamilyCounts {
  children: number;
  grandchildren: number;
  /** Everyone below, all generations. */
  descendants: number;
}

export function familyCounts(members: readonly Member[]): Map<number, FamilyCounts> {
  const kids = new Map<number, number[]>();
  for (const m of members) {
    if (m.parent == null) continue;
    const list = kids.get(m.parent) ?? [];
    list.push(m.id);
    kids.set(m.parent, list);
  }
  const memo = new Map<number, number>();
  const below = (id: number, seen: Set<number>): number => {
    const hit = memo.get(id);
    if (hit != null) return hit;
    if (seen.has(id)) return 0; // cycle guard for bad data
    seen.add(id);
    let n = 0;
    for (const c of kids.get(id) ?? []) n += 1 + below(c, seen);
    memo.set(id, n);
    return n;
  };
  const out = new Map<number, FamilyCounts>();
  for (const m of members) {
    const direct = kids.get(m.id) ?? [];
    out.set(m.id, {
      children: direct.length,
      grandchildren: direct.reduce((s, c) => s + (kids.get(c)?.length ?? 0), 0),
      descendants: below(m.id, new Set()),
    });
  }
  return out;
}

/** Ages above this are almost certainly a data-entry error. */
export const MAX_PLAUSIBLE_AGE = 110;
