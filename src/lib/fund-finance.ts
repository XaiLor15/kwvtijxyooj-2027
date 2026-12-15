// Derived financial helpers for fund members.
// Single source of truth: transactions (treasury-store) + events (events-store).
// Derived numbers are never stored.
import type { ClanEvent, FundMember, Member, Transaction } from "@/lib/models";

type TxLike = Pick<
  Transaction,
  "id" | "direction" | "amount" | "date" | "eventId" | "memberId" | "contributor"
> &
  Partial<Transaction>;
type MemberLike = Pick<Member, "id" | "name"> & { nickname?: string };
type EventLike = Pick<ClanEvent, "id" | "date"> &
  Partial<Pick<ClanEvent, "expectedPerMember" | "contributions" | "attendees">>;

// RULE (one definition used for every statistic):
// a fund contribution is any INCOME transaction credited to a member — linked
// by memberId, or (for older rows without one) by contributor name.
// Both income types in Finance ("ຄ່າທຳນຽມ" and "ບໍລິຈາກ") count.
// (Cascade-deleting a member's donations only removes rows linked by memberId.)
export function isDonation(t: Pick<Transaction, "direction"> | null | undefined): boolean {
  return !!t && t.direction === "income";
}

function norm(s: unknown): string {
  return String(s || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function txMatchesMember(t: TxLike, member: MemberLike | null | undefined): boolean {
  if (!member) return false;
  if (t.memberId != null) return t.memberId === member.id;
  const c = norm(t.contributor);
  if (!c) return false;
  return c === norm(member.name) || (!!member.nickname && c === norm(member.nickname));
}

export interface EventDonation extends TxLike {
  /** Sum of all installments. */
  amount: number;
  count: number;
  items: TxLike[];
}

/**
 * All of a member's contributions to one event, combined (installments are
 * summed). Latest payment's date/method/id are kept for display. Null when
 * nothing was paid.
 */
export function memberDonationForEvent(
  transactions: readonly TxLike[],
  member: MemberLike,
  eventId: number,
): EventDonation | null {
  const list = transactions.filter(
    (t) => isDonation(t) && t.eventId === eventId && txMatchesMember(t, member),
  );
  if (!list.length) return null;
  const latest = list.reduce((a, b) => (String(a.date) >= String(b.date) ? a : b));
  const amount = list.reduce((s, t) => s + Math.abs(Number(t.amount) || 0), 0);
  return { ...latest, amount, count: list.length, items: list };
}

/** Expected per member: event.expectedPerMember, else contributions/attendees, else 0. */
export function expectedPerMember(event: EventLike | null | undefined): number {
  if (!event) return 0;
  if (event.expectedPerMember && event.expectedPerMember > 0) return event.expectedPerMember;
  if (event.contributions && event.attendees)
    return Math.round(event.contributions / event.attendees);
  return 0;
}

// Calendar days (YYYY-MM-DD) so time zones cannot shift an event by a day.
function dayOf(value: string | number | null | undefined): string {
  if (!value) return "";
  if (typeof value === "number") return new Date(value).toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}
function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export type PaymentStatus = "paid" | "partial" | "pending" | "overdue" | "none";

/** none = not obligated (event before the member joined the fund). */
export function paymentStatus({
  event,
  donation,
  joinedAt,
  graceDays = 0,
  today = Date.now(),
  expected,
}: {
  event: EventLike | null | undefined;
  donation: Pick<EventDonation, "amount"> | null | undefined;
  joinedAt?: string | null;
  graceDays?: number;
  today?: number;
  expected?: number;
}): PaymentStatus {
  const eventDay = dayOf(event?.date);
  if (joinedAt && eventDay && eventDay < dayOf(joinedAt)) return "none";
  const due = expected ?? expectedPerMember(event);
  const paid = donation?.amount ?? 0;
  if (paid > 0 && (due <= 0 || paid >= due)) return "paid";
  if (paid > 0) return "partial";
  if (!eventDay) return "pending";
  return dayOf(today) > addDays(eventDay, graceDays) ? "overdue" : "pending";
}

export const STATUS_META: Record<PaymentStatus, { label: string; color: string; dot: string }> = {
  paid: { label: "ຈ່າຍແລ້ວ", color: "emerald", dot: "#22c55e" },
  partial: { label: "ຈ່າຍບາງສ່ວນ", color: "sky", dot: "#0ea5e9" },
  pending: { label: "ຍັງບໍ່ທັນຈ່າຍ", color: "amber", dot: "#f59e0b" },
  overdue: { label: "ຄ້າງຈ່າຍ", color: "rose", dot: "#ef4444" },
  none: { label: "ບໍ່ຢູ່ໃນເງື່ອນໄຂ", color: "slate", dot: "#94a3b8" },
};

export interface ParticipantRow<M extends MemberLike> {
  member: M;
  donation: EventDonation | null;
  status: PaymentStatus;
  expected: number;
}

/** Per-activity view: each active fund member with their payment status. */
export function activityParticipantStats<M extends MemberLike>({
  event,
  activeFundMembers,
  membersById,
  transactions,
  today = Date.now(),
  ignoreJoinDate = false,
}: {
  event: EventLike;
  activeFundMembers: readonly Pick<FundMember, "memberId" | "joinedAt">[];
  membersById: Map<number, M>;
  transactions: readonly TxLike[];
  today?: number;
  ignoreJoinDate?: boolean;
}) {
  const rows: ParticipantRow<M>[] = [];
  for (const fm of activeFundMembers) {
    const member = membersById.get(fm.memberId);
    if (!member) continue;
    if (!ignoreJoinDate && fm.joinedAt && event.date && dayOf(event.date) < dayOf(fm.joinedAt))
      continue;
    const donation = memberDonationForEvent(transactions, member, event.id);
    const status = paymentStatus({
      event,
      donation,
      joinedAt: ignoreJoinDate ? null : fm.joinedAt,
      today,
    });
    rows.push({ member, donation, status, expected: expectedPerMember(event) });
  }
  const count = (s: PaymentStatus) => rows.filter((r) => r.status === s).length;
  const collected = rows.reduce((s, r) => s + (r.donation?.amount || 0), 0);
  // Expected is always derived: fund member count × amount per person.
  const perMember = expectedPerMember(event);
  const memberCount = rows.length;
  const expectedTotal = memberCount * perMember;
  return {
    rows,
    paid: count("paid"),
    partial: count("partial"),
    pending: count("pending"),
    overdue: count("overdue"),
    collected,
    perMember,
    memberCount,
    expectedTotal,
    remaining: Math.max(0, expectedTotal - collected),
    amountRate: expectedTotal > 0 ? Math.round((collected / expectedTotal) * 100) : 0,
    rate: rows.length ? Math.round((count("paid") / rows.length) * 100) : 0,
  };
}
