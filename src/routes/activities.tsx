import { useEffect, useState } from "react";
import { SearchInput } from "@/components/search-input";
import { matchesSearchTokens, memberCodes } from "@/lib/search";
import { PortalHeading } from "@/components/portal/portal-section";
import { EventCard } from "@/components/activities/event-card";
import { EventDetailModal } from "@/components/activities/event-detail-modal";
import { EventRow } from "@/components/activities/event-row";
import { EVENT_CATEGORIES, type EventCollection, EventStats } from "@/components/activities/shared";
import { CategoryIcon } from "@/components/activities/category-icon";
import { DateBlock } from "@/components/activities/date-block";
import { formatLaoDate, laoMonthYear, relativeDay } from "@/lib/dates";
import { activityParticipantStats } from "@/lib/fund-finance";
import { useFundMembers } from "@/lib/fund-members-store";
import { useMembers } from "@/lib/members-data";
import { SearchableMemberSelect } from "@/components/searchable-member-select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { getEventStatus } from "@/lib/events-data";
import { addEvent, deleteEvent, useEvents } from "@/lib/events-store";
import { getMemberById } from "@/lib/members-data";
import { useAllParticipants } from "@/lib/participants-store";
import { usePermissions } from "@/lib/permissions";
import { useFinanceReadState, useTransactions } from "@/lib/treasury-store";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Clock,
  LayoutGrid,
  List,
  MapPin,
  Plus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/activities")({
  validateSearch: (search: Record<string, unknown>): { action?: string; q?: string } => ({
    action: typeof search.action === "string" ? search.action : undefined,
    q: typeof search.q === "string" ? search.q : undefined,
  }),
  head: () => ({
    meta: [
      { title: "ກິດຈະກຳ — ລະບົບຄຸ້ມຄອງຕະກູນ" },
      { name: "description", content: "ກິດຈະກຳ — ລະບົບຄຸ້ມຄອງຂໍ້ມູນຕະກູນ" },
      { property: "og:title", content: "ກິດຈະກຳ — ລະບົບຄຸ້ມຄອງຕະກູນ" },
      { property: "og:description", content: "ກິດຈະກຳ — ລະບົບຄຸ້ມຄອງຂໍ້ມູນຕະກູນ" },
    ],
  }),
  component: ActivitiesPage,
});

// ── Shared data & reactive stores ───────────────────────────────────────────

