// Birth order among siblings. Rule: whoever was ADDED to the system first is
// the elder — member ids increase with every new member, so lower id = older.
// Siblings share the same father (members.parent); members without a father
// fall back to sharing the same mother.
import type { Member } from "@/lib/models";

type M = Pick<Member, "id" | "parent" | "gender"> & { parents?: number[] };

const byAge = (a: M, b: M) => a.id - b.id;

/** The parent whose children define this member's sibling group. */
function groupParent(member: M): { key: "father" | "mother"; id: number } | null {
  if (member.parent != null) return { key: "father", id: member.parent };
  const mother = (member.parents ?? []).find((p) => p !== member.parent);
  return mother != null ? { key: "mother", id: mother } : null;
}

/** Children of a parent, eldest first (by the order they were added). */
export function childrenInOrder<T extends M>(parentId: number, all: readonly T[]): T[] {
  const byFather = all.filter((m) => m.parent === parentId);
  const kids = byFather.length
    ? byFather
    : all.filter((m) => m.parent == null && (m.parents ?? []).includes(parentId));
  return [...kids].sort(byAge);
}

/** All siblings including the member, eldest first. Empty without a parent. */
export function siblingGroup<T extends M>(member: T, all: readonly T[]): T[] {
  const g = groupParent(member);
  if (!g) return [];
  const group =
    g.key === "father"
      ? all.filter((m) => m.parent === g.id)
      : all.filter((m) => m.parent == null && (m.parents ?? []).includes(g.id));
  if (!group.some((m) => m.id === member.id)) group.push(member);
  return [...group].sort(byAge);
}

/** 1-based position among siblings ("ລູກຜູ້ທີ 2 ຈາກ 4 ຄົນ"), or null without a parent. */
export function birthOrder(
  member: M,
  all: readonly M[],
): { position: number; total: number } | null {
  const group = siblingGroup(member, all);
  if (!group.length) return null;
  return { position: group.findIndex((m) => m.id === member.id) + 1, total: group.length };
}

export interface RankedSibling<T> {
  member: T;
  /** Position among all the parent's children (ລູກຜູ້ທີ N). */
  birth: number;
  /** Position within its own group: older ones counted from the eldest,
   *  younger ones counted from the one right after this member. */
  rank: number;
}

/** Older siblings (eldest first) and younger siblings (next-born first). */
export function splitSiblings<T extends M>(
  member: T,
  all: readonly T[],
): { older: RankedSibling<T>[]; younger: RankedSibling<T>[] } {
  const group = siblingGroup(member, all);
  const me = group.findIndex((m) => m.id === member.id);
  const older = group
    .slice(0, Math.max(0, me))
    .map((m, i) => ({ member: m, birth: i + 1, rank: i + 1 }));
  const younger = group
    .slice(me + 1)
    .map((m, i) => ({ member: m, birth: me + 2 + i, rank: i + 1 }));
  return { older, younger };
}

/** "ອ້າຍ" / "ເອື້ອຍ" for an older sibling, "ນ້ອງຊາຍ" / "ນ້ອງສາວ" for a younger one. */
export function siblingWord(sibling: Pick<M, "gender">, older: boolean): string {
  if (older) return sibling.gender === "F" ? "ເອື້ອຍ" : "ອ້າຍ";
  return sibling.gender === "F" ? "ນ້ອງສາວ" : "ນ້ອງຊາຍ";
}
