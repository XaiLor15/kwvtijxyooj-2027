import { createFileRoute } from "@tanstack/react-router";
import { SearchInput } from "@/components/search-input";
import { matchesSearchTokens, memberCodes } from "@/lib/search";
import { PortalHeading } from "@/components/portal/portal-section";
import { useMemo, useState } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDashed,
  Clock,
  Download,
  Printer,
  Search,
  TrendingUp,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { PageContainer, PageHeader, SectionCard, EmptyState } from "@/components/enterprise";
import { FinanceUnavailable } from "@/components/finance/finance-locked";
import { useMembers } from "@/lib/members-data";
import { useFinanceReadState, useTransactions } from "@/lib/treasury-store";
import { useEvents } from "@/lib/events-store";
import { useFundMembers } from "@/lib/fund-members-store";
import { usePermissions } from "@/lib/permissions";
import {
  activityParticipantStats,
  STATUS_META,
  type EventDonation,
  type PaymentStatus,
} from "@/lib/fund-finance";
import { downloadCsv } from "@/lib/csv";
import { formatKip, percent } from "@/lib/money";
import type { Member } from "@/lib/models";

export const Route = createFileRoute("/donation-tracking")({
  head: () => ({
    meta: [
      { title: "ຕິດຕາມການບໍລິຈາກ — ລະບົບຄຸ້ມຄອງຕະກູນ" },
      {
        name: "description",
        content: "ຕິດຕາມສະຖານະຈ່າຍແລ້ວ / ຍັງບໍ່ຈ່າຍ / ຄ້າງຈ່າຍ ຂອງທຸກກິດຈະກຳ",
      },
    ],
  }),
  component: DonationTrackingPage,
});

const ALL = "__ALL__";
type Status = Exclude<PaymentStatus, "none">;
const STATUSES: Status[] = ["paid", "partial", "pending", "overdue"];

// One colour per status, used by badges, bars and chips alike.
const STATUS_STYLE: Record<Status, { bar: string; badge: string; Icon: typeof Clock }> = {
  paid: { bar: "bg-success", badge: "bg-success-subtle text-success", Icon: CheckCircle2 },
  partial: { bar: "bg-info", badge: "bg-info-subtle text-info", Icon: CircleDashed },
  pending: {
    bar: "bg-warning",
    badge: "bg-warning-subtle text-warning-foreground",
    Icon: Clock,
  },
  overdue: {
    bar: "bg-destructive",
    badge: "bg-destructive-subtle text-destructive",
    Icon: AlertCircle,
  },
};
// Who needs attention first.
const STATUS_ORDER: Record<PaymentStatus, number> = {
  overdue: 0,
  partial: 1,
  pending: 2,
  paid: 3,
  none: 4,
};

const code = (id: number) => `M${String(id).padStart(4, "0")}`;

function DonationStatus({ status }: { status: PaymentStatus }) {
  if (status === "none") return <span className="text-xs text-muted-foreground">—</span>;
  const s = STATUS_STYLE[status];
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${s.badge}`}
    >
      <s.Icon className="h-3 w-3" /> {STATUS_META[status].label}
    </span>
  );
}

type Counts = Record<Status, number>;

/** Stacked bar of how many people are in each status, with a legend. */
function StatusBar({ counts, showLegend = true }: { counts: Counts; showLegend?: boolean }) {
  const total = STATUSES.reduce((s, k) => s + counts[k], 0);
  return (
    <div className="space-y-2">
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted" aria-hidden>
        {STATUSES.map((k) =>
          counts[k] ? (
            <div
              key={k}
              className={STATUS_STYLE[k].bar}
              style={{ width: `${(counts[k] / total) * 100}%` }}
            />
          ) : null,
        )}
      </div>
      {showLegend && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {STATUSES.map((k) => (
            <span key={k} className="inline-flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${STATUS_STYLE[k].bar}`} />
              {STATUS_META[k].label}
              <span className="font-semibold tabular-nums text-foreground">{counts[k]}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** Amount progress: collected out of expected. */
