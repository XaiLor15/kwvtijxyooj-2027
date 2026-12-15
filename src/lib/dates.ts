// Lao date labels shared by the Activities and News pages.
// Dates are "YYYY-MM-DD" calendar days; comparisons use local midnight.

export const LAO_MONTHS = [
  "ມັງກອນ",
  "ກຸມພາ",
  "ມີນາ",
  "ເມສາ",
  "ພຶດສະພາ",
  "ມິຖຸນາ",
  "ກໍລະກົດ",
  "ສິງຫາ",
  "ກັນຍາ",
  "ຕຸລາ",
  "ພະຈິກ",
  "ທັນວາ",
];
export const LAO_WEEKDAYS = ["ອາທິດ", "ຈັນ", "ອັງຄານ", "ພຸດ", "ພະຫັດ", "ສຸກ", "ເສົາ"];

/** Local Date for a "YYYY-MM-DD…" string, or null. */
export function parseDay(value: string | null | undefined): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value ?? ""));
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "ວັນສຸກ 19 ສິງຫາ 2026" (weekday optional). */
export function formatLaoDate(value: string | null | undefined, withWeekday = true): string {
  const d = parseDay(value);
  if (!d) return value || "—";
  const base = `${d.getDate()} ${LAO_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  return withWeekday ? `ວັນ${LAO_WEEKDAYS[d.getDay()]} ${base}` : base;
}

/** "ສິງຫາ 2026" — for grouping by month. */
export function laoMonthYear(value: string | null | undefined): string {
  const d = parseDay(value);
  return d ? `${LAO_MONTHS[d.getMonth()]} ${d.getFullYear()}` : "ບໍ່ມີວັນທີ";
}

/** Whole days from today to the date (negative = in the past). */
export function daysFromToday(value: string | null | undefined, now = new Date()): number | null {
  const d = parseDay(value);
  if (!d) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((d.getTime() - today.getTime()) / 86_400_000);
}

/** "ມື້ນີ້", "ມື້ອື່ນ", "ອີກ 5 ມື້", "ມື້ວານ", "3 ອາທິດກ່ອນ", "2 ເດືອນກ່ອນ"… */
export function relativeDay(value: string | null | undefined, now = new Date()): string {
  const n = daysFromToday(value, now);
  if (n == null) return "";
  if (n === 0) return "ມື້ນີ້";
  if (n === 1) return "ມື້ອື່ນ";
  if (n === -1) return "ມື້ວານ";
  const abs = Math.abs(n);
  const span =
    abs < 14
      ? `${abs} ມື້`
      : abs < 60
        ? `${Math.round(abs / 7)} ອາທິດ`
        : abs < 730
          ? `${Math.round(abs / 30)} ເດືອນ`
          : `${Math.round(abs / 365)} ປີ`;
  return n > 0 ? `ອີກ ${span}` : `${span}ກ່ອນ`;
}

/** "20/11/2026" */
export function dmy(value: string | null | undefined): string {
  const d = parseDay(value);
  if (!d) return value || "—";
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

/** "20/11" */
export function dm(value: string | null | undefined): string {
  return dmy(value).slice(0, 5);
}
