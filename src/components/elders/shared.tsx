// Part of the /elders page (split out of src/routes/elders.tsx).
import { MAX_PLAUSIBLE_AGE } from "@/lib/lineage";
import { Cake, Flame, HeartPulse, Image, UserPlus, Users } from "lucide-react";

export const ELDER_PALETTE = [
  { color: "#1b4332", accentColor: "#2d6a4f" },
  { color: "#40916c", accentColor: "#52b788" },
  { color: "#52b788", accentColor: "#74c69d" },
  { color: "#2d6a4f", accentColor: "#40916c" },
];

export function deriveInitials(name: string): string {
  const cleaned = name.replace(/^(ທ່ານ\s+ນາງ|ທ່ານ|ນາງ|ທ້າວ)\s+/g, "").trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  const pick = words
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
  return pick || name.slice(0, 2);
}

// ─── Derive elders from MEMBERS (gen 1–3 = ancestors / elders) ────────────────

export const GEN_LABEL: Record<number, string> = {
  1: "Phaj 1",
  2: "Phaj 2",
  3: "Phaj 3",
};

// Priority/seniority rank for the list view: earlier generation first, and
// within the same generation the elder born earliest (most senior) first.
// Lower = higher rank (more senior).
export function rankElder(e: { generation: string; birthYear: number }): number {
  const m = /(\d+)/.exec(e.generation);
  const gen = m ? parseInt(m[1], 10) : 99;
  return gen * 10000 + (e.birthYear || 9999);
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Elder {
  id: number;
  memberId?: number;
  name: string;
  age?: number;
  birthYear: number;
  deathYear?: number;
  generation: string;
  lineage: string;
  gender: "male" | "female";
  status: "living" | "deceased" | "advisor";
  role: string;
  village: string;
  province: string;
  phone?: string;
  bio: string;
  contributions: string[];
  honors: string[];
  initials: string;
  color: string;
  accentColor: string;
  children: number;
  grandchildren: number;
  /** All generations below (from the family tree). */
  descendants?: number;
  image?: string | null;
  // Columns from the elders table (see person-store.ts)
  position?: string;
  photo?: string | null;
  active?: boolean;
  displayOrder?: number;
  district?: string;
  address?: string;
}

// ─── Mock Data ────────────────────────────────────────────────────────────────

// initialElders is computed reactively inside EldersPage via useMembers().

export function computeElderStats(eldersArr: Elder[]) {
  const total = eldersArr.length;
  const living = eldersArr.filter((e) => e.status === "living").length;
  const advisors = eldersArr.filter((e) => e.status === "advisor").length;
  const deceased = eldersArr.filter((e) => e.status === "deceased").length;
  const males = eldersArr.filter((e) => e.gender === "male").length;
  const females = eldersArr.filter((e) => e.gender === "female").length;
  // Ages of living elders only, ignoring impossible values (data errors).
  const ages = eldersArr
    .filter((e) => e.status !== "deceased" && typeof e.age === "number" && e.age > 0)
    .map((e) => e.age as number)
    .filter((a) => a <= MAX_PLAUSIBLE_AGE);
  const suspect = eldersArr.filter((e) => (e.age ?? 0) > MAX_PLAUSIBLE_AGE).length;
  const avg = ages.length ? Math.round(ages.reduce((a, b) => a + b, 0) / ages.length) : 0;
  return [
    {
      label: "ຜູ້ອາວຸໂສທັງໝົດ",
      value: String(total),
      Icon: Users,
      desc: `ຊາຍ ${males} · ຍິງ ${females}`,
    },
    {
      label: "ຍັງມີຊີວິດ",
      value: String(living + advisors),
      Icon: HeartPulse,
      desc: advisors ? `ໃນນັ້ນ ທີ່ປຶກສາ ${advisors}` : "ຄົນ",
    },
    { label: "ລ່ວງລັບ", value: String(deceased), Icon: Flame, desc: "ລະນຶກເຖິງ" },
    {
      label: "ອາຍຸສະເລ່ຍ",
      value: avg ? `${avg} ປີ` : "—",
      Icon: Cake,
      desc: ages.length
        ? `ສູງສຸດ ${Math.max(...ages)} ປີ${suspect ? ` · ${suspect} ຕ້ອງກວດ` : ""}`
        : suspect
          ? `${suspect} ຄົນອາຍຸຕ້ອງກວດ`
          : "ບໍ່ມີຂໍ້ມູນອາຍຸ",
    },
  ];
}

/** Elders grouped by their recorded role (real data only). */
export function groupByRole(eldersArr: Elder[]) {
  const groups = new Map<string, Elder[]>();
  for (const e of eldersArr) {
    const key = (e.role || "").trim() || "ບໍ່ໄດ້ລະບຸບົດບາດ";
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return [...groups.entries()].sort(
    (a, b) =>
      Number(a[0] === "ບໍ່ໄດ້ລະບຸບົດບາດ") - Number(b[0] === "ບໍ່ໄດ້ລະບຸບົດບາດ") || b[1].length - a[1].length,
  );
}

export const quickActions = [
  { Icon: UserPlus, label: "ເພີ່ມຜູ້ອາວຸໂສ" },

  { Icon: Image, label: "ອັບໂຫຼດຮູບອະດີດ" },
];

// ─── Sub-components ───────────────────────────────────────────────────────────
