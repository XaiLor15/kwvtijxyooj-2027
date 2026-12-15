// Pure helpers for the members page: stats, labels, colours and tree search.
import type { Member } from "@/lib/models";
import { matchesSearchTokens } from "@/lib/utils";
import { Network, User, UserCheck, UserX, Users } from "lucide-react";

export function buildMemberStats(list: readonly Member[]) {
  const total = list.length;
  const alive = list.filter((m) => m.status === "alive").length;
  const deceased = total - alive;
  const males = list.filter((m) => m.gender === "M").length;
  const females = list.filter((m) => m.gender === "F").length;
  const families = new Set(list.map((m) => m.branch).filter(Boolean)).size;
  const generations = new Set(list.map((m) => m.gen)).size;
  return [
    { label: "ສະມາຊິກທັງໝົດ", value: total, hint: `${families} ກຸ່ມ`, Icon: Users },
    { label: "ຈຳນວນຄອບຄົວ", value: families, hint: `${generations} Phaj`, Icon: Network },
    { label: "ຜູ້ຊາຍ", value: males, hint: "ຄົນ", Icon: User },
    { label: "ຜູ້ຍິງ", value: females, hint: "ຄົນ", Icon: User },
    { label: "ຜູ້ມີຊີວິດ", value: alive, hint: "ຄົນ", Icon: UserCheck },
    { label: "ຜູ້ເສຍຊີວິດ", value: deceased, hint: "ຄົນ", Icon: UserX },
  ];
}
// ── Helpers ──────────────────────────────────────────────────────────────────
export const GEN_NAMES: Record<number, string> = {
  1: "Phaj 1",
  2: "Phaj 2",
  3: "Phaj 3",
  4: "Phaj 4",
  5: "Phaj 5",
  6: "Phaj 6",
};
export const genLabel = (g: number) => GEN_NAMES[g] ?? `Phaj ${g}`;

export const AVATAR_COLORS = [
  "bg-emerald-700",
  "bg-emerald-600",
  "bg-teal-700",
  "bg-teal-600",
  "bg-green-700",
  "bg-green-600",
  "bg-cyan-700",
  "bg-sky-700",
  "bg-slate-700",
  "bg-gray-700",
];
export const avatarColor = (id: number) => AVATAR_COLORS[id % AVATAR_COLORS.length];
export const initials = (name: string) =>
  name
    .split(" ")
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

// ── Lineage Path ──────────────────────────────────────────────────────────────
export const shortName = (name: string) =>
  name
    .replace(/^(ທ້າວ|ນາງ|ທ່ານ)\s+/, "")
    .split(" ")
    .slice(0, 2)
    .join(" ");

// ── Tree search helpers ───────────────────────────────────────────────────────
export function collectAncestorIds(member: Member, allMembers: readonly Member[]): Set<number> {
  const ids = new Set<number>();
  let current: Member | undefined = member;
  // Walk up father by father; stop at the root or on a cycle in bad data.
  while (current?.parent != null && !ids.has(current.parent) && current.parent !== member.id) {
    const parentId: number = current.parent;
    ids.add(parentId);
    current = allMembers.find((m) => m.id === parentId);
  }
  return ids;
}

export function getTreeSearchSets(query: string, allMembers: readonly Member[]) {
  const q = query.trim().toLowerCase();
  if (!q) {
    return {
      matchedIds: new Set<number>(),
      visibleIds: new Set(allMembers.map((m) => m.id)),
    };
  }
  const matchedIds = new Set<number>();
  for (const m of allMembers) {
    if (
      matchesSearchTokens(
        q,
        m.name,
        m.nickname,
        m.village,
        m.position,
        m.role,
        `m${String(m.id).padStart(4, "0")}`,
        String(m.id),
      )
    ) {
      matchedIds.add(m.id);
    }
  }
  const visibleIds = new Set(matchedIds);
  for (const id of matchedIds) {
    const m = allMembers.find((x) => x.id === id);
    if (m) for (const aid of collectAncestorIds(m, allMembers)) visibleIds.add(aid);
  }
  return { matchedIds, visibleIds };
}
