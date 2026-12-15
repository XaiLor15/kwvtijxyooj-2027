import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { matchesSearchTokens, memberCodes } from "@/lib/search";
import { PortalHeading } from "@/components/portal/portal-section";
import { useMemo, useState } from "react";
import {
  HandCoins,
  Users,
  Building2,
  Home,
  Calendar,
  Filter,
  MapPin,
  Tag,
  Plus,
  Trash2,
  Download,
  Printer,
  Eye,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { SearchableMemberSelect } from "@/components/searchable-member-select";

import {
  PageContainer,
  PageHeader,
  StatCard,
  SectionCard,
  Toolbar,
  DataTable,
  type Column,
  StatusBadge,
  EmptyState,
  ConfirmDialog,
} from "@/components/enterprise";

import { useMembers, getMemberById } from "@/lib/members-data";
import { useFinanceReadState, useTransactions } from "@/lib/treasury-store";
import {
  addFundMember,
  removeFundMember,
  restoreFundMembers,
  useFundMembers,
} from "@/lib/fund-members-store";
import { usePermissions } from "@/lib/permissions";
import { activityParticipantStats, txMatchesMember } from "@/lib/fund-finance";
import { daysFromToday, formatLaoDate, relativeDay } from "@/lib/dates";
import { useEvents } from "@/lib/events-store";
import { formatKip, percent } from "@/lib/money";
import { Lock } from "lucide-react";
import { downloadCsv } from "@/lib/csv";

export const Route = createFileRoute("/fund-contributors")({
  head: () => ({
    meta: [
      { title: "ຜູ້ເຂົ້າຮ່ວມກອງທຶນ — ລະບົບຄຸ້ມຄອງຕະກູນ" },
      { name: "description", content: "ຜູ້ເຂົ້າຮ່ວມກອງທຶນ — ສະຫຼຸບຍອດບໍລິຈາກ" },
    ],
  }),
  component: FundContributorsPage,
});

const ALL = "__ALL__";
const fmt = (n: number) => formatKip(n);
const code = (id?: number) => (id ? `M${String(id).padStart(4, "0")}` : "");
/** "-" and blanks mean unknown. */
const known = (v?: string | null) => (v && v.trim() && v.trim() !== "-" ? v.trim() : "");

function initials(name: string) {
  if (!name) return "?";
  const parts = String(name).trim().split(/\s+/);
  const last = parts[parts.length - 1] || "";
  const first = parts[parts.length - 2] || parts[0] || "";
  return (first[0] || "") + (last[0] || "");
}

function FundContributorsPage() {
  const perms = usePermissions();
  const canCreate = perms.canCreate("fund");
  const canDelete = perms.canDelete("fund");
  const navigate = useNavigate();
  // Finance is public to read; amounts are hidden only while they cannot be loaded,
  // so nobody is shown 0 ₭.
  const finState = useFinanceReadState();
  const canSeeMoney = finState === "ok";
  const events = useEvents();

  const members = useMembers();
  const transactions = useTransactions();
  const fundMembers = useFundMembers();

  const [search, setSearch] = useState("");
  const [province, setProvince] = useState<string>(ALL);
  const [district, setDistrict] = useState<string>(ALL);
  const [status, setStatus] = useState<string>(ALL);

  // Add dialog
  const [addOpen, setAddOpen] = useState(false);
  const [addMemberId, setAddMemberId] = useState<number | null>(null);
  const [addStatus, setAddStatus] = useState("active");
  const [addNote, setAddNote] = useState("");
  const [addDate, setAddDate] = useState(new Date().toISOString().slice(0, 10));

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = useState<Row | null>(null);
  const [cascade, setCascade] = useState(false);

  // ── Derived data ────────────────────────────────────────────────────────
  const donations = useMemo(
    () => transactions.filter((t) => t.direction === "income"),
    [transactions],
  );

  const membersById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  /**
   * Rows: one row per enrolled fund member. Financial figures are DERIVED
   * from income transactions in Finance — both "ຄ່າທຳນຽມ" and "ບໍລິຈາກ"
   * types count. A transaction is credited to a fund member either by
   * explicit memberId link, or (fallback) by contributor name match.
   */
  // Per member, across all activities: what was asked, what is still owed.
  const obligations = useMemo(() => {
    const out = new Map<
      number,
      { expected: number; owed: number; paidEvents: number; events: number }
    >();
    const active = fundMembers.filter((f) => f.status === "active");
    for (const ev of events) {
      const st = activityParticipantStats({
        event: ev,
        activeFundMembers: active,
        membersById,
        transactions,
        ignoreJoinDate: true,
      });
      if (st.perMember <= 0) continue;
      for (const r of st.rows) {
        const cur = out.get(r.member.id) ?? { expected: 0, owed: 0, paidEvents: 0, events: 0 };
        cur.expected += r.expected;
        cur.owed += Math.max(0, r.expected - (r.donation?.amount || 0));
        cur.events += 1;
        if (r.status === "paid") cur.paidEvents += 1;
        out.set(r.member.id, cur);
      }
    }
    return out;
  }, [events, fundMembers, membersById, transactions]);

  const rows = useMemo(() => {
    return fundMembers.map((fm) => {
      const member = membersById.get(fm.memberId);
      let total = 0;
      let count = 0;
      let lastDate = "";
      for (const t of donations) {
        if (txMatchesMember(t, member)) {
          total += Math.abs(t.amount);
          count += 1;
          if (String(t.date) > lastDate) lastDate = String(t.date);
        }
      }
      const ob = obligations.get(fm.memberId) ?? { expected: 0, owed: 0, paidEvents: 0, events: 0 };
      return {
        lastDate,
        expected: ob.expected,
        owed: ob.owed,
        paidEvents: ob.paidEvents,
        events: ob.events,
        id: fm.id,
        fundMemberId: fm.id,
        memberId: fm.memberId,
        member,
        joinedAt: fm.joinedAt,
        status: fm.status,
        note: fm.note,
        total,
        count,
      };
    });
  }, [fundMembers, donations, membersById, obligations]);

  const provinces = useMemo(
    () =>
      Array.from(
        new Set(rows.map((r) => r.member?.province).filter((p): p is string => !!p)),
      ).sort(),
    [rows],
  );
  const districts = useMemo(
    () =>
      Array.from(
        new Set(
          rows
            .filter((r) => province === ALL || r.member?.province === province)
            .map((r) => r.member?.district)
            .filter((d): d is string => !!d),
        ),
      ).sort(),
    [rows, province],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (province !== ALL && r.member?.province !== province) return false;
      if (district !== ALL && r.member?.district !== district) return false;
      if (status !== ALL && r.status !== status) return false;
      if (q) {
        if (
          !matchesSearchTokens(
            q,
            r.member?.name,
            r.member?.nickname,
            r.member?.village,
            r.member?.phone,
            code(r.memberId),
            ...memberCodes(r.memberId),
          )
        )
          return false;
      }
      return true;
    });
  }, [rows, search, province, district, status]);

  const totals = useMemo(() => {
    const active = filtered.filter((r) => r.status === "active").length;
    const total = filtered.reduce((s, r) => s + r.total, 0);
    const provincesCount = new Set(filtered.map((r) => known(r.member?.province)).filter(Boolean))
      .size;
    const villagesCount = new Set(filtered.map((r) => known(r.member?.village)).filter(Boolean))
      .size;
    const owed = filtered.reduce((s, r) => s + r.owed, 0);
    const owing = filtered.filter((r) => r.owed > 0).length;
    const expected = filtered.reduce((s, r) => s + r.expected, 0);
    const recent = filtered.filter((r) => {
      const d = daysFromToday(r.joinedAt);
      return d != null && d <= 0 && d >= -30;
    }).length;
    return { active, total, provincesCount, villagesCount, owed, owing, expected, recent };
  }, [filtered]);

  // ── Add participant ─────────────────────────────────────────────────────
  const submitAdd = () => {
    if (!canCreate) {
      toast.error("ທ່ານບໍ່ມີສິດເພີ່ມຜູ້ເຂົ້າຮ່ວມ");
      return;
    }
    if (!addMemberId) {
      toast.error("ກະລຸນາເລືອກສະມາຊິກ");
      return;
    }
    // Duplicate detection — the store already updates in place, but warn the user.
    const existing = fundMembers.find((f) => f.memberId === addMemberId);
    const result = addFundMember({
      memberId: addMemberId,
      joinedAt: addDate,
      status: addStatus,
      note: addNote?.trim() || "",
    });
    if (!result) return; // permission rejected
    const m = getMemberById(addMemberId);
    toast.success(
      existing
        ? `ອັບເດດຂໍ້ມູນ ${m?.name || "ສະມາຊິກ"} ໃນກອງທຶນແລ້ວ`
        : `ເພີ່ມ ${m?.name || "ສະມາຊິກ"} ເຂົ້າກອງທຶນແລ້ວ`,
    );
    setAddOpen(false);
    setAddMemberId(null);
    setAddStatus("active");
    setAddNote("");
    setAddDate(new Date().toISOString().slice(0, 10));
  };

  // ── Delete participant ──────────────────────────────────────────────────
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    if (!canDelete) {
      toast.error("ທ່ານບໍ່ມີສິດລຶບ");
      setDeleteTarget(null);
      return;
    }
    const target = deleteTarget;
    const useCascade = cascade;
    setDeleteTarget(null);
    setCascade(false);
    const name = target.member?.name || "ຜູ້ເຂົ້າຮ່ວມ";
    const { ok, snapshot, deletedDonations } = await removeFundMember(target.memberId, {
      cascade: useCascade,
    });
    if (!ok) return; // the store already showed the error
    if (useCascade) {
      // Deleted ledger rows cannot be restored from here, so no undo is offered.
      if ((deletedDonations ?? 0) < 0)
        toast.warning(`ລຶບ ${name} ອອກຈາກກອງທຶນແລ້ວ ແຕ່ລຶບປະຫວັດການບໍລິຈາກບໍ່ສຳເລັດ`);
      else toast.success(`ລຶບ ${name} ແລະ ລາຍຮັບ ${deletedDonations} ລາຍການແລ້ວ`);
      return;
    }
    toast.success(`ລຶບ ${name} ອອກຈາກກອງທຶນແລ້ວ (ຮັກສາປະຫວັດການບໍລິຈາກ)`, {
      action: {
        label: "ຍົກເລີກ",
        onClick: () => {
          void restoreFundMembers(snapshot);
          toast.info("ຍົກເລີກແລ້ວ");
        },
      },
    });
  };

  // ── Export ──────────────────────────────────────────────────────────────
  const doExport = () => {
    if (!filtered.length) return;
    const rowsCsv = filtered.map((r) => ({
      ຊື່: r.member?.name || "",
      ຊື່ຫຍໍ້: r.member?.nickname || "",
      ແຂວງ: r.member?.province || "",
      ເມືອງ: r.member?.district || "",
      ບ້ານ: r.member?.village || "",
      ວັນເຂົ້າຮ່ວມ: r.joinedAt || "",
      ລະຫັດ: code(r.memberId),
      ສະຖານະ: r.status === "active" ? "ໃຊ້ງານ" : "ຢຸດຊົ່ວຄາວ",
      ...(canSeeMoney
        ? {
            ຈຳນວນຄັ້ງ: r.count,
            ຍອດລວມ: r.total,
            ຕ້ອງຈ່າຍ: r.expected,
            ຍັງຂາດ: r.owed,
            ຈ່າຍລ່າສຸດ: r.lastDate,
          }
        : {}),
      ໝາຍເຫດ: r.note || "",
    }));
    downloadCsv("fund-contributors.csv", rowsCsv);
  };

  // ── Columns ─────────────────────────────────────────────────────────────
  type Row = (typeof rows)[number];
  const columns: Column<Row>[] = [
    {
      key: "member",
      header: "ສະມາຊິກ",
      sortValue: (r) => r.member?.name || "",
      cell: (r) => (
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
            {initials(r.member?.name ?? "")}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-foreground">
              {r.member?.name || "—"}
            </div>
            <div className="truncate text-xs text-muted-foreground">
              {[code(r.memberId), r.member?.nickname, r.member ? `Phaj ${r.member.gen}` : ""]
                .filter(Boolean)
                .join(" · ")}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: "location",
      header: "ພື້ນທີ່",
      sortValue: (r) => `${r.member?.province || ""} ${r.member?.district || ""}`,
      cell: (r) => (
        <div className="text-xs leading-tight">
          {known(r.member?.village) || known(r.member?.district) || known(r.member?.province) ? (
            <>
              <div className="text-foreground">
                {known(r.member?.village) ? `ບ້ານ${known(r.member?.village)}` : "—"}
              </div>
              <div className="text-muted-foreground">
                {[known(r.member?.district), known(r.member?.province)].filter(Boolean).join(", ")}
              </div>
            </>
          ) : (
            <span className="text-muted-foreground/70">ບໍ່ມີຂໍ້ມູນ</span>
          )}
        </div>
      ),
    },
    {
      key: "joinedAt",
      header: "ວັນເຂົ້າຮ່ວມ",
      sortValue: (r) => r.joinedAt || "",
      cell: (r) => (
        <div className="text-xs leading-tight" title={formatLaoDate(r.joinedAt)}>
          <div className="tabular-nums text-foreground">{formatLaoDate(r.joinedAt, false)}</div>
          <div className="text-muted-foreground">{relativeDay(r.joinedAt)}</div>
        </div>
      ),
    },
    {
      key: "status",
      header: "ສະຖານະ",
      sortValue: (r) => r.status,
      cell: (r) => (
        <StatusBadge
          tone={r.status === "active" ? "success" : r.status === "inactive" ? "neutral" : "warning"}
        >
          {r.status === "active" ? "ໃຊ້ງານ" : r.status === "inactive" ? "ຢຸດຊົ່ວຄາວ" : r.status}
        </StatusBadge>
      ),
    },
    ...(canSeeMoney
      ? ([
          {
            key: "total",
            header: "ຈ່າຍແລ້ວ",
            align: "right" as const,
            sortValue: (r: Row) => r.total,
            cell: (r: Row) => (
              <div className="text-right leading-tight">
                <div className="tabular-nums text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                  {fmt(r.total)}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {r.count} ຄັ້ງ{r.lastDate ? ` · ລ່າສຸດ ${relativeDay(r.lastDate)}` : ""}
                </div>
              </div>
            ),
          },
          {
            key: "owed",
            header: "ຍັງຂາດ",
            align: "right" as const,
            sortValue: (r: Row) => r.owed,
            cell: (r: Row) =>
              r.events === 0 ? (
                <span className="text-xs text-muted-foreground">—</span>
              ) : (
                <div className="text-right leading-tight">
                  <div
                    className={`tabular-nums text-sm font-semibold ${r.owed ? "text-destructive" : "text-success"}`}
                  >
                    {r.owed ? fmt(r.owed) : "ຄົບແລ້ວ"}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    ຈ່າຍຄົບ {r.paidEvents}/{r.events} ກິດຈະກຳ
                  </div>
                </div>
              ),
          },
        ] as Column<Row>[])
      : []),
    {
      key: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right" as const,
      cell: (r) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            aria-label="ເບິ່ງລາຍລະອຽດ"
            onClick={() => {
              if (r.member?.id) {
                void navigate({ to: "/members", search: { member: r.member.id } });
              }
            }}
          >
            <Eye className="h-3.5 w-3.5" />
          </Button>
          {canDelete && (
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
              aria-label="ລຶບຜູ້ເຂົ້າຮ່ວມ"
              onClick={() => setDeleteTarget(r)}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <PageContainer className="space-y-4">
      <PageHeader
        icon={<HandCoins className="h-5 w-5" />}
        title="ຜູ້ເຂົ້າຮ່ວມກອງທຶນ"
        description="ລາຍຊື່ຜູ້ເຂົ້າຮ່ວມກອງທຶນຕະກູນ ພ້ອມຍອດທີ່ຈ່າຍແລ້ວ ແລະ ຍັງຂາດ"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={doExport}>
              <Download className="h-4 w-4 mr-1" /> ດາວໂຫຼດ CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4 mr-1" /> ພິມ
            </Button>
            {canCreate && (
              <Button size="sm" onClick={() => setAddOpen(true)}>
                <Plus className="h-4 w-4 mr-1" /> ເພີ່ມຜູ້ເຂົ້າຮ່ວມ
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          icon={<Users className="h-4 w-4" />}
          label="ຜູ້ເຂົ້າຮ່ວມທັງໝົດ"
          value={filtered.length}
          hint={`ໃຊ້ງານ ${totals.active}${filtered.length - totals.active ? ` · ຢຸດ ${filtered.length - totals.active}` : ""}${totals.recent ? ` · ໃໝ່ 30 ມື້ ${totals.recent}` : ""}`}
        />
        {canSeeMoney ? (
          <>
            <StatCard
              icon={<HandCoins className="h-4 w-4" />}
              label="ຍອດບໍລິຈາກລວມ"
              value={fmt(totals.total)}
              hint={
                filtered.length
                  ? `ສະເລ່ຍ ${fmt(Math.round(totals.total / filtered.length))} / ຄົນ`
                  : undefined
              }
            />
            <StatCard
              icon={<Tag className="h-4 w-4" />}
              label="ຍັງຂາດ (ກິດຈະກຳ)"
              value={fmt(totals.owed)}
              hint={
                totals.expected
                  ? `${totals.owing} ຄົນ · ເກັບໄດ້ ${percent(totals.expected - totals.owed, totals.expected)}%`
                  : "ບໍ່ມີກິດຈະກຳທີ່ກຳນົດເງິນ"
              }
            />
          </>
        ) : (
          <div className="col-span-1 flex items-center gap-3 rounded-xl border border-dashed bg-card p-4 text-xs text-muted-foreground md:col-span-2">
            <Lock className="h-4 w-4 shrink-0" />
            {finState === "loading"
              ? "ກຳລັງໂຫຼດຍອດເງິນ…"
              : finState === "denied"
                ? "ຖານຂໍ້ມູນຍັງບໍ່ເປີດໃຫ້ເບິ່ງຍອດເງິນ (ຕ້ອງອັບເດດຖານຂໍ້ມູນ)"
                : "ໂຫຼດຍອດເງິນບໍ່ສຳເລັດ — ລອງໂຫຼດໜ້າໃໝ່"}
          </div>
        )}
        <StatCard
          icon={<Building2 className="h-4 w-4" />}
          label="ພື້ນທີ່"
          value={`${totals.provincesCount} ແຂວງ`}
          hint={`${totals.villagesCount} ບ້ານ`}
        />
      </div>

      <SectionCard bodyClassName="p-3">
        <Toolbar search={search} onSearchChange={setSearch} searchPlaceholder="ຄົ້ນຫາຊື່, ລະຫັດ, ບ້ານ...">
          <Select
            value={province}
            onValueChange={(v) => {
              setProvince(v);
              setDistrict(ALL);
            }}
          >
            <SelectTrigger className="w-[160px]" aria-label="ແຂວງ">
              <MapPin className="h-4 w-4 mr-1" />
              <SelectValue placeholder="ທຸກແຂວງ" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>ທຸກແຂວງ</SelectItem>
              {provinces.map((p) => (
                <SelectItem key={p} value={p}>
                  {p}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={district} onValueChange={setDistrict}>
            <SelectTrigger className="w-[160px]" aria-label="ເມືອງ">
              <Building2 className="h-4 w-4 mr-1" />
              <SelectValue placeholder="ທຸກເມືອງ" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>ທຸກເມືອງ</SelectItem>
              {districts.map((d) => (
                <SelectItem key={d} value={d}>
                  {d}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-[140px]" aria-label="ສະຖານະ">
              <Filter className="h-4 w-4 mr-1" />
              <SelectValue placeholder="ທຸກສະຖານະ" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>ທຸກສະຖານະ</SelectItem>
              <SelectItem value="active">ໃຊ້ງານ</SelectItem>
              <SelectItem value="inactive">ຢຸດຊົ່ວຄາວ</SelectItem>
            </SelectContent>
          </Select>
        </Toolbar>
      </SectionCard>

      <PortalHeading
        flush
        title="ລາຍຊື່ຜູ້ເຂົ້າຮ່ວມ"
        actions={<span className="text-xs text-muted-foreground">{filtered.length} ຄົນ</span>}
      />
      <SectionCard bodyClassName="p-3" className={filtered.length === 0 ? "" : "hidden md:block"}>
        {filtered.length === 0 ? (
          <EmptyState
            icon={<HandCoins className="h-6 w-6" />}
            title="ບໍ່ພົບຜູ້ເຂົ້າຮ່ວມກອງທຶນ"
            description={
              rows.length === 0
                ? "ຍັງບໍ່ມີສະມາຊິກກອງທຶນ ກົດ 'ເພີ່ມຜູ້ເຂົ້າຮ່ວມ' ເພື່ອເລີ່ມຕົ້ນ"
                : "ບໍ່ພົບຕາມເງື່ອນໄຂການຄົ້ນຫາ ລອງລ້າງຕົວກອງ"
            }
            action={
              canCreate ? (
                <Button size="sm" onClick={() => setAddOpen(true)}>
                  <UserPlus className="h-4 w-4 mr-1" /> ເພີ່ມຜູ້ເຂົ້າຮ່ວມ
                </Button>
              ) : undefined
            }
          />
        ) : (
          <DataTable
            columns={columns}
            rows={filtered}
            getRowKey={(r) => r.id}
            pageSize={15}
            emptyTitle="ບໍ່ພົບຜູ້ເຂົ້າຮ່ວມ"
          />
        )}
      </SectionCard>

      {/* Mobile card view (visible below md, mirrors table content) */}
      <div className="md:hidden space-y-2">
        {filtered.map((r) => (
          <SectionCard key={r.id} bodyClassName="p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {initials(r.member?.name ?? "")}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{r.member?.name || "—"}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {[code(r.memberId), known(r.member?.village), known(r.member?.province)]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                </div>
              </div>
              <StatusBadge tone={r.status === "active" ? "success" : "neutral"}>
                {r.status === "active" ? "ໃຊ້ງານ" : "ຢຸດຊົ່ວຄາວ"}
              </StatusBadge>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2 text-xs">
              <span className="text-muted-foreground">
                ເຂົ້າຮ່ວມ {relativeDay(r.joinedAt) || r.joinedAt || "—"}
              </span>
              {canSeeMoney && (
                <span className="text-right">
                  <span className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {fmt(r.total)}
                  </span>
                  {r.owed > 0 && (
                    <span className="ml-2 tabular-nums text-destructive">ຂາດ {fmt(r.owed)}</span>
                  )}
                </span>
              )}
            </div>
            {canDelete && (
              <div className="mt-2 flex justify-end">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive"
                  onClick={() => setDeleteTarget(r)}
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1" /> ລຶບ
                </Button>
              </div>
            )}
          </SectionCard>
        ))}
      </div>

      {/* Add dialog — enrollment only. NO money fields. */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>ເພີ່ມຜູ້ເຂົ້າຮ່ວມກອງທຶນ</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>ສະມາຊິກ</Label>
              <SearchableMemberSelect
                value={addMemberId}
                onChange={setAddMemberId}
                placeholder="ຄົ້ນຫາສະມາຊິກ..."
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>ວັນເຂົ້າຮ່ວມ</Label>
                <Input type="date" value={addDate} onChange={(e) => setAddDate(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>ສະຖານະ</Label>
                <Select value={addStatus} onValueChange={setAddStatus}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">ໃຊ້ງານ</SelectItem>
                    <SelectItem value="inactive">ຢຸດຊົ່ວຄາວ</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>ໝາຍເຫດ (ທາງເລືອກ)</Label>
              <Textarea
                rows={2}
                value={addNote}
                onChange={(e) => setAddNote(e.target.value)}
                placeholder="ໝາຍເຫດ..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>
              ຍົກເລີກ
            </Button>
            <Button onClick={submitAdd}>ບັນທຶກ</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm — cascade opt-in */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => {
          if (!v) {
            setDeleteTarget(null);
            setCascade(false);
          }
        }}
        title={`ລຶບ "${deleteTarget?.member?.name || "ຜູ້ເຂົ້າຮ່ວມ"}" ອອກຈາກກອງທຶນ?`}
        description={
          <div className="space-y-3">
            <p>
              ໂດຍຄ່າເລີ່ມຕົ້ນ ຂໍ້ມູນການບໍລິຈາກ ແລະ ບັນທຶກການເງິນ ຈະ
              <strong> ຖືກຮັກສາໄວ້ </strong>
              ເພື່ອຄວາມສົມບູນຂອງລາຍງານ.
            </p>
            {deleteTarget && deleteTarget.count > 0 && (
              <label className="flex items-start gap-2 text-xs text-foreground">
                <Checkbox
                  checked={cascade}
                  onCheckedChange={(v) => setCascade(!!v)}
                  className="mt-0.5"
                />
                <span>
                  ລຶບແບບ Cascade — ລົບ {deleteTarget.count} ລາຍການບໍລິຈາກອອກນຳ (ຈະມີຜົນຕໍ່ດັດຊະນີການເງິນ ແລະ
                  Dashboard)
                </span>
              </label>
            )}
          </div>
        }
        confirmLabel="ຢືນຢັນລຶບ"
        onConfirm={confirmDelete}
        destructive
      />
    </PageContainer>
  );
}
