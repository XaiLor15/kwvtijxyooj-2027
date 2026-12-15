// Part of the /leadership page (split out of src/routes/leadership.tsx).
import { Award, CheckCircle2, ScrollText, Users, type LucideIcon } from "lucide-react";

export const PALETTE = ["#2d6a4f", "#40916c", "#52b788", "#74c69d", "#95d5b2", "#b7e4c7"];

export function deriveInitials(name: string): string {
  const cleaned = name.replace(/^(ທ່ານ|ນາງ|ທ້າວ)\s+/g, "").trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  const pick = words
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
  return pick || name.slice(0, 2);
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Leader {
  id: number;
  memberId?: number;
  name: string;
  position: string;
  department: string;
  generation: string;
  lineage: string;
  status: "active" | "former" | "advisor";
  startYear: number;
  endYear?: number;
  phone: string;
  email: string;
  bio: string;
  achievements: string[];
  image: string;
  initials: string;
  color: string;
  // Columns from the leadership table (see person-store.ts)
  branch?: string;
  active?: boolean;
  displayOrder?: number;
  photo?: string | null;
  /** From the linked member record. */
  memberGen?: number;
  memberAge?: number;
  village?: string;
}

export interface OrgNode {
  id: number;
  name: string;
  position: string;
  initials: string;
  color: string;
  children?: OrgNode[];
}

// ─── Mock Data ────────────────────────────────────────────────────────────────

// Position hierarchy — order here defines seniority/rank across the clan
// leadership (index 0 = highest authority). Reused both to build mock
// leaders and to rank the list view by importance.
export const POSITIONS = [
  "ປະທານຕະກູນ",
  "ຮອງປະທານ",
  "ເລຂານຸການ",
  "ຄະນະກຳມະການການເງິນ",
  "ຫົວໜ້າພາກສ່ວນກິດຈະກຳ",
  "ຫົວໜ້າພາກສ່ວນວັດທະນາທຳ",
  "ຄະນະປະຊາສຳພັນ",
  "ຫົວໜ້າຄອບຄົວ",
];

export const POSITION_RANK: Record<string, number> = POSITIONS.reduce(
  (acc, pos, idx) => ({ ...acc, [pos]: idx }),
  {} as Record<string, number>,
);

// Priority/seniority rank for the list view: active leaders first (ordered
// by position hierarchy), then advisors, then former leaders. Lower = higher rank.
export function positionRank(position: string): number {
  const p = (position || "").trim();
  if (!p) return 50;
  if (p in POSITION_RANK) return POSITION_RANK[p];
  // Short forms ("ປະທານ" for "ປະທານຕະກູນ", "ການເງິນ" for the finance committee).
  const prefix = POSITIONS.findIndex((x) => x.startsWith(p) || p.startsWith(x));
  if (prefix >= 0) return prefix;
  const part = POSITIONS.findIndex((x) => x.includes(p));
  return part >= 0 ? part : 50;
}

export function rankLeader(l: Leader): number {
  const statusOrder = l.status === "active" ? 0 : l.status === "advisor" ? 1 : 2;
  // Ties keep the manual display order, then the id.
  return (
    statusOrder * 1_000_000 +
    positionRank(l.position) * 10_000 +
    (Number(l.displayOrder) || 0) * 10 +
    (l.id % 10)
  );
}

export const LEADER_SECTION_META: Record<Leader["status"], { label: string; Icon: LucideIcon }> = {
  active: { label: "ຄະນະບໍລິຫານ", Icon: Users },
  advisor: { label: "ທີ່ປຶກສາອາວຸໂສ", Icon: Award },
  former: { label: "ອະດີດຜູ້ນຳ", Icon: ScrollText },
};

export function computeLeadershipStats(leaders: Leader[]) {
  const total = leaders.length;
  const active = leaders.filter((l) => l.status === "active").length;
  const advisors = leaders.filter((l) => l.status === "advisor").length;
  const former = leaders.filter((l) => l.status === "former").length;
  const departments = new Set(leaders.map((l) => l.department).filter(Boolean)).size;
  return [
    {
      label: "ຄະນະນຳທັງໝົດ",
      value: String(total),
      desc: departments ? `${departments} ພາກສ່ວນ` : "ລາຍຊື່",
      Icon: Users,
    },
    { label: "ດຳລົງຕຳແໜ່ງ", value: String(active), desc: "ຄະນະບໍລິຫານປັດຈຸບັນ", Icon: CheckCircle2 },
    { label: "ທີ່ປຶກສາ", value: String(advisors), desc: "ອາວຸໂສທີ່ປຶກສາ", Icon: Award },
    { label: "ອະດີດຜູ້ນຳ", value: String(former), desc: "ຮຸ່ນກ່ອນ", Icon: ScrollText },
  ];
}

/** Term label, e.g. "2022 – ປັດຈຸບັນ" or "2015 – 2020"; empty when unknown. */
export function termLabel(l: Pick<Leader, "startYear" | "endYear" | "status">): string {
  const start = Number(l.startYear) || 0;
  const end = Number(l.endYear) || 0;
  if (!start && !end) return "";
  if (start && !end) return `${start} – ${l.status === "active" ? "ປັດຈຸບັນ" : "?"}`;
  return `${start || "?"} – ${end}`;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function statusMeta(status: Leader["status"]) {
  if (status === "active")
    return { label: "ກຳລັງດຳລົງຕຳແໜ່ງ", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" };
  if (status === "advisor")
    return { label: "ທີ່ປຶກສາ", cls: "bg-amber-50 text-amber-700 border-amber-200" };
  return { label: "ອະດີດ", cls: "bg-slate-100 text-slate-500 border-slate-200" };
}

// ─── Sub-components ───────────────────────────────────────────────────────────

export type NewLeader = Partial<Leader> & Record<string, unknown>;
