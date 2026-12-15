// Kip formatting shared by the finance pages.
const nf = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** Full amount, e.g. "1,250,000 ₭". `signed` adds "+" to positive values. */
export function formatKip(n: number | null | undefined, opts: { signed?: boolean } = {}): string {
  const v = Math.round(Number(n) || 0);
  const sign = v < 0 ? "−" : opts.signed && v > 0 ? "+" : "";
  return `${sign}${nf.format(Math.abs(v))} ₭`;
}

/** Short amount for tight spaces, e.g. "1.3M ₭", "250K ₭", "800 ₭". */
export function formatKipShort(n: number | null | undefined): string {
  const v = Math.round(Number(n) || 0);
  const abs = Math.abs(v);
  const sign = v < 0 ? "−" : "";
  if (abs >= 1_000_000) return `${sign}${+(abs / 1_000_000).toFixed(1)}M ₭`;
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}K ₭`;
  return `${sign}${abs} ₭`;
}

/** Whole percent of part/total, 0 when total is 0 (never NaN). */
export function percent(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}