// ── Main Component ──────────────────────────────────────────────────────────
function ActivitiesPage() {
  const { action: actionParam, q: qParam } = Route.useSearch();
  const navigate = useNavigate();
  const events = useEvents();
  const allTxns = useTransactions();
  const allParticipants = useAllParticipants();
  const [statusFilter, setStatusFilter] = useState<"all" | "upcoming" | "past">("all");
  const [catFilter, setCatFilter] = useState<string | null>(null);
  const [search, setSearch] = useState(qParam ?? "");
  // Opened from the global search: show that event.
  useEffect(() => {
    if (qParam != null) setSearch(qParam);
  }, [qParam]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  // ── Live per-event stats from stores (single pass) ────────────────────
  const statsByEvent = (() => {
    const map = new Map();
    for (const t of allTxns) {
      const id = t.eventId;
      if (id == null) continue;
      let s = map.get(id);
      if (!s) {
        s = { income: 0, expense: 0, donorKeys: new Set<string>() };
        map.set(id, s);
      }
      if (t.direction === "expense") s.expense += Math.abs(t.amount || 0);
      else {
        s.income += Math.abs(t.amount || 0);
        const key = t.memberId != null ? `m:${t.memberId}` : `n:${(t.contributor || "").trim()}`;
        if (key !== "n:") s.donorKeys.add(key);
      }
    }
    const getStats = (eventId: number): EventStats => {
      const s = map.get(eventId) ?? { income: 0, expense: 0, donorKeys: new Set<string>() };
      const participants = allParticipants?.[eventId] ?? [];
      const uniqueAttendees = new Set(participants).size;
      return {
        attendees: uniqueAttendees,
        donors: s.donorKeys.size,
        collected: s.income,
        spent: s.expense,
      };
    };
    return getStats;
  })();
  const perms = usePermissions();
  const canAddEvent = perms.canCreate("activities");
  const canDeleteEvent = perms.canDelete("activities");
  useEffect(() => {
    if (actionParam === "add" && canAddEvent) setShowAdd(true);
  }, [actionParam, canAddEvent]);
  const [calView, setCalView] = useState("grid");
  const emptyEventForm = {
    title: "",
    organizerId: "" as number | "",
    organizer: "",
    category: "ງານຕະກູນ",
    date: "",
    timeStart: "",
    timeEnd: "",
    location: "",
    expectedPerMember: "",
    description: "",
  };
  const [eventForm, setEventForm] = useState(emptyEventForm);
  const setEventField = (k: keyof typeof emptyEventForm, v: string) =>
    setEventForm((p) => ({ ...p, [k]: v }));

  async function handleCreateEvent() {
    if (!eventForm.title.trim()) {
      toast.error("ກະລຸນາປ້ອນຊື່ກິດຈະກຳ");
      return;
    }
    if (!eventForm.organizer.trim()) {
      toast.error("ກະລຸນາເລືອກຜູ້ຈັດງານ");
      return;
    }
    if (!eventForm.date) {
      toast.error("ກະລຸນາເລືອກວັນທີຈັດງານ");
      return;
    }
    if (!eventForm.timeStart || !eventForm.timeEnd) {
      toast.error("ກະລຸນາປ້ອນເວລາຈັດງານ");
      return;
    }
    if (!eventForm.location.trim()) {
      toast.error("ກະລຸນາປ້ອນສະຖານທີ່");
      return;
    }
    if (!Number(eventForm.expectedPerMember)) {
      toast.error("ກະລຸນາປ້ອນຈຳນວນເງິນຕໍ່ຄົນ");
      return;
    }
    const created = await addEvent({
      title: eventForm.title.trim(),
      organizer: eventForm.organizer.trim(),
      category: eventForm.category,
      date: eventForm.date,
      time: `${eventForm.timeStart} – ${eventForm.timeEnd}`,
      location: eventForm.location.trim(),
      expectedPerMember: Number(eventForm.expectedPerMember) || 0,
      description: eventForm.description.trim(),
    });
    if (!created) return; // the store already showed the error
    toast.success("ສ້າງກິດຈະກຳໃໝ່ສຳເລັດ");
    setEventForm(emptyEventForm);
    setShowAdd(false);
  }

  const canSeeMoney = useFinanceReadState() === "ok";
  const fundMembers = useFundMembers();
  const memberList = useMembers();
  // Fund collection per event — only computed for people who may see finance.
  const collectionOf = (() => {
    if (!canSeeMoney) return () => undefined;
    const active = fundMembers.filter((f) => f.status === "active");
    const byId = new Map(memberList.map((m) => [m.id, m]));
    return (ev: (typeof events)[number]): EventCollection => {
      const s = activityParticipantStats({
        event: ev,
        activeFundMembers: active,
        membersById: byId,
        transactions: allTxns,
        ignoreJoinDate: true,
      });
      return {
        collected: s.collected,
        expected: s.expectedTotal,
        paid: s.paid,
        members: s.memberCount,
      };
    };
  })();

  const q = search.trim().toLowerCase().replace(/\s+/g, " ");
  const withStatus = events.map((e) => ({ ev: e, status: getEventStatus(e) }));
  const matchesSearch = (e: (typeof events)[number]) =>
    matchesSearchTokens(q, e.title, e.location, e.organizer, e.category, e.date, e.description);
  const filtered = withStatus.filter(
    ({ ev, status }) =>
      (statusFilter === "all" || status === statusFilter) &&
      (!catFilter || ev.category === catFilter) &&
      matchesSearch(ev),
  );
  // Upcoming soonest first, past most recent first.
  const upcomingList = filtered
    .filter((x) => x.status === "upcoming")
    .map((x) => x.ev)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const pastList = filtered
    .filter((x) => x.status === "past")
    .map((x) => x.ev)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const totalAttendees = events.reduce((s, e) => s + statsByEvent(e.id).attendees, 0);
  const upcoming = withStatus.filter((x) => x.status === "upcoming").length;
  const past = withStatus.length - upcoming;
  const nextEvent = withStatus
    .filter((x) => x.status === "upcoming")
    .map((x) => x.ev)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];
  const lastEvent = withStatus
    .filter((x) => x.status === "past")
    .map((x) => x.ev)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];

  // Category chips: known categories plus any found in the data, with counts.
  const categoryCounts = new Map<string, number>();
  for (const c of EVENT_CATEGORIES) categoryCounts.set(c, 0);
  for (const e of events)
    if (e.category) categoryCounts.set(e.category, (categoryCounts.get(e.category) ?? 0) + 1);

  const summaryCards = [
    { Icon: CalendarDays, label: "ກິດຈະກຳທັງໝົດ", value: events.length, sub: "ລາຍການ" },
    {
      Icon: CalendarClock,
      label: "ກຳລັງຈະມາ",
      value: upcoming,
      sub: nextEvent ? `ຕໍ່ໄປ: ${relativeDay(nextEvent.date)}` : "ຍັງບໍ່ມີ",
    },
    {
      Icon: CalendarCheck,
      label: "ຜ່ານມາແລ້ວ",
      value: past,
      sub: lastEvent ? `ລ່າສຸດ: ${relativeDay(lastEvent.date)}` : "—",
    },
    {
      Icon: Users,
      label: "ຜູ້ເຂົ້າຮ່ວມລວມ",
      value: totalAttendees,
      sub: events.length ? `ສະເລ່ຍ ${Math.round(totalAttendees / events.length)} ຄົນ/ງານ` : "—",
    },
  ];

  const renderEvents = (list: typeof events) =>
    calView === "grid" ? (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((ev) => (
          <EventCard
            key={ev.id}
            ev={ev}
            stats={statsByEvent(ev.id)}
            collection={collectionOf(ev)}
            onOpen={() => setSelectedId(ev.id)}
            onDelete={canDeleteEvent ? () => setDeleteId(ev.id) : undefined}
          />
        ))}
      </div>
    ) : (
      // Timeline: grouped by month
      <div className="space-y-4">
        {Array.from(
          list.reduce((m, ev) => {
            const k = laoMonthYear(ev.date);
            m.set(k, [...(m.get(k) ?? []), ev]);
            return m;
          }, new Map<string, typeof events>()),
        ).map(([month, items]) => (
          <div key={month}>
            <p className="mb-2 text-xs font-semibold text-muted-foreground">
              {month} <span className="font-normal">· {items.length} ລາຍການ</span>
            </p>
            <div className="flex flex-col gap-2">
              {items.map((ev) => (
                <EventRow
                  key={ev.id}
                  ev={ev}
                  stats={statsByEvent(ev.id)}
                  collection={collectionOf(ev)}
                  onOpen={() => setSelectedId(ev.id)}
                  onDelete={canDeleteEvent ? () => setDeleteId(ev.id) : undefined}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    );

  const Section = ({
    title,
    Icon,
    list,
    empty,
  }: {
    title: string;
    Icon: typeof CalendarDays;
    list: typeof events;
    empty: string;
  }) => (
    <section className="space-y-4">
      <PortalHeading
        flush
        title={
          <span className="inline-flex items-center gap-2">
            <Icon className="h-4 w-4" />
            {title}
            <span className="ml-2 rounded bg-primary-foreground/20 px-1.5 py-0.5 align-middle text-xs font-semibold tabular-nums">
              {list.length}
            </span>
          </span>
        }
      />
      {list.length ? (
        renderEvents(list)
      ) : (
        <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
          {empty}
        </p>
      )}
    </section>
  );

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6 lg:p-8">
      {/* ── Page header ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
            ກິດຈະກຳຕະກູນ
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            ຈັດການງານ, ການຮ່ວມງານ, ຮູບພາບ ແລະ ຂໍ້ມູນການໃຊ້ຈ່າຍ
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canAddEvent && (
            <button
              onClick={() => setShowAdd(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary/90 transition"
            >
              <Plus className="h-4 w-4" /> ສ້າງກິດຈະກຳ
            </button>
          )}
        </div>
      </div>

      {/* ── Summary stats ── */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {summaryCards.map(({ Icon, label, value, sub }) => (
          <div
            key={label}
            className="flex items-center gap-3 rounded-xl border bg-card p-4 shadow-sm"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-2xl font-bold leading-none text-foreground tabular-nums">
                {value}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{label}</p>
              <p className="truncate text-[11px] text-muted-foreground/80">{sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Next event ── */}
      {nextEvent ? (
        <button
          type="button"
          onClick={() => setSelectedId(nextEvent.id)}
          className="flex w-full flex-col gap-4 rounded-xl border border-primary/30 bg-primary/5 p-4 text-left transition hover:bg-primary/10 sm:flex-row sm:items-center"
        >
          <DateBlock date={nextEvent.date} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-primary">
              ກິດຈະກຳຕໍ່ໄປ · {relativeDay(nextEvent.date)}
            </p>
            <p className="mt-0.5 truncate text-base font-bold text-foreground">{nextEvent.title}</p>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {formatLaoDate(nextEvent.date)}
                {nextEvent.time ? ` · ${nextEvent.time}` : ""}
              </span>
              {nextEvent.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {nextEvent.location}
                </span>
              )}
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
            ເບິ່ງລາຍລະອຽດ <ArrowRight className="h-4 w-4" />
          </span>
        </button>
      ) : (
        events.length > 0 && (
          <div className="flex items-center gap-3 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
            <CalendarClock className="h-5 w-5 shrink-0" />
            ຍັງບໍ່ມີກິດຈະກຳທີ່ກຳລັງຈະມາ.
            {canAddEvent && (
              <button
                type="button"
                onClick={() => setShowAdd(true)}
                className="ml-auto inline-flex items-center gap-1 font-medium text-primary hover:underline"
              >
                <Plus className="h-4 w-4" /> ສ້າງກິດຈະກຳ
              </button>
            )}
          </div>
        )
      )}

      {/* ── Toolbar ── */}
      <div className="space-y-3 rounded-xl border bg-card p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="ຄົ້ນຫາຊື່, ສະຖານທີ່, ຜູ້ຈັດ..."
            aria-label="ຄົ້ນຫາກິດຈະກຳ"
            className="min-w-[180px] flex-1"
          />
          <div className="flex overflow-hidden rounded-lg border" role="group" aria-label="ສະຖານະ">
            {(
              [
                ["all", "ທັງໝົດ", events.length],
                ["upcoming", "ກຳລັງຈະມາ", upcoming],
                ["past", "ຜ່ານມາ", past],
              ] as const
            ).map(([k, label, n]) => (
              <button
                key={k}
                type="button"
                aria-pressed={statusFilter === k}
                onClick={() => setStatusFilter(k)}
                className={`px-3 py-2 text-xs font-medium transition ${statusFilter === k ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted"}`}
              >
                {label} <span className="tabular-nums opacity-80">{n}</span>
              </button>
            ))}
          </div>
          <div className="flex shrink-0 overflow-hidden rounded-lg border border-border">
            <button
              onClick={() => setCalView("grid")}
              aria-label="ມຸມມອງບັດ"
              aria-pressed={calView === "grid"}
              className={`p-2 transition ${calView === "grid" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted"}`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setCalView("list")}
              aria-label="ມຸມມອງລຳດັບເວລາ"
              aria-pressed={calView === "list"}
              className={`p-2 transition ${calView === "list" ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted"}`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="ປະເພດ">
          <button
            type="button"
            onClick={() => setCatFilter(null)}
            aria-pressed={catFilter === null}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${catFilter === null ? "border-transparent bg-foreground text-background" : "border-border bg-background text-foreground hover:border-primary/40"}`}
          >
            ທຸກປະເພດ
          </button>
          {Array.from(categoryCounts).map(([c, n]) => (
            <button
              key={c}
              type="button"
              onClick={() => setCatFilter(catFilter === c ? null : c)}
              aria-pressed={catFilter === c}
              disabled={n === 0}
              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition disabled:opacity-40 ${catFilter === c ? "border-transparent bg-foreground text-background" : "border-border bg-background text-foreground hover:border-primary/40"}`}
            >
              <CategoryIcon category={c} className="h-3 w-3" />
              {c}
              <span className="tabular-nums opacity-70">{n}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── CONTENT ── */}
      {events.length === 0 || filtered.length === 0 ? (
        <div className="py-20 text-center">
          <CalendarDays className="mx-auto mb-4 h-14 w-14 text-muted-foreground/40" />
          <h2 className="mb-2 text-lg font-bold text-foreground">
            {events.length === 0 ? "ຍັງບໍ່ມີກິດຈະກຳ" : "ບໍ່ພົບກິດຈະກຳທີ່ກົງກັບຕົວກອງ"}
          </h2>
          <p className="mb-6 text-sm text-muted-foreground">
            {events.length === 0
              ? "ເລີ່ມຕົ້ນໂດຍການສ້າງກິດຈະກຳທຳອິດຂອງຕະກູນ"
              : "ລອງປ່ຽນຄຳຄົ້ນຫາ, ສະຖານະ ຫຼື ປະເພດ"}
          </p>
          {events.length === 0 && canAddEvent && (
            <button
              onClick={() => setShowAdd(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 font-bold text-primary-foreground transition hover:bg-primary/90"
            >
              <Plus className="h-4 w-4" /> ສ້າງກິດຈະກຳທຳອິດ
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {statusFilter !== "past" && (
            <Section
              title="ກຳລັງຈະມາ"
              Icon={CalendarClock}
              list={upcomingList}
              empty="ບໍ່ມີກິດຈະກຳທີ່ກຳລັງຈະມາ ຕາມຕົວກອງນີ້"
            />
          )}
          {statusFilter !== "upcoming" && (
            <Section
              title="ຜ່ານມາແລ້ວ"
              Icon={CalendarCheck}
              list={pastList}
              empty="ບໍ່ມີກິດຈະກຳທີ່ຜ່ານມາ ຕາມຕົວກອງນີ້"
            />
          )}
        </div>
      )}

      {/* ── EVENT DETAIL MODAL ── */}
      {selectedId != null && (
        <EventDetailModal
          eventId={selectedId}
          onClose={() => setSelectedId(null)}
          // Only people who may record finance get the "add in treasury" shortcut.
          onOpenFinance={
            perms.canCreate("finance")
              ? (evId: number | null, action?: "income" | "expense") => {
                  setSelectedId(null);
                  navigate({
                    to: "/finance",
                    search: evId != null ? { event: evId, ...(action ? { action } : {}) } : {},
                  });
                }
              : undefined
          }
          onRequestDelete={
            canDeleteEvent
              ? () => {
                  setDeleteId(selectedId);
                  setSelectedId(null);
                }
              : undefined
          }
        />
      )}

      {/* ── ADD EVENT MODAL ── */}
      {showAdd && (
        <div
          className="fixed inset-0 bg-black/55 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setShowAdd(false)}
        >
          <div
            className="bg-background rounded-2xl w-full max-w-md max-h-[90vh] overflow-auto shadow-2xl animate-in slide-in-from-bottom-4 duration-250"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-1.5 bg-gradient-to-r from-emerald-800 to-emerald-400 rounded-t-2xl" />
            <div className="p-6 space-y-5">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                  <CalendarDays className="w-5 h-5 text-emerald-600" /> ສ້າງກິດຈະກຳໃໝ່
                </h3>
                <button
                  onClick={() => setShowAdd(false)}
                  className="w-8 h-8 rounded-full bg-muted flex items-center justify-center hover:bg-muted/70 transition"
                >
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-emerald-600 mb-1">ຊື່ກິດຈະກຳ *</label>
                  <input
                    type="text"
                    placeholder="ຕົວຢ່າງ: ງານປະຊຸມຄອບຄົວປະຈຳປີ"
                    value={eventForm.title}
                    onChange={(e) => setEventField("title", e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-border bg-muted/30 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/40 focus:border-emerald-400 transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-emerald-600 mb-1">ຜູ້ຈັດງານ *</label>
                  <SearchableMemberSelect
                    value={eventForm.organizerId}
                    onChange={(id) =>
                      setEventForm((p) => ({
                        ...p,
                        organizerId: id ?? "",
                        organizer: getMemberById(id)?.name ?? "",
                      }))
                    }
                    placeholder="ເລືອກຜູ້ຈັດງານ..."
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-emerald-600 mb-1">
                    ປະເພດກິດຈະກຳ
                  </label>
                  <select
                    value={eventForm.category}
                    onChange={(e) => setEventField("category", e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-border bg-muted/30 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/40 focus:border-emerald-400 transition text-foreground"
                  >
                    {EVENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-emerald-600 mb-1">
                    ວັນທີຈັດງານ *
                  </label>
                  <input
                    type="date"
                    value={eventForm.date}
                    onChange={(e) => setEventField("date", e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-border bg-muted/30 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/40 focus:border-emerald-400 transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-emerald-600 mb-1">
                    ເວລາຈັດງານ *
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <input
                        type="time"
                        value={eventForm.timeStart}
                        onChange={(e) => setEventField("timeStart", e.target.value)}
                        className="w-full px-3 py-2.5 rounded-lg border border-border bg-muted/30 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/40 focus:border-emerald-400 transition"
                      />
                      <span className="mt-1 block text-[11px] text-muted-foreground">ເວລາເລີ່ມ</span>
                    </div>
                    <div>
                      <input
                        type="time"
                        value={eventForm.timeEnd}
                        onChange={(e) => setEventField("timeEnd", e.target.value)}
                        className="w-full px-3 py-2.5 rounded-lg border border-border bg-muted/30 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/40 focus:border-emerald-400 transition"
                      />
                      <span className="mt-1 block text-[11px] text-muted-foreground">ເວລາສິ້ນສຸດ</span>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-emerald-600 mb-1">ສະຖານທີ່ *</label>
                  <input
                    type="text"
                    placeholder="ບ້ານ, ຮ້ານອາຫານ, ຫ້ອງປະຊຸມ ຫຼື ສະຖານທີ່ອື່ນ"
                    value={eventForm.location}
                    onChange={(e) => setEventField("location", e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-border bg-muted/30 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/40 focus:border-emerald-400 transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-emerald-600 mb-1">
                    ຈຳນວນເງິນຕໍ່ຄົນ (ກີບ) *
                  </label>
                  <input
                    type="number"
                    placeholder="ຕົວຢ່າງ: 50000"
                    value={eventForm.expectedPerMember}
                    onChange={(e) => setEventField("expectedPerMember", e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-border bg-muted/30 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/40 focus:border-emerald-400 transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-emerald-600 mb-1">ລາຍລະອຽດ</label>
                  <textarea
                    rows={3}
                    placeholder="ລາຍລະອຽດ ຫຼື ໝາຍເຫດຂອງກິດຈະກຳ"
                    value={eventForm.description}
                    onChange={(e) => setEventField("description", e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-border bg-muted/30 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/40 focus:border-emerald-400 transition resize-vertical"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  onClick={handleCreateEvent}
                  className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-800 text-white font-bold text-sm hover:bg-emerald-700 transition"
                >
                  <CheckCircle2 className="w-4 h-4" /> ບັນທຶກ
                </button>
                <button
                  onClick={() => setShowAdd(false)}
                  className="px-5 py-3 rounded-xl bg-muted text-foreground text-sm hover:bg-muted/70 transition"
                >
                  ຍົກເລີກ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── DELETE EVENT CONFIRMATION ── */}
      <AlertDialog
        open={deleteId != null}
        onOpenChange={(o) => {
          if (!o) setDeleteId(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>ຢືນຢັນການລຶບກິດຈະກຳ</AlertDialogTitle>
            <AlertDialogDescription>
              ການລຶບກິດຈະກຳຈະບໍ່ສາມາດກັບຄືນໄດ້. ຂໍ້ມູນທີ່ກ່ຽວຂ້ອງ (ບໍລິຈາກ, ຮູບພາບ, ຜູ້ເຂົ້າຮ່ວມ)
              ຍັງຄົງຢູ່ໃນຄັງເງິນແຕ່ຈະບໍ່ເຊື່ອມຕໍ່ກັບກິດຈະກຳນີ້ອີກ.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>ຍົກເລີກ</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleteId != null) {
                  const id = deleteId;
                  void deleteEvent(id).then((ok) => {
                    if (ok) toast.success("ລຶບກິດຈະກຳແລ້ວ");
                  });
                }
                setDeleteId(null);
              }}
            >
              ລຶບ
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
