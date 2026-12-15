import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "ພາບລວມ — ລະບົບຄຸ້ມຄອງຕະກູນ" },
      { name: "description", content: "ພາບລວມ — ລະບົບຄຸ້ມຄອງຂໍ້ມູນຕະກູນ" },
      { property: "og:title", content: "ພາບລວມ — ລະບົບຄຸ້ມຄອງຕະກູນ" },
      { property: "og:description", content: "ພາບລວມ — ລະບົບຄຸ້ມຄອງຂໍ້ມູນຕະກູນ" },
    ],
  }),
  component: DashboardPage,
});

import { useState, useEffect } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Crown, Award } from "lucide-react";
import { useMembers } from "@/lib/members-data";
import { getEventStatus } from "@/lib/events-data";
import { useEvents } from "@/lib/events-store";
import { useFinanceReadState, useTransactions } from "@/lib/treasury-store";
import { FinanceUnavailable } from "@/components/finance/finance-locked";
import { useLeaders } from "@/lib/leadership-store";
import { useElders } from "@/lib/elders-store";
import { useNews } from "@/lib/news-store";
import { usePermissions, type Module } from "@/lib/permissions";
import { textOf } from "@/lib/utils";
import { RelativeChip } from "@/components/activities/date-block";
import { positionRank } from "@/components/leadership/shared";
import { canReadPrivate } from "@/lib/auth-state";
import { dm, dmy, formatLaoDate, LAO_MONTHS, LAO_WEEKDAYS, relativeDay } from "@/lib/dates";
import { DateTile } from "@/components/portal/date-tile";
import { PortalSection } from "@/components/portal/portal-section";
import { activityParticipantStats } from "@/lib/fund-finance";
import { useFundMembers } from "@/lib/fund-members-store";
import { MAX_PLAUSIBLE_AGE } from "@/lib/lineage";
import { formatKip } from "@/lib/money";
import { useAllParticipants } from "@/lib/participants-store";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Megaphone,
  Newspaper,
  Wallet,
} from "lucide-react";

// Derive avatar initials from a member's Lao name (skip the ທ້າວ/ນາງ prefix).
const deriveInitials = (name: string) => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  const pick = parts.length >= 3 ? parts.slice(1) : parts;
  return pick
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
};

const roleColorFor = (role = "") =>
  role.includes("ຫົວໜ້າ") || role.includes("ຮອງ") || role.includes("ປະທານ") || role.includes("ເລຂາ")
    ? "text-amber-600 bg-amber-500/10"
    : role.includes("ປຶກສາ") || role.includes("ບັນພະ") || role.includes("ອາວຸໂສ")
      ? "text-violet-600 bg-violet-500/10"
      : "text-emerald-600 bg-emerald-500/10";

const icons: Record<string, React.ReactNode> = {
  dashboard: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  ),
  members: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  leadership: <Crown className="h-full w-full" strokeWidth={1.8} />,
  elders: <Award className="h-full w-full" strokeWidth={1.8} />,
  activities: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  ),
  finance: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="12" y1="1" x2="12" y2="23" />
      <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
    </svg>
  ),
  news: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 0-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2" />
      <path d="M18 14h-8" />
      <path d="M15 18h-5" />
      <path d="M10 6h8v4h-8V6Z" />
    </svg>
  ),
  trend_up: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
      <polyline points="17 6 23 6 23 12" />
    </svg>
  ),
  plus: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  ),
  tree: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="9" y="2" width="6" height="5" rx="1" />
      <rect x="2" y="17" width="6" height="5" rx="1" />
      <rect x="9" y="17" width="6" height="5" rx="1" />
      <rect x="16" y="17" width="6" height="5" rx="1" />
      <path d="M12 7v4" />
      <path d="M5 17v-3h14v3" />
      <path d="M12 14v3" />
    </svg>
  ),
  upload: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  ),
  chevron: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="9 18 15 12 9 6" />
    </svg>
  ),
  pin: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <line x1="12" y1="17" x2="12" y2="22" />
      <path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z" />
    </svg>
  ),
  calendar: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  ),
  location: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  ),
  users: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  check_circle: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  ),
};

const quickActions = [
  {
    label: "ເພີ່ມສະມາຊິກ",
    module: "members",
    icon: "members",
    colorClass: "text-emerald-600",
    bgClass: "bg-emerald-500/10",
    to: "/members",
    search: { action: "add" },
  },
  {
    label: "ສ້າງກິດຈະກຳ",
    module: "activities",
    icon: "activities",
    colorClass: "text-amber-600",
    bgClass: "bg-amber-500/10",
    to: "/activities",
    search: { action: "add" },
  },
  {
    label: "ເພີ່ມຂ່າວ",
    module: "news",
    icon: "news",
    colorClass: "text-pink-600",
    bgClass: "bg-pink-500/10",
    to: "/news",
    search: { action: "add" },
  },
  {
    label: "ຈັດການຄະນະນຳ",
    module: "leadership",
    icon: "leadership",
    colorClass: "text-orange-600",
    bgClass: "bg-orange-500/10",
    to: "/leadership",
  },
  {
    label: "ຈັດການຄັງເງິນ",
    module: "finance",
    icon: "finance",
    colorClass: "text-emerald-600",
    bgClass: "bg-emerald-500/10",
    to: "/finance",
  },
];

