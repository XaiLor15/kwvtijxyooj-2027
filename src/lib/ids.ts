// Collision-safe text IDs for tables whose primary key is generated in the
// browser (transactions, fund_members). Format: PREFIX-YYYYMMDD-XXXXXXXXXX
// (10 random base-36 chars ≈ 3.6e15 values per day).
export function newId(prefix: string): string {
  const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const bytes = new Uint8Array(10);
  globalThis.crypto.getRandomValues(bytes);
  const rand = Array.from(bytes, (b) => (b % 36).toString(36))
    .join("")
    .toUpperCase();
  return `${prefix}-${day}-${rand}`;
}