function AmountProgress({ collected, expected }: { collected: number; expected: number }) {
  const pct = percent(collected, expected);
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="text-muted-foreground">
          ເກັບໄດ້{" "}
          <span className="font-semibold text-foreground tabular-nums">{formatKip(collected)}</span>{" "}
          ຈາກ <span className="tabular-nums">{formatKip(expected)}</span>
        </span>
        <span className="font-semibold tabular-nums text-primary">{pct}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-all"
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>
    </div>
  );
}

interface Row {
  member: Member;
  donation: EventDonation | null;
  status: PaymentStatus;
  expected: number;
}

const owed = (r: Pick<Row, "expected" | "donation">) =>
  Math.max(0, r.expected - (r.donation?.amount || 0));

function matches(r: Row, q: string, statusFilter: string) {
  if (statusFilter !== ALL && r.status !== statusFilter) return false;
  if (!q) return true;
  return matchesSearchTokens(
    q,
    r.member.name,
    r.member.nickname,
    code(r.member.id),
    ...memberCodes(r.member.id),
  );
}

function DonationTrackingPage() {
  const perms = usePermissions();
  const finState = useFinanceReadState();
  const canRead = finState === "ok";
  const members = useMembers();
  const transactions = useTransactions();
  const events = useEvents();
  const fundMembers = useFundMembers();

  const [search, setSearch] = useState("");
  const [eventId, setEventId] = useState(ALL);
  const [statusFilter, setStatusFilter] = useState<string>(ALL);
  const [tab, setTab] = useState("byActivity");
  const [openEvents, setOpenEvents] = useState<Set<number> | null>(null);
  const [openMembers, setOpenMembers] = useState<Set<number>>(new Set());

  const activeFund = useMemo(() => fundMembers.filter((f) => f.status === "active"), [fundMembers]);
  const membersById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  // Only activities that ask for money count toward collection progress.
  const activityViews = useMemo(() => {
    const list = eventId === ALL ? events : events.filter((e) => e.id === Number(eventId));
    return list
      .map((ev) => ({
        event: ev,
        ...activityParticipantStats({
          event: ev,
          activeFundMembers: activeFund,
          membersById,
          transactions,
          ignoreJoinDate: true,
        }),
      }))
      .sort((a, b) => String(b.event.date || "").localeCompare(String(a.event.date || "")));
  }, [events, eventId, activeFund, membersById, transactions]);

  const totals = useMemo(() => {
    const counts: Counts = { paid: 0, partial: 0, pending: 0, overdue: 0 };
    let collected = 0;
    let expected = 0;
    for (const v of activityViews) {
      counts.paid += v.paid;
      counts.partial += v.partial;
      counts.pending += v.pending;
      counts.overdue += v.overdue;
      collected += v.collected;
      expected += v.expectedTotal;
    }
    const owedOverdue = activityViews.reduce(
      (s, v) => s + v.rows.filter((r) => r.status === "overdue").reduce((a, r) => a + owed(r), 0),
      0,
    );
    return {
      counts,
      collected,
      expected,
      remaining: Math.max(0, expected - collected),
      owedOverdue,
      billed: activityViews.filter((v) => v.perMember > 0).length,
    };
  }, [activityViews]);

  const q = search.trim().toLowerCase();

  // Per member, across the selected activities.
  const memberSummaries = useMemo(() => {
    const byMember = new Map<
      number,
      {
        member: Member;
        expected: number;
        paid: number;
        items: (Row & { eventTitle: string; eventDate: string; eventId: number })[];
      }
    >();
    for (const v of activityViews) {
      for (const r of v.rows as Row[]) {
        const cur = byMember.get(r.member.id) ?? {
          member: r.member,
          expected: 0,
          paid: 0,
          items: [],
        };
        cur.expected += r.expected;
        cur.paid += r.donation?.amount || 0;
        cur.items.push({
          ...r,
          eventTitle: v.event.title,
          eventDate: v.event.date,
          eventId: v.event.id,
        });
        byMember.set(r.member.id, cur);
      }
    }
    return [...byMember.values()]
      .map((s) => {
        const worst = s.items.reduce<PaymentStatus>(
          (w, i) => (STATUS_ORDER[i.status] < STATUS_ORDER[w] ? i.status : w),
          "none",
        );
        return { ...s, owed: Math.max(0, s.expected - s.paid), worst };
      })
      .filter(
        (s) =>
          (statusFilter === ALL || s.items.some((i) => i.status === statusFilter)) &&
          matchesSearchTokens(
            q,
            s.member.name,
            s.member.nickname,
            code(s.member.id),
            ...memberCodes(s.member.id),
          ),
      )
      .sort((a, b) => b.owed - a.owed || a.member.name.localeCompare(b.member.name));
  }, [activityViews, statusFilter, q]);

  const doExport = () => {
    const rows = [];
    for (const v of activityViews)
      for (const r of v.rows as Row[]) {
        if (!matches(r, q, statusFilter)) continue;
        rows.push({
          ກິດຈະກຳ: v.event.title,
          ວັນທີ: v.event.date,
          ລະຫັດ: code(r.member.id),
          ຊື່: r.member.name,
          ຊື່ຫຍໍ້: r.member.nickname || "",
          ຕ້ອງຈ່າຍ: r.expected,
          ຈ່າຍແລ້ວ: r.donation?.amount || 0,
          ຍັງຂາດ: owed(r),
          ຈຳນວນຄັ້ງ: r.donation?.count || 0,
          ວັນຈ່າຍລ່າສຸດ: r.donation?.date || "",
          ຈ່າຍຜ່ານ: r.donation?.method || "",
          ໃບຮັບ: r.donation?.id || "",
          ສະຖານະ: STATUS_META[r.status]?.label,
        });
      }
    downloadCsv("donation-tracking.csv", rows);
  };

  const isEventOpen = (id: number, index: number) =>
    openEvents ? openEvents.has(id) : index === 0 || activityViews.length <= 2;
  const toggleEvent = (id: number, index: number) =>
    setOpenEvents((prev) => {
      const base =
        prev ??
        new Set(activityViews.filter((v, i) => isEventOpen(v.event.id, i)).map((v) => v.event.id));
      const next = new Set(base);
      if (isEventOpen(id, index)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleMember = (id: number) =>
    setOpenMembers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const header = (
    <PageHeader
      icon={<TrendingUp className="h-5 w-5" />}
      title="ຕິດຕາມການບໍລິຈາກ"
      description="ໃຜຈ່າຍແລ້ວ, ຈ່າຍບາງສ່ວນ ຫຼື ຍັງຄ້າງ ໃນແຕ່ລະກິດຈະກຳຂອງກອງທຶນ"
      actions={
        canRead ? (
          <>
            <Button variant="outline" size="sm" onClick={doExport}>
              <Download className="h-4 w-4 mr-1" /> ດາວໂຫຼດ CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4 mr-1" /> ພິມ
            </Button>
          </>
        ) : undefined
      }
    />
  );

  if (!canRead) {
    return (
      <PageContainer className="space-y-4">
        {header}
        <FinanceUnavailable state={finState} />
      </PageContainer>
    );
  }

  const memberCount = activeFund.filter((f) => membersById.has(f.memberId)).length;

  return (
    <PageContainer className="space-y-4">
      {header}

      {/* ── Overview ── */}
      <div className="grid gap-3 lg:grid-cols-3">
        <SectionCard className="lg:col-span-2" bodyClassName="p-4 sm:p-5 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs text-muted-foreground">
                {eventId === ALL ? `ລວມທຸກກິດຈະກຳ (${totals.billed})` : activityViews[0]?.event.title}
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
                {formatKip(totals.collected)}
                <span className="ml-2 text-sm font-normal text-muted-foreground">
                  / {formatKip(totals.expected)}
                </span>
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">ຍັງຂາດ</p>
              <p
                className={`mt-1 text-lg font-semibold tabular-nums ${totals.remaining ? "text-destructive" : "text-success"}`}
              >
                {totals.remaining ? formatKip(totals.remaining) : "ຄົບແລ້ວ"}
              </p>
            </div>
          </div>
          <AmountProgress collected={totals.collected} expected={totals.expected} />
          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">ສະຖານະ (ຄົນ × ກິດຈະກຳ)</p>
            <StatusBar counts={totals.counts} />
          </div>
        </SectionCard>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
          <SectionCard bodyClassName="p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-subtle text-primary">
                <Users className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xl font-semibold tabular-nums">{memberCount} ຄົນ</p>
                <p className="text-xs text-muted-foreground">ສະມາຊິກກອງທຶນ</p>
              </div>
            </div>
          </SectionCard>
          <SectionCard bodyClassName="p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-destructive-subtle text-destructive">
                <AlertCircle className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xl font-semibold tabular-nums">{totals.counts.overdue} ລາຍການ</p>
                <p className="text-xs text-muted-foreground truncate">
                  ຄ້າງຈ່າຍ · {formatKip(totals.owedOverdue)}
                </p>
              </div>
            </div>
          </SectionCard>
        </div>
      </div>

      {/* ── Filters ── */}
      <SectionCard bodyClassName="p-3 space-y-3">
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="ຄົ້ນຫາຊື່ ຫຼື ລະຫັດ (M0001)..."
            aria-label="ຄົ້ນຫາຊື່ສະມາຊິກ"
          />
          <Select value={String(eventId)} onValueChange={(v) => setEventId(v)}>
            <SelectTrigger aria-label="ເລືອກກິດຈະກຳ">
              <Calendar className="h-4 w-4 mr-1" />
              <SelectValue placeholder="ທຸກກິດຈະກຳ" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>ທຸກກິດຈະກຳ</SelectItem>
              {events.map((e) => (
                <SelectItem key={e.id} value={String(e.id)}>
                  {e.title} {e.date && `— ${e.date}`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="ກັ່ນຕອງສະຖານະ">
          {[ALL, ...STATUSES].map((s) => {
            const active = statusFilter === s;
            const n =
              s === ALL
                ? STATUSES.reduce((a, k) => a + totals.counts[k], 0)
                : totals.counts[s as Status];
            return (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors ${
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-muted"
                }`}
              >
                {s !== ALL && (
                  <span className={`h-2 w-2 rounded-full ${STATUS_STYLE[s as Status].bar}`} />
                )}
                {s === ALL ? "ທັງໝົດ" : STATUS_META[s as Status].label}
                <span className="tabular-nums opacity-80">{n}</span>
              </button>
            );
          })}
        </div>
      </SectionCard>

      <PortalHeading flush title="ລາຍລະອຽດການຈ່າຍ" />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="byActivity">
            <Calendar className="h-4 w-4 mr-1" /> ຕາມກິດຈະກຳ
          </TabsTrigger>
          <TabsTrigger value="byMember">
            <Users className="h-4 w-4 mr-1" /> ຕາມສະມາຊິກ
          </TabsTrigger>
        </TabsList>

        {/* ── By activity ── */}
        <TabsContent value="byActivity" className="space-y-3">
          {activityViews.length === 0 ? (
            <EmptyState
              icon={<Calendar className="h-6 w-6" />}
              title="ບໍ່ພົບກິດຈະກຳ"
              description="ຍັງບໍ່ມີກິດຈະກຳໃນລະບົບ ຫຼື ບໍ່ກົງກັບຕົວກອງ"
            />
          ) : (
            activityViews.map((v, index) => {
              const rows = (v.rows as Row[])
                .filter((r) => matches(r, q, statusFilter))
                .sort(
                  (a, b) =>
                    STATUS_ORDER[a.status] - STATUS_ORDER[b.status] ||
                    a.member.name.localeCompare(b.member.name),
                );
              const open = isEventOpen(v.event.id, index);
              const counts: Counts = {
                paid: v.paid,
                partial: v.partial,
                pending: v.pending,
                overdue: v.overdue,
              };
              return (
                <SectionCard key={v.event.id} bodyClassName="p-0">
                  <button
                    type="button"
                    onClick={() => toggleEvent(v.event.id, index)}
                    aria-expanded={open}
                    className="flex w-full flex-col gap-3 p-4 text-left hover:bg-muted/40 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-2">
                      {open ? (
                        <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                      ) : (
                        <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{v.event.title}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {v.event.date || "ບໍ່ມີວັນທີ"} ·{" "}
                          {v.perMember > 0
                            ? `${formatKip(v.perMember)} / ຄົນ · ${v.memberCount} ຄົນ`
                            : "ບໍ່ໄດ້ກຳນົດຈຳນວນຕໍ່ຄົນ"}
                        </p>
                      </div>
                    </div>
                    <div className="w-full space-y-2 sm:w-72">
                      <AmountProgress collected={v.collected} expected={v.expectedTotal} />
                      <StatusBar counts={counts} showLegend={false} />
                    </div>
                  </button>

                  {open && (
                    <div className="border-t border-border/70">
                      {rows.length === 0 ? (
                        <p className="py-6 text-center text-sm text-muted-foreground">
                          ບໍ່ມີສະມາຊິກທີ່ຢູ່ໃນເງື່ອນໄຂ
                        </p>
                      ) : (
                        <>
                          <table className="hidden w-full text-sm md:table">
                            <thead className="bg-muted/40 text-xs text-muted-foreground">
                              <tr>
                                <th className="px-4 py-2 text-left font-medium">ສະມາຊິກ</th>
                                <th className="px-4 py-2 text-right font-medium">ຕ້ອງຈ່າຍ</th>
                                <th className="px-4 py-2 text-right font-medium">ຈ່າຍແລ້ວ</th>
                                <th className="px-4 py-2 text-right font-medium">ຍັງຂາດ</th>
                                <th className="px-4 py-2 text-left font-medium">ຈ່າຍລ່າສຸດ</th>
                                <th className="px-4 py-2 text-left font-medium">ສະຖານະ</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border/60">
                              {rows.map((r) => (
                                <tr key={r.member.id}>
                                  <td className="px-4 py-2.5">
                                    <div className="font-medium">{r.member.name}</div>
                                    <div className="text-xs text-muted-foreground">
                                      {code(r.member.id)}
                                      {r.member.nickname ? ` · ${r.member.nickname}` : ""}
                                    </div>
                                  </td>
                                  <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                                    {formatKip(r.expected)}
                                  </td>
                                  <td className="px-4 py-2.5 text-right font-semibold tabular-nums">
                                    {r.donation ? formatKip(r.donation.amount) : "—"}
                                    {r.donation && r.donation.count > 1 && (
                                      <div className="text-[11px] font-normal text-muted-foreground">
                                        {r.donation.count} ງວດ
                                      </div>
                                    )}
                                  </td>
                                  <td
                                    className={`px-4 py-2.5 text-right tabular-nums ${owed(r) ? "text-destructive" : "text-muted-foreground"}`}
                                  >
                                    {owed(r) ? formatKip(owed(r)) : "—"}
                                  </td>
                                  <td className="px-4 py-2.5 text-xs text-muted-foreground">
                                    {r.donation ? (
                                      <>
                                        {r.donation.date}
                                        {r.donation.method ? ` · ${r.donation.method}` : ""}
                                        <div className="font-mono text-[10px]">{r.donation.id}</div>
                                      </>
                                    ) : (
                                      "—"
                                    )}
                                  </td>
                                  <td className="px-4 py-2.5">
                                    <DonationStatus status={r.status} />
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>

                          <ul className="divide-y divide-border/60 md:hidden">
                            {rows.map((r) => (
                              <li key={r.member.id} className="flex items-center gap-3 p-3">
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-medium">{r.member.name}</p>
                                  <p className="text-xs text-muted-foreground tabular-nums">
                                    {r.donation
                                      ? `ຈ່າຍ ${formatKip(r.donation.amount)} · ${r.donation.date}`
                                      : `ຕ້ອງຈ່າຍ ${formatKip(r.expected)}`}
                                    {owed(r) && r.donation ? ` · ຂາດ ${formatKip(owed(r))}` : ""}
                                  </p>
                                </div>
                                <DonationStatus status={r.status} />
                              </li>
                            ))}
                          </ul>
                        </>
                      )}
                    </div>
                  )}
                </SectionCard>
              );
            })
          )}
        </TabsContent>

        {/* ── By member: one row per person, totals across activities ── */}
        <TabsContent value="byMember">
          <SectionCard bodyClassName="p-0">
            {memberSummaries.length === 0 ? (
              <EmptyState
                icon={<Search className="h-6 w-6" />}
                title="ບໍ່ພົບຂໍ້ມູນຕາມຕົວກອງ"
                description="ລອງປັບຄຳຄົ້ນຫາ ຫຼື ຕົວກອງສະຖານະ"
                className="border-0"
              />
            ) : (
              <ul className="divide-y divide-border/60">
                {memberSummaries.map((s) => {
                  const open = openMembers.has(s.member.id);
                  const pct = percent(s.paid, s.expected);
                  return (
                    <li key={s.member.id}>
                      <button
                        type="button"
                        onClick={() => toggleMember(s.member.id)}
                        aria-expanded={open}
                        className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/40"
                      >
                        {open ? (
                          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{s.member.name}</p>
                          <div className="mt-1 flex items-center gap-1" aria-hidden>
                            {s.items.map((i) => (
                              <span
                                key={i.eventId}
                                title={`${i.eventTitle}: ${STATUS_META[i.status].label}`}
                                className={`h-1.5 w-4 rounded-full ${i.status === "none" ? "bg-muted" : STATUS_STYLE[i.status as Status].bar}`}
                              />
                            ))}
                            <span className="ml-1 text-[11px] text-muted-foreground">
                              {code(s.member.id)} · ຈ່າຍຄົບ{" "}
                              {s.items.filter((i) => i.status === "paid").length}/{s.items.length}
                            </span>
                          </div>
                        </div>
                        <div className="hidden w-40 sm:block">
                          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${Math.min(100, pct)}%` }}
                            />
                          </div>
                          <p className="mt-1 text-right text-[11px] tabular-nums text-muted-foreground">
                            {formatKip(s.paid)} / {formatKip(s.expected)}
                          </p>
                        </div>
                        <div className="w-28 text-right">
                          <p
                            className={`text-sm font-semibold tabular-nums ${s.owed ? "text-destructive" : "text-success"}`}
                          >
                            {s.owed ? formatKip(s.owed) : "ຄົບແລ້ວ"}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {s.owed ? "ຍັງຂາດ" : formatKip(s.paid)}
                          </p>
                        </div>
                      </button>
                      {open && (
                        <ul className="space-y-1 bg-muted/30 px-4 py-2 pl-11">
                          {s.items.map((i) => (
                            <li
                              key={i.eventId}
                              className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 text-xs"
                            >
                              <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                                {i.eventTitle}
                                <span className="ml-1.5 font-normal text-muted-foreground">
                                  {i.eventDate}
                                </span>
                              </span>
                              <span className="tabular-nums text-muted-foreground">
                                {i.donation ? formatKip(i.donation.amount) : "0 ₭"} /{" "}
                                {formatKip(i.expected)}
                              </span>
                              <DonationStatus status={i.status} />
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </SectionCard>
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}