// News preview is now read live from the news store inside the component.

// Simple bar chart component
function BarChart({ data }: { data: { label: string; value: number }[] }) {
  const max = Math.max(...data.map((d) => d.value));
  return (
    <div className="flex items-end gap-2 px-1" style={{ height: "96px" }}>
      {data.map((d, i) => (
        <div key={i} className="flex flex-1 flex-col items-center gap-1">
          <span className="text-[10px] font-semibold tabular-nums text-foreground">{d.value}</span>
          <div
            className="w-full rounded-t-sm transition-all duration-300"
            style={{
              height: `${Math.max(2, (d.value / max) * 64)}px`,
              backgroundColor: i === data.length - 1 ? "#0B57A8" : "#9EC3EA",
            }}
          />
          <span className="text-[10px] text-muted-foreground">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

// Donut chart
function DonutChart({
  segments,
}: {
  segments: { label?: string; value: number; color: string }[];
}) {
  const total = segments.reduce((a, b) => a + b.value, 0);
  let offset = 0;
  const r = 36,
    cx = 44,
    cy = 44,
    circ = 2 * Math.PI * r;
  return (
    <svg width="88" height="88" viewBox="0 0 88 88" className="shrink-0">
      {segments.map((seg, i) => {
        const pct = total > 0 ? seg.value / total : 0; // no data yet: draw nothing instead of NaN
        const dash = pct * circ;
        const gap = circ - dash;
        const el = (
          <circle
            key={i}
            cx={cx}
            cy={cy}
            r={r}
            fill="none"
            stroke={seg.color}
            strokeWidth="12"
            strokeDasharray={`${dash} ${gap}`}
            strokeDashoffset={-offset * circ + circ / 4}
            style={{ transition: "stroke-dasharray 0.5s ease" }}
          />
        );
        offset += pct;
        return el;
      })}
      <circle cx={cx} cy={cy} r="24" fill="white" />
      <text x={cx} y={cy + 5} textAnchor="middle" fontSize="11" fill="#374151" fontWeight="600">
        {total}
      </text>
    </svg>
  );
}

function DashboardPage() {
  const navigate = useNavigate();
  const MEMBERS = useMembers();
  const eventsAll = useEvents();
  const txns = useTransactions();
  const leadersStore = useLeaders();
  const eldersStore = useElders();
  const newsStore = useNews();
  const perms = usePermissions();
  const visibleQuickActions = quickActions.filter((a) => perms.canCreate(a.module as Module));
  const [today, setToday] = useState<{ weekday: string; full: string }>({ weekday: "", full: "" });
  useEffect(() => {
    const d = new Date();
    setToday({
      weekday: `ວັນ${LAO_WEEKDAYS[d.getDay()]}`,
      full: `${d.getDate()} ${LAO_MONTHS[d.getMonth()]} ${d.getFullYear()}`,
    });
  }, []);

  // ----- Member stats -----
  const totalMembers = MEMBERS.length;
  const aliveCount = MEMBERS.filter((m) => m.status === "alive").length;
  const deceasedCount = totalMembers - aliveCount;
  const generations = new Set(MEMBERS.map((m) => m.gen));
  const totalGens = generations.size;
  const branches = new Set(MEMBERS.map((m) => m.branch));
  const totalBranches = branches.size;

  // ----- Live leadership & elders: prefer page-store; fall back to member-derived counts
  // so the numbers show immediately on first load (before user visits those pages).
  const leadersAll = leadersStore.filter((l) => l.active !== false);
  const eldersAll = eldersStore.filter((e) => e.active !== false);
  const leadersCount = leadersAll.length;
  const eldersCount = eldersAll.length;

  // ----- Event stats (computed from date/time) -----
  const eventsUpcoming = eventsAll.filter((e) => getEventStatus(e) === "upcoming").length;
  const eventsPast = eventsAll.filter((e) => getEventStatus(e) === "past").length;

  // ----- Finance stats from transactions store -----
  const income = txns
    .filter((t) => t.direction !== "expense")
    .reduce((a: number, t) => a + Math.abs(t.amount || 0), 0);
  const expense = txns
    .filter((t) => t.direction === "expense")
    .reduce((a: number, t) => a + Math.abs(t.amount || 0), 0);
  const balance = income - expense;

  const latestGen = generations.size
    ? Math.max(
        ...Array.from(generations as Set<number>)
          .map(Number)
          .filter((n) => !Number.isNaN(n)),
      )
    : 0;
  const latestNewsCount = newsStore.length;

  const stats = [
    {
      label: "ສະມາຊິກທັງໝົດ",
      value: String(totalMembers),
      growth: `${aliveCount} ເຄື່ອນໄຫວ · ${deceasedCount} ລ່ວງລັບ`,
      icon: "members",
      colorClass: "text-primary",
      bgClass: "bg-primary/8",
      to: "/members",
    },
    {
      label: "ຄະນະນຳ",
      value: String(leadersCount),
      growth: "ຄະນະນຳປັດຈຸບັນ",
      icon: "leadership",
      colorClass: "text-primary",
      bgClass: "bg-primary/8",
      to: "/leadership",
    },
    {
      label: "ຜູ້ອາວຸໂສ",
      value: String(eldersCount),
      growth: "ລາຍຊື່ຜູ້ອາວຸໂສ",
      icon: "elders",
      colorClass: "text-primary",
      bgClass: "bg-primary/8",
      to: "/elders",
    },
    {
      label: "ຈຳນວນ Phaj",
      value: String(totalGens),
      growth: latestGen ? `Phaj ລ່າສຸດ: Phaj ${latestGen}` : `${totalBranches} ກຸ່ມ`,
      icon: "tree",
      colorClass: "text-primary",
      bgClass: "bg-primary/8",
      to: "/members",
    },
    {
      label: "ກິດຈະກຳ",
      value: String(eventsAll.length),
      growth: `${eventsUpcoming} ກຳລັງຈະຈັດ · ${eventsPast} ຜ່ານມາແລ້ວ`,
      icon: "activities",
      colorClass: "text-primary",
      bgClass: "bg-primary/8",
      to: "/activities",
    },
    {
      label: "ຂ່າວສານ",
      value: String(latestNewsCount),
      growth: latestNewsCount ? "ຂ່າວທັງໝົດ" : "ຍັງບໍ່ມີຂ່າວ",
      icon: "news",
      colorClass: "text-primary",
      bgClass: "bg-primary/8",
      to: "/news",
    },
  ];

  // ----- Recent members (highest id = newest) -----
  const recentMembers = [...MEMBERS]
    .sort((a, b) => b.id - a.id)
    .slice(0, 6)
    .map((m) => ({
      id: m.id,
      name: m.name,
      gen: `Phaj ${m.gen}`,
      role: m.role,
      initials: deriveInitials(m.name),
      roleColor: roleColorFor(m.role),
    }));

  // ----- Top leaders preview (store first, fallback to derived list from members)
  // Serving leaders first, by position (ປະທານ before ເລຂານຸການ…).
  const statusOrder = (l: (typeof leadersAll)[number]) =>
    ({ active: 0, advisor: 1, former: 2 })[textOf(l.status) || "active"] ?? 0;
  const membersById = new Map(MEMBERS.map((m) => [m.id, m]));
  const leadersDisplay = [...leadersAll]
    .sort(
      (a, b) =>
        statusOrder(a) - statusOrder(b) ||
        positionRank(a.position) - positionRank(b.position) ||
        a.id - b.id,
    )
    .slice(0, 5)
    .map((l) => {
      const m = l.memberId ? membersById.get(l.memberId) : undefined;
      return {
        id: l.memberId ?? l.id,
        linked: !!l.memberId,
        name: l.name,
        position: l.position || "—",
        gen: textOf(l.generation) || (m ? `Phaj ${m.gen}` : ""),
        branch: textOf(l.lineage) || l.branch || "",
        initials: textOf(l.initials) || deriveInitials(l.name || ""),
        photo: l.photo,
      };
    });

  // ----- News preview (from news store) -----
  const newsPreview = [...newsStore]
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 6)
    .map((n) => ({
      id: n.id,
      title: n.title,
      cat: n.category,
      date: n.date,
      author: n.author,
      pinned: !!n.pinned,
      summary: n.summary,
      image: n.image,
      urgent: !!n.urgent,
    }));

  // ----- Events preview (upcoming first, then past) -----
  const participants = useAllParticipants();
  const eventsPreview = [...eventsAll]
    .map((e) => ({ ...e, _status: getEventStatus(e) }))
    .sort((a, b) =>
      a._status !== b._status
        ? a._status === "upcoming"
          ? -1
          : 1
        : a._status === "upcoming"
          ? String(a.date).localeCompare(String(b.date))
          : String(b.date).localeCompare(String(a.date)),
    )
    .slice(0, 5)
    .map((e) => ({
      id: e.id,
      title: e.title,
      date: e.date,
      time: e.time,
      location: e.location,
      count: new Set(participants?.[e.id] ?? []).size,
      status: e._status,
    }));
  const nextEvent = eventsPreview.find((e) => e.status === "upcoming");

  // ----- Things worth knowing today -----
  // Finance is public to read; only shown once it has loaded.
  const finState = useFinanceReadState();
  const canSeeMoney = finState === "ok";
  // Data-quality notes are for signed-in members only.
  const isMember = canReadPrivate(perms.role);
  const fundMembers = useFundMembers();
  const overdue = (() => {
    if (!canSeeMoney) return null;
    const active = fundMembers.filter((f) => f.status === "active");
    let rows = 0;
    let amount = 0;
    const people = new Set<number>();
    for (const ev of eventsAll) {
      const st = activityParticipantStats({
        event: ev,
        activeFundMembers: active,
        membersById,
        transactions: txns,
        ignoreJoinDate: true,
      });
      for (const r of st.rows)
        if (r.status === "overdue") {
          rows += 1;
          amount += Math.max(0, r.expected - (r.donation?.amount || 0));
          people.add(r.member.id);
        }
    }
    return { rows, amount, people: people.size };
  })();
  const urgentNews = [...newsStore]
    .filter((n) => n.urgent || n.pinned)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
  const dataChecks = isMember
    ? [
        MEMBERS.length > 20 && !MEMBERS.some((m) => m.gender === "F")
          ? `ບໍ່ມີສະມາຊິກຍິງເລີຍ (${MEMBERS.length} ຄົນເປັນຊາຍໝົດ) — ອາດປ້ອນເພດບໍ່ຄົບ`
          : "",
        MEMBERS.filter((m) => m.age > MAX_PLAUSIBLE_AGE).length
          ? `${MEMBERS.filter((m) => m.age > MAX_PLAUSIBLE_AGE).length} ຄົນ ອາຍຸເກີນ ${MAX_PLAUSIBLE_AGE} ປີ — ກວດວັນເກີດ`
          : "",
      ].filter(Boolean)
    : [];

  // ----- Recent transactions for finance card -----
  const recentTxns = [...txns]
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.createdAt - a.createdAt)
    .slice(0, 4)
    .map((t) => {
      const who = (t.memberId != null && membersById.get(t.memberId)?.name) || t.contributor;
      const what = t.eventTitle || t.category || t.type || t.description || t.note;
      return {
        desc: [who, what].filter(Boolean).join(" · ") || "ທຸລະກຳ",
        amount: formatKip(
          t.direction === "expense" ? -Math.abs(t.amount || 0) : Math.abs(t.amount || 0),
          { signed: true },
        ),
        type: t.direction === "expense" ? "out" : "in",
        date: t.date,
      };
    });

  // ----- Members per generation (bar chart) -----
  const genCounts: Record<number, number> = {};
  for (const m of MEMBERS) genCounts[m.gen] = (genCounts[m.gen] || 0) + 1;
  const monthData = Object.keys(genCounts)
    .map((g) => Number(g))
    .sort((a, b) => a - b)
    .map((g) => ({ label: `Phaj ${g}`, value: genCounts[g] }));

  // ----- Gender split -----
  const maleCount = MEMBERS.filter((m) => m.gender === "M").length;
  const femaleCount = MEMBERS.filter((m) => m.gender === "F").length;
  const otherCount = totalMembers - maleCount - femaleCount;
  const genderData = [
    { label: "ຊາຍ", value: maleCount, color: "#0B57A8" },
    { label: "ຍິງ", value: femaleCount, color: "#7FB2E5" },
    ...(otherCount > 0 ? [{ label: "ອື່ນໆ", value: otherCount, color: "#f59e0b" }] : []),
  ];

  // ----- Elders preview (store first, fallback to derived list from members)
  const eldersSource = eldersAll;
  const eldersPreview = [...eldersSource].slice(0, 4).map((e) => ({
    id: e.id,
    name: e.name || "—",
    role: e.position || textOf(e.role) || "ຜູ້ອາວຸໂສ",
    gen: textOf(e.generation),
    initials: textOf(e.initials) || deriveInitials(e.name || ""),
    photo: e.photo,
  }));

  // ----- Monthly activities (last 6 months) -----
  const now = new Date();
  const monthsArr: { key: string; label: string; value: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    monthsArr.push({
      key,
      label: `${d.getMonth() + 1}/${String(d.getFullYear()).slice(2)}`,
      value: 0,
    });
  }
  for (const e of eventsAll) {
    const k = String(e.date || "").slice(0, 7);
    const m = monthsArr.find((x) => x.key === k);
    if (m) m.value += 1;
  }

  // ----- Portal blocks -----
  const [featured, ...moreNews] = newsPreview;
  const announcements = [...newsStore]
    .filter((n) => n.pinned || n.urgent || n.category === "ປະກາດ")
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 4);
  const imageUrl = (u?: string | null) => (u && /^https?:\/\//.test(u) ? u : null);
  const NewsImage = ({
    src,
    label,
    big = false,
  }: {
    src?: string | null;
    label: string;
    big?: boolean;
  }) =>
    imageUrl(src) ? (
      <img src={imageUrl(src)!} alt="" loading="lazy" className="h-full w-full object-cover" />
    ) : (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-muted text-muted-foreground/60">
        <Newspaper className={big ? "h-12 w-12" : "h-9 w-9"} strokeWidth={1.5} />
        {big && <span className="text-sm">{label}</span>}
      </div>
    );

  const heroImage = imageUrl(featured?.image);
  const [leadHero, ...leadOthers] = leadersDisplay;
  const statCircles = stats;

  return (
    <div className="w-full">
      {/* Hero — the homepage nav from AppShell sits over its top edge */}
      <section className="relative isolate overflow-hidden bg-[#0a2f5c] text-white">
        {heroImage && (
          <img
            src={heroImage}
            alt=""
            className="absolute inset-0 -z-20 h-full w-full object-cover"
          />
        )}
        {/* Darkens the photo so the white text stays readable */}
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#06244a] via-[#0a2f5c]/80 to-[#0a2f5c]/55" />
        <div className="mx-auto flex min-h-[500px] max-w-7xl flex-col justify-end gap-3 px-4 pb-14 pt-44 md:min-h-[580px] md:px-8">
          <p className="text-sm text-white/85">
            {today.weekday}
            {today.full ? ` · ${today.full}` : ""}
          </p>
          <h1 className="text-4xl font-bold tracking-tight md:text-6xl">Kwv Tij Hmoob Xyooj</h1>
          <p className="max-w-2xl text-base text-white/90 md:text-lg">
            ລະບົບຄຸ້ມຄອງຕະກູນ — ສະມາຊິກ, ກິດຈະກຳ, ຂ່າວສານ ແລະ ກອງທຶນ
          </p>
          {featured && (
            <button
              type="button"
              onClick={() => navigate({ to: "/news" })}
              className="mt-2 max-w-2xl border-l-2 border-white/70 pl-3 text-left text-sm text-white hover:underline"
            >
              <span className="line-clamp-1">{featured.title}</span>
            </button>
          )}
        </div>
      </section>

      <div className="mx-auto w-full max-w-7xl space-y-6 px-4 pt-8 empty:hidden md:px-8">
        {/* Things worth knowing */}
        {(nextEvent || urgentNews || (overdue && overdue.rows > 0) || dataChecks.length > 0) && (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            {nextEvent && (
              <button
                type="button"
                onClick={() => navigate({ to: "/activities" })}
                className="flex items-start gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3 text-left transition hover:bg-primary/10"
              >
                <CalendarClock className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <span className="min-w-0">
                  <span className="block text-[11px] font-semibold text-primary">
                    ກິດຈະກຳຕໍ່ໄປ · {relativeDay(nextEvent.date)}
                  </span>
                  <span className="block truncate text-sm font-semibold">{nextEvent.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {formatLaoDate(nextEvent.date)}
                    {nextEvent.location ? ` · ${nextEvent.location}` : ""}
                  </span>
                </span>
              </button>
            )}
            {urgentNews && (
              <button
                type="button"
                onClick={() => navigate({ to: "/news" })}
                className={`flex items-start gap-3 rounded-lg border p-3 text-left transition hover:bg-muted/50 ${urgentNews.urgent ? "border-rose-200 bg-rose-50/50 dark:bg-rose-950/20" : "border-amber-200 bg-amber-50/40 dark:bg-amber-950/20"}`}
              >
                <Megaphone
                  className={`mt-0.5 h-5 w-5 shrink-0 ${urgentNews.urgent ? "text-rose-600" : "text-amber-600"}`}
                />
                <span className="min-w-0">
                  <span
                    className={`block text-[11px] font-semibold ${urgentNews.urgent ? "text-rose-700" : "text-amber-700"}`}
                  >
                    {urgentNews.urgent ? "ປະກາດດ່ວນ" : "ປະກາດສຳຄັນ"} · {dmy(urgentNews.date)}
                  </span>
                  <span className="line-clamp-2 text-sm font-semibold">{urgentNews.title}</span>
                </span>
              </button>
            )}
            {overdue && overdue.rows > 0 && (
              <button
                type="button"
                onClick={() => navigate({ to: "/donation-tracking" })}
                className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive-subtle p-3 text-left transition hover:opacity-90"
              >
                <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
                <span className="min-w-0">
                  <span className="block text-[11px] font-semibold text-destructive">ຄ້າງຈ່າຍ</span>
                  <span className="block text-sm font-semibold tabular-nums">
                    {formatKip(overdue.amount)}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {overdue.people} ຄົນ · {overdue.rows} ລາຍການ
                  </span>
                </span>
              </button>
            )}
            {dataChecks.length > 0 && (
              <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50/40 p-3 dark:bg-amber-950/20">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <span className="min-w-0">
                  <span className="block text-[11px] font-semibold text-amber-700">ຂໍ້ມູນທີ່ຄວນກວດ</span>
                  {dataChecks.map((c) => (
                    <span key={c} className="block text-xs text-foreground/80">
                      {c}
                    </span>
                  ))}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Quick actions */}
        {visibleQuickActions.length > 0 && (
          <div className="quick-actions flex flex-wrap gap-2">
            {visibleQuickActions.map((a, i) => (
              <button
                key={i}
                onClick={() =>
                  navigate({ to: a.to, search: "search" in a ? a.search : undefined } as never)
                }
                className="inline-flex items-center gap-2 rounded-full border bg-card px-3.5 py-1.5 text-xs font-medium text-foreground shadow-xs transition-colors hover:border-primary hover:text-primary"
              >
                <span className="h-3.5 w-3.5 text-primary">{icons[a.icon] || icons.plus}</span>
                {a.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* News + announcements */}
      <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-10 px-4 py-12 md:px-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <section className="min-w-0">
          <HomeHeading title="ຂ່າວສານ" sub="Clan News" to="/news" />
          {!featured ? (
            <EmptyNote icon={<Newspaper className="h-10 w-10 opacity-40" />} text="ຍັງບໍ່ມີຂ່າວ" />
          ) : (
            <div className="space-y-6">
              <button
                type="button"
                onClick={() => navigate({ to: "/news" })}
                className="group relative block aspect-[16/9] w-full overflow-hidden rounded-lg text-left"
              >
                <NewsImage src={featured.image} label={featured.cat} big />
                <div className="absolute inset-x-0 bottom-0 space-y-2 bg-gradient-to-t from-black/80 via-black/50 to-transparent p-5 pt-16 text-white sm:p-7 sm:pt-20">
                  <p className="text-xs text-white/85">
                    [{featured.cat}] · {dmy(featured.date)}
                    {featured.author ? ` · ໂດຍ ${featured.author}` : ""}
                  </p>
                  <h3 className="text-xl font-bold leading-snug group-hover:underline sm:text-2xl">
                    {featured.title}
                  </h3>
                  {featured.summary && (
                    <p className="line-clamp-2 text-sm text-white/85">{featured.summary}</p>
                  )}
                </div>
              </button>
              {moreNews.length > 0 && (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_1fr_1.2fr]">
                  {moreNews.slice(0, 2).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => navigate({ to: "/news" })}
                      className="group space-y-2 text-left"
                    >
                      <div className="relative aspect-[16/10] overflow-hidden rounded-md">
                        <NewsImage src={n.image} label={n.cat} />
                        <span className="absolute bottom-0 left-0 bg-primary px-2.5 py-1 text-center leading-tight text-primary-foreground">
                          <span className="block text-lg font-bold tabular-nums">
                            {dm(n.date).split("/")[0]}
                          </span>
                          <span className="block text-[10px] tabular-nums">
                            {dmy(n.date).slice(3)}
                          </span>
                        </span>
                      </div>
                      <p className="line-clamp-2 border-l-2 border-primary pl-2 text-sm font-semibold leading-snug group-hover:text-primary">
                        {n.title}
                      </p>
                      <p className="pl-2.5 text-xs text-muted-foreground">
                        {n.cat}
                        {n.author ? ` · ${n.author}` : ""}
                      </p>
                    </button>
                  ))}
                  <ul className="divide-y">
                    {moreNews.slice(2, 5).map((n) => (
                      <li key={n.id}>
                        <button
                          type="button"
                          onClick={() => navigate({ to: "/news" })}
                          className="w-full border-l-2 border-primary/40 py-2.5 pl-3 text-left hover:border-primary"
                        >
                          <span className="line-clamp-1 text-sm font-medium hover:text-primary">
                            {n.title}
                          </span>
                          <span className="text-xs text-muted-foreground tabular-nums">
                            {n.cat} · {dmy(n.date)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>

        <aside className="min-w-0">
          <HomeHeading title="ປະກາດ" sub="Announcements" to="/news" />
          {announcements.length === 0 ? (
            <EmptyNote text="ຍັງບໍ່ມີປະກາດ" />
          ) : (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => navigate({ to: "/news" })}
                className="block w-full rounded-lg bg-primary p-5 text-left text-primary-foreground hover:bg-primary/90"
              >
                <span className="text-xs text-primary-foreground/85">
                  [{announcements[0].urgent ? "ດ່ວນ" : "ປະກາດ"}] · {dmy(announcements[0].date)}
                </span>
                <span className="mt-1 line-clamp-3 block font-semibold leading-relaxed">
                  {announcements[0].title}
                </span>
              </button>
              <ul className="divide-y">
                {announcements.slice(1).map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => navigate({ to: "/news" })}
                      className="group flex w-full items-start gap-3 py-3 text-left"
                    >
                      <DateTile date={n.date} />
                      <span className="min-w-0">
                        {n.urgent && (
                          <span className="mb-1 inline-block rounded bg-destructive-subtle px-1.5 py-0.5 text-[10px] font-bold text-destructive">
                            ດ່ວນ
                          </span>
                        )}
                        <span className="line-clamp-3 text-sm leading-relaxed group-hover:text-primary">
                          {n.title}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

      {/* Leadership band + next activity */}
      <section className="bg-primary text-primary-foreground">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(22rem,30%)]">
          {/* Left edge lines up with the 80rem content column above */}
          <div className="px-4 py-12 md:px-8 lg:pl-[max(2rem,calc((100vw-80rem)/2+2rem))]">
            <HomeHeading title="ຄະນະນຳ" sub="Clan Leadership" to="/leadership" onDark />
            {!leadHero ? (
              <p className="text-sm text-primary-foreground/85">ຍັງບໍ່ມີຂໍ້ມູນ</p>
            ) : (
              <div className="space-y-8">
                <button
                  type="button"
                  onClick={() =>
                    leadHero.linked
                      ? navigate({ to: "/members", search: { member: leadHero.id } })
                      : navigate({ to: "/leadership" })
                  }
                  className="flex w-full flex-wrap items-center gap-5 text-left"
                >
                  <Portrait photo={leadHero.photo} initials={leadHero.initials} size="lg" />
                  <span className="min-w-0 space-y-1">
                    <span className="block text-2xl font-bold">{leadHero.name}</span>
                    <span className="block text-primary-foreground/90">{leadHero.position}</span>
                    <span className="block text-sm text-primary-foreground/80">
                      {[leadHero.gen, leadHero.branch].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </button>
                {leadOthers.length > 0 && (
                  <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
                    {leadOthers.map((l, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() =>
                          l.linked
                            ? navigate({ to: "/members", search: { member: l.id } })
                            : navigate({ to: "/leadership" })
                        }
                        className="flex flex-col items-center gap-2 text-center"
                      >
                        <Portrait photo={l.photo} initials={l.initials} />
                        <span className="text-sm font-semibold leading-snug">{l.name}</span>
                        <span className="text-xs text-primary-foreground/80">{l.position}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="flex flex-col justify-center gap-3 bg-[#08427f] px-6 py-12 md:px-10">
            <h2 className="text-2xl font-bold">ກິດຈະກຳຕໍ່ໄປ</h2>
            <p className="flex items-center gap-2 text-xs text-primary-foreground/80">
              <span className="h-px w-8 bg-white/60" />
              Upcoming
            </p>
            {nextEvent ? (
              <>
                <p className="mt-3 text-lg font-semibold">{nextEvent.title}</p>
                <p className="text-sm text-primary-foreground/85">
                  {formatLaoDate(nextEvent.date)}
                  {nextEvent.time ? ` · ${nextEvent.time}` : ""}
                  {nextEvent.location ? ` · ${nextEvent.location}` : ""}
                </p>
                <p className="text-sm text-primary-foreground/85">{relativeDay(nextEvent.date)}</p>
              </>
            ) : (
              <p className="mt-3 text-sm text-primary-foreground/85">ຍັງບໍ່ມີກິດຈະກຳທີ່ກຳລັງຈະມາ</p>
            )}
            <Link
              to="/activities"
              className="mt-4 inline-flex items-center gap-2 self-start rounded-md bg-white px-4 py-2 text-sm font-semibold text-primary hover:bg-white/90"
            >
              ເບິ່ງທັງໝົດ <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Activities + elders */}
      <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-10 px-4 py-14 md:px-8 lg:grid-cols-2">
        <section className="min-w-0">
          <HomeHeading title="ກິດຈະກຳ" sub="Clan Activities" to="/activities" />
          {eventsPreview.length === 0 ? (
            <EmptyNote text="ຍັງບໍ່ມີກິດຈະກຳ" />
          ) : (
            <ul className="divide-y rounded-lg border bg-card">
              {eventsPreview.map((e) => (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => navigate({ to: "/activities" })}
                    className="group flex w-full items-center gap-4 px-4 py-3 text-left"
                  >
                    <DateTile
                      date={e.date}
                      className="border-0 bg-primary [&_span]:text-primary-foreground"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className="font-semibold leading-snug group-hover:text-primary">
                          {e.title}
                        </span>
                        <RelativeChip date={e.date} />
                      </span>
                      <span className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                        {e.time && <span>{e.time}</span>}
                        {e.location && <span>{e.location}</span>}
                        <span>{e.count} ຄົນເຂົ້າຮ່ວມ</span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="min-w-0">
          <HomeHeading title="ຜູ້ອາວຸໂສ" sub="Clan Elders" to="/elders" />
          {eldersPreview.length === 0 ? (
            <EmptyNote text="ຍັງບໍ່ມີຂໍ້ມູນ" />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {eldersPreview.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => navigate({ to: "/elders" })}
                  className="flex items-center gap-4 rounded-lg border bg-card p-4 text-left hover:border-primary"
                >
                  <Portrait photo={e.photo} initials={e.initials} size="sm" />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{e.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {[e.role, e.gen].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Finance summary */}
      <section className="border-y bg-primary-subtle/60">
        <div className="mx-auto max-w-7xl px-4 py-14 md:px-8">
          <HomeHeading title="ສະຫຼຸບການເງິນ" sub="Clan Finance" to="/finance" center />
          {!canSeeMoney ? (
            <FinanceUnavailable state={finState} compact />
          ) : (
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[
                { label: "ຍອດຄົງເຫຼືອ", value: formatKip(balance) },
                { label: "ລາຍຮັບ", value: formatKip(income) },
                { label: "ລາຍຈ່າຍ", value: formatKip(expense) },
                { label: "ທຸລະກຳ", value: String(txns.length) },
              ].map((f) => (
                <div
                  key={f.label}
                  className="rounded-lg bg-primary px-5 py-6 text-center text-primary-foreground"
                >
                  <p className="text-sm text-primary-foreground/85">{f.label}</p>
                  <p className="mt-1 text-xl font-bold tabular-nums md:text-2xl">{f.value}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Clan in numbers */}
      <div className="mx-auto w-full max-w-7xl space-y-14 px-4 py-14 md:px-8">
        <section>
          <HomeHeading title="ສະຖິຕິຕະກູນ" sub="Clan in Numbers" to="/members" />
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-6">
            {statCircles.map((s, i) => (
              <button
                key={i}
                type="button"
                onClick={() => navigate({ to: s.to })}
                className="mx-auto flex aspect-square w-full max-w-[150px] flex-col items-center justify-center rounded-full border-2 border-dashed border-primary/35 p-3 text-center hover:border-primary"
              >
                <span className="text-3xl font-bold text-primary tabular-nums">{s.value}</span>
                <span className="text-xs font-semibold">{s.label}</span>
                <span className="line-clamp-1 text-[10px] text-muted-foreground">{s.growth}</span>
              </button>
            ))}
          </div>
          <div className="mt-10 grid grid-cols-1 gap-8 rounded-lg border bg-card p-6 md:grid-cols-3">
            <div>
              <p className="mb-3 border-l-2 border-primary pl-2 text-xs font-semibold text-muted-foreground">
                ສະມາຊິກຕາມ Phaj
              </p>
              <BarChart data={monthData} />
            </div>
            <div>
              <p className="mb-3 border-l-2 border-primary pl-2 text-xs font-semibold text-muted-foreground">
                ສັດສ່ວນເພດ
              </p>
              <div className="flex items-center gap-5">
                <DonutChart segments={genderData} />
                <div className="space-y-1.5 text-sm">
                  {genderData.map((g) => (
                    <div key={g.label} className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: g.color }} />
                      {g.label}
                      <span className="font-semibold tabular-nums">{g.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div>
              <p className="mb-3 border-l-2 border-primary pl-2 text-xs font-semibold text-muted-foreground">
                ກິດຈະກຳ 6 ເດືອນຍ້ອນຫຼັງ
              </p>
              <BarChart data={monthsArr} />
            </div>
          </div>
        </section>

        <section>
          <HomeHeading title="ສະມາຊິກໃໝ່" sub="New Members" to="/members" />
          {recentMembers.length === 0 ? (
            <EmptyNote text="ຍັງບໍ່ມີສະມາຊິກ" />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {recentMembers.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => navigate({ to: "/members", search: { member: m.id } })}
                  className="flex items-center gap-3 rounded-lg border bg-card p-4 text-left hover:border-primary"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                    {m.initials}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{m.name}</span>
                    <span className="block text-xs text-muted-foreground">{m.gen}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

// Section heading on the homepage: blue title, small English label, "ເບິ່ງທັງໝົດ" link.
function HomeHeading({
  title,
  sub,
  to,
  onDark = false,
  center = false,
}: {
  title: string;
  sub: string;
  to?: string;
  onDark?: boolean;
  center?: boolean;
}) {
  return (
    <div
      className={`mb-6 flex gap-4 ${center ? "flex-col items-center text-center" : "items-end justify-between"}`}
    >
      <div>
        <h2
          className={`text-2xl font-bold md:text-[28px] ${onDark ? "text-white" : "text-primary"}`}
        >
          {title}
        </h2>
        <p
          className={`mt-1 flex items-center gap-2 text-xs ${center ? "justify-center" : ""} ${onDark ? "text-white/80" : "text-muted-foreground"}`}
        >
          <span className={`h-px w-8 ${onDark ? "bg-white/60" : "bg-primary/50"}`} />
          {sub}
        </p>
      </div>
      {to && (
        <Link
          to={to as never}
          className={`inline-flex shrink-0 items-center gap-1.5 text-sm font-medium ${onDark ? "text-white hover:underline" : "text-muted-foreground hover:text-primary"}`}
        >
          ເບິ່ງທັງໝົດ <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

function EmptyNote({ text, icon }: { text: string; icon?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
      {icon}
      {text}
    </div>
  );
}

// Photo when the record has a usable URL, else initials.
function Portrait({
  photo,
  initials,
  size = "md",
}: {
  photo?: string | null;
  initials: string;
  size?: "sm" | "md" | "lg";
}) {
  const box = { sm: "h-12 w-12 text-base", md: "h-20 w-20 text-xl", lg: "h-28 w-28 text-3xl" }[
    size
  ];
  const src = photo && /^https?:\/\//.test(photo) ? photo : null;
  return src ? (
    <img
      src={src}
      alt=""
      loading="lazy"
      className={`${box} shrink-0 rounded-full object-cover ring-2 ring-white/70`}
    />
  ) : (
    <span
      className={`${box} flex shrink-0 items-center justify-center rounded-full bg-white/15 font-bold ring-2 ring-white/50 [.bg-card_&]:bg-primary/10 [.bg-card_&]:text-primary`}
    >
      {initials}
    </span>
  );
}
