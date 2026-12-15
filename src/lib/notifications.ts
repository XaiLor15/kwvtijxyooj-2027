// Header notifications computed from real data (no stored state):
//   - birthdays of living members in the next `days` days
//   - events happening in the next `days` days
//   - income/expense recorded in the last `days` days (only if the user can see finance)

export interface NotificationItem {
  key: string;
  icon: string;
  title: string;
  detail: string;
  to: string;
  search?: Record<string, unknown>;
}

interface MemberLike {
  id: number;
  name: string;
  birthdate?: string | null;
  status?: string;
}
interface EventLike {
  id: number;
  title: string;
  date?: string | null;
  location?: string | null;
}
interface TxLike {
  id: string;
  date?: string | null;
  direction: string;
  amount: number;
  contributor?: string;
  description?: string;
}

const DAY = 24 * 60 * 60 * 1000;

function localDay(d: Date): number {
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
}

function parseDay(s: string | null | undefined): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s ?? ""));
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

/** Days until the next birthday (0 = today), or null. Feb 29 is celebrated on Feb 28 in other years. */
export function daysUntilBirthday(
  birthdate: string | null | undefined,
  today: Date = new Date(),
): number | null {
  const m = /^\d{4}-(\d{2})-(\d{2})/.exec(String(birthdate ?? ""));
  if (!m) return null;
  const month = Number(m[1]) - 1;
  const t = localDay(today);
  for (const year of [today.getFullYear(), today.getFullYear() + 1]) {
    const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    const day = month === 1 && Number(m[2]) === 29 && !leap ? 28 : Number(m[2]);
    const next = Date.UTC(year, month, day);
    if (next >= t) return Math.round((next - t) / DAY);
  }
  return null;
}

const fmtKip = (n: number) => new Intl.NumberFormat("en-US").format(Math.abs(n));

export function buildNotifications(
  {
    members,
    events,
    transactions,
    canSeeFinance,
  }: {
    members: MemberLike[];
    events: EventLike[];
    transactions: TxLike[];
    canSeeFinance: boolean;
  },
  today: Date = new Date(),
  days = 7,
): NotificationItem[] {
  const out: NotificationItem[] = [];
  const t = localDay(today);

  const birthdays = members
    .filter((m) => m.status !== "deceased")
    .map((m) => ({ m, inDays: daysUntilBirthday(m.birthdate, today) }))
    .filter((x): x is { m: MemberLike; inDays: number } => x.inDays != null && x.inDays <= days)
    .sort((a, b) => a.inDays - b.inDays);
  for (const { m, inDays } of birthdays.slice(0, 5)) {
    out.push({
      key: `bd-${m.id}`,
      icon: "🎂",
      title: `ວັນເກີດ ${m.name}`,
      detail: inDays === 0 ? "ມື້ນີ້" : inDays === 1 ? "ມື້ອື່ນ" : `ອີກ ${inDays} ມື້`,
      to: "/members",
      search: { member: m.id },
    });
  }

  const upcoming = events
    .map((e) => ({ e, day: parseDay(e.date) }))
    .filter(
      (x): x is { e: EventLike; day: number } =>
        x.day != null && x.day >= t && x.day - t <= days * DAY,
    )
    .sort((a, b) => a.day - b.day);
  for (const { e, day } of upcoming.slice(0, 5)) {
    const inDays = Math.round((day - t) / DAY);
    out.push({
      key: `ev-${e.id}`,
      icon: "📅",
      title: e.title,
      detail: `${inDays === 0 ? "ມື້ນີ້" : inDays === 1 ? "ມື້ອື່ນ" : `ອີກ ${inDays} ມື້`}${e.location ? ` — ${e.location}` : ""}`,
      to: "/activities",
    });
  }

  if (canSeeFinance) {
    const recent = transactions
      .map((x) => ({ x, day: parseDay(x.date) }))
      .filter(
        (r): r is { x: TxLike; day: number } =>
          r.day != null && r.day <= t && t - r.day <= days * DAY,
      )
      .sort((a, b) => b.day - a.day);
    for (const { x } of recent.slice(0, 3)) {
      const income = x.direction !== "expense";
      out.push({
        key: `tx-${x.id}`,
        icon: income ? "💰" : "🧾",
        title: income ? "ລາຍຮັບໃໝ່" : "ລາຍຈ່າຍໃໝ່",
        detail: `${x.contributor || x.description || ""} ₭ ${fmtKip(x.amount)}`.trim(),
        to: "/finance",
      });
    }
  }
  return out;
}
