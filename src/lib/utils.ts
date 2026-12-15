import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Search helpers live in "@/lib/search"; re-exported for older imports.
export { normalizeSearchText, matchesSearchTokens } from "@/lib/search";

// ── Address helpers ─────────────────────────────────────────────────────────
// Users only type the bare names (e.g. "ໂນນສະຫວ່າງ"). The system prepends
// "ບ້ານ", "ເມືອງ", "ແຂວງ" when composing the address string for storage
// and display.
function stripPrefix(value: string, prefix: string) {
  const v = (value ?? "").trim();
  return v.startsWith(prefix) ? v.slice(prefix.length).trim() : v;
}

export function normalizeVillage(v: string) {
  return stripPrefix(v, "ບ້ານ");
}
export function normalizeDistrict(v: string) {
  return stripPrefix(v, "ເມືອງ");
}
export function normalizeProvince(v: string) {
  return stripPrefix(v, "ແຂວງ");
}

// ── Group (ກຸ່ມ) helpers ────────────────────────────────────────────────────
// Canonical group names. Any legacy spelling is folded into these two.
export const BRANCH_GROUP_1 = "Pog Txauj Tsim";
export const BRANCH_GROUP_2 = "Pog Liag Leej";
export const BRANCHES = [BRANCH_GROUP_1, BRANCH_GROUP_2];

export function normalizeBranch(v?: string | null): string {
  const s = (v ?? "").trim();
  if (!s) return "";
  const l = s.toLowerCase();
  if (l.includes("txauj") || l.includes("pog loj") || l.includes("ກຸ່ມທີ 1") || l.includes("ກຸ່ມ 1"))
    return BRANCH_GROUP_1;
  if (
    l.includes("liag") ||
    l.includes("liaj") ||
    l.includes("pog yau") ||
    l.includes("ກຸ່ມທີ 2") ||
    l.includes("ກຸ່ມ 2")
  )
    return BRANCH_GROUP_2;
  return s;
}

export function formatAddress(parts: { village?: string; district?: string; province?: string }) {
  const v = normalizeVillage(parts.village ?? "");
  const d = normalizeDistrict(parts.district ?? "");
  const p = normalizeProvince(parts.province ?? "");
  const segs: string[] = [];
  if (v && v !== "-") segs.push(`ບ້ານ${v}`);
  if (d && d !== "-") segs.push(`ເມືອງ${d}`);
  if (p && p !== "-") segs.push(`ແຂວງ${p}`);
  return segs.join(", ");
}

// Best-effort parse of an existing combined address back into its parts.
export function parseAddress(addr?: string): {
  village: string;
  district: string;
  province: string;
} {
  const out = { village: "", district: "", province: "" };
  if (!addr) return out;
  for (const raw of addr.split(",")) {
    const s = raw.trim();
    if (!s || s === "-") continue;
    if (s.startsWith("ບ້ານ")) out.village = s.slice(3).trim();
    else if (s.startsWith("ເມືອງ")) out.district = s.slice(4).trim();
    else if (s.startsWith("ແຂວງ")) out.province = s.slice(4).trim();
    else if (!out.village) out.village = s;
    else if (!out.district) out.district = s;
    else if (!out.province) out.province = s;
  }
  return out;
}

/**
 * Age in whole years from a YYYY-MM-DD birthdate (birthday this year counted
 * only once it has passed). Returns null for missing/invalid dates.
 */
export function ageFromBirthdate(
  birthdate: string | null | undefined,
  today: Date = new Date(),
): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(birthdate ?? ""));
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  let age = today.getFullYear() - y;
  if (today.getMonth() + 1 < mo || (today.getMonth() + 1 === mo && today.getDate() < d)) age -= 1;
  return age >= 0 && age < 150 ? age : null;
}

/** Free-form JSON extras (leader/elder `data`) are untyped: read them safely. */
export function textOf(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : typeof v === "number" ? String(v) : fallback;
}
export function stringList(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}
