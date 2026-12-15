import { useMemo, useState } from "react";
import { SearchInput } from "@/components/search-input";
import { matchesSearchTokens, memberCodes } from "@/lib/search";
import { PortalHeading } from "@/components/portal/portal-section";
import { BackToHomeButton } from "@/components/enterprise/back-to-home-button";
import { ConfirmDialog } from "@/components/enterprise/confirm-dialog";
import { AddLeaderModal } from "@/components/leadership/add-leader-modal";
import { DetailPanel } from "@/components/leadership/detail-panel";
import { EditLeaderModal } from "@/components/leadership/edit-leader-modal";
import { LeaderHeroCard } from "@/components/leadership/leader-hero-card";
import { LeaderRankRow } from "@/components/leadership/leader-rank-row";
import {
  LEADER_SECTION_META,
  Leader,
  NewLeader,
  PALETTE,
  computeLeadershipStats,
  deriveInitials,
  rankLeader,
} from "@/components/leadership/shared";
import { StatCard } from "@/components/leadership/stat-card";
import { downloadCsv } from "@/lib/csv";
import {
  addLeader as addLeaderStore,
  deleteLeader as deleteLeaderStore,
  updateLeader as updateLeaderStore,
  useLeaders,
} from "@/lib/leadership-store";
import { useMembers } from "@/lib/members-data";
import { usePermissions } from "@/lib/permissions";
import { stringList, textOf } from "@/lib/utils";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Calendar, Megaphone, Printer, Search, Upload, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/leadership")({
  head: () => ({
    meta: [
      { title: "ຄະນະນຳ — ລະບົບຄຸ້ມຄອງຕະກູນ" },
      { name: "description", content: "ຄະນະນຳ — ລະບົບຄຸ້ມຄອງຂໍ້ມູນຕະກູນ" },
      { property: "og:title", content: "ຄະນະນຳ — ລະບົບຄຸ້ມຄອງຕະກູນ" },
      { property: "og:description", content: "ຄະນະນຳ — ລະບົບຄຸ້ມຄອງຂໍ້ມູນຕະກູນ" },
    ],
  }),
  component: LeadershipPage,
});

function LeadershipPage() {
  const navigate = useNavigate();
  const perms = usePermissions();
  const canCreateLeader = perms.canCreate("leadership");
  const canEditLeader = perms.canEdit("leadership");
  const canDeleteLeader = perms.canDelete("leadership");
  const viewMember = (id?: number) => {
    if (id) navigate({ to: "/members", search: { member: id } });
  };
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [selectedLeader, setSelectedLeader] = useState<Leader | null>(null);

  // Single source of truth: the leadership table in the database (realtime).
  const rows = useLeaders();
  const members = useMembers();
  const leaders = useMemo<Leader[]>(() => {
    const byId = new Map(members.map((m) => [m.id, m]));
    return rows.map((r) => {
      const m = r.memberId ? byId.get(r.memberId) : undefined;
      return {
        ...(r as unknown as Leader),
        id: r.id,
        name: r.name,
        position: r.position,
        memberId: r.memberId,
        branch: r.branch,
        active: r.active,
        lineage: textOf(r.lineage) || r.branch || "",
        image: r.photo ?? textOf(r.image),
        status: (textOf(r.status) || "active") as Leader["status"],
        department: r.department ?? "",
        bio: r.bio ?? "",
        achievements: stringList(r.achievements),
        initials: textOf(r.initials) || deriveInitials(r.name || ""),
        color: textOf(r.color) || PALETTE[Number(r.id) % PALETTE.length],
        generation: textOf(r.generation),
        startYear: Number(r.startYear) || 0,
        endYear: Number(r.endYear) || undefined,
        memberGen: m?.gen,
        memberAge: m?.age,
        village: m?.village || "",
      } as Leader;
    });
  }, [rows, members]);

  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<Leader | null>(null);
  const [showInactive, setShowInactive] = useState(false);

  const addLeader = (l: NewLeader) => addLeaderStore(l as Parameters<typeof addLeaderStore>[0]);
  const [deletingLeader, setDeletingLeader] = useState<Leader | null>(null);
  const requestRemoveLeader = (l: Leader) => setDeletingLeader(l);
  const confirmRemoveLeader = async () => {
    const l = deletingLeader;
    if (!l) return;
    setSelectedLeader(null);
    setDeletingLeader(null);
    const ok = await deleteLeaderStore(l.id);
    if (ok) toast.success("ລຶບຄະນະນຳສຳເລັດ");
  };

  const exportLeaders = () => {
    const rows = filtered.map((l) => ({
      ຊື່: l.name,
      ຕຳແໜ່ງ: l.position,
      ພາກສ່ວນ: l.department,
      ກຸ່ມ: l.branch,
      ສະຖານະ: l.active === false ? "ບໍ່ເຄື່ອນໄຫວ" : "ເຄື່ອນໄຫວ",
      ...(perms.isAuthenticated ? { ເບີໂທ: l.phone ?? "" } : {}),
    }));
    if (!downloadCsv("leadership.csv", rows)) toast.error("ບໍ່ມີຂໍ້ມູນໃຫ້ export");
  };

  const filtered = leaders.filter((l) => {
    const matchSearch = matchesSearchTokens(search, l.name, l.position, l.department, l.lineage);
    const matchStatus = filterStatus === "all" || l.status === filterStatus;
    const matchActive = showInactive || l.active !== false;
    return matchSearch && matchStatus && matchActive;
  });

  const quickActions = [
    { Icon: UserPlus, label: "ເພີ່ມຜູ້ນຳ" },
    { Icon: Megaphone, label: "ສ້າງປະກາດ" },
    { Icon: Calendar, label: "ຈັດກອງປະຊຸມ" },
    { Icon: Printer, label: "ພິມລາຍງານ" },
    { Icon: Upload, label: "Export ລາຍຊື່" },
  ];

  return (
    <>
      <style>{`
        @keyframes slideIn { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
      `}</style>

      <div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6 lg:p-8">
        {/* Back button */}
        <BackToHomeButton />

        {/* Page Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
              ຄະນະນຳ
            </h1>
            <p className="text-sm text-muted-foreground mt-1">ຂໍ້ມູນຄະນະນຳ ແລະ ຜູ້ບໍລິຫານຕະກູນ</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            {canCreateLeader && (
              <button
                onClick={() => setShowAdd(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold shadow-sm hover:bg-primary/90 transition-colors"
              >
                <UserPlus className="w-4 h-4" /> ເພີ່ມຄະນະນຳ
              </button>
            )}
            {canCreateLeader && (
              <button
                onClick={exportLeaders}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-border bg-background text-foreground text-sm font-semibold hover:bg-muted transition-colors"
              >
                <Upload className="w-4 h-4" /> Export
              </button>
            )}
            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-border bg-background text-foreground text-sm font-semibold hover:bg-muted transition-colors print:hidden"
            >
              <Printer className="w-4 h-4" /> ພິມ
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {computeLeadershipStats(leaders.filter((l) => l.active !== false)).map((s) => (
            <StatCard key={s.label} {...s} />
          ))}
        </div>

        {/* Search & Filter */}
        <div className="rounded-xl border bg-card shadow-sm p-4 flex flex-wrap gap-3 items-center">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="ຄົ້ນຫາຊື່, ຕຳແໜ່ງ, ພາກສ່ວນ, ສາຍ..."
            aria-label="ຄົ້ນຫາຄະນະນຳ"
            className="flex-1 min-w-[200px]"
          />
          <div className="flex gap-1.5 flex-wrap">
            {(["all", "active", "advisor", "former"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setFilterStatus(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                  filterStatus === s
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-muted-foreground border-border hover:bg-muted"
                }`}
              >
                {s === "all"
                  ? "ທັງໝົດ"
                  : s === "active"
                    ? "ດຳລົງຕຳແໜ່ງ"
                    : s === "advisor"
                      ? "ທີ່ປຶກສາ"
                      : "ອະດີດ"}
                <span className="ml-1.5 tabular-nums opacity-70">
                  {
                    leaders.filter(
                      (l) =>
                        (showInactive || l.active !== false) && (s === "all" || l.status === s),
                    ).length
                  }
                </span>
              </button>
            ))}
            {canEditLeader && (
              <button
                onClick={() => setShowInactive((v) => !v)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                  showInactive
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-muted-foreground border-border hover:bg-muted"
                }`}
              >
                ລວມທີ່ເຊື່ອງໄວ້
              </button>
            )}
          </div>
        </div>

        {/* Tab: Grid — ranked by leadership priority (position hierarchy, then advisors, then former) */}
        {
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              ພົບ <strong className="text-foreground">{filtered.length}</strong> ລາຍການ
            </p>
            {filtered.length === 0 ? (
              <div className="rounded-xl border bg-card shadow-sm p-16 text-center text-muted-foreground">
                <Search className="w-10 h-10 mx-auto mb-3 opacity-40" />
                <p>ບໍ່ພົບຜົນການຄົ້ນຫາ</p>
              </div>
            ) : (
              (() => {
                const ranked = [...filtered].sort((a, b) => rankLeader(a) - rankLeader(b));
                // Only a serving leader is shown as the current head.
                const hero = ranked[0]?.status === "active" ? ranked[0] : null;
                const rest = hero ? ranked.slice(1) : ranked;
                return (
                  <div className="space-y-6">
                    {hero && (
                      <LeaderHeroCard
                        leader={hero}
                        onClick={() => setSelectedLeader(hero)}
                        onViewMember={viewMember}
                      />
                    )}
                    {(["active", "advisor", "former"] as const).map((status) => {
                      const group = rest.filter((l) => l.status === status);
                      if (!group.length) return null;
                      const meta = LEADER_SECTION_META[status];
                      return (
                        <section key={status} className="space-y-3">
                          <PortalHeading
                            flush
                            title={
                              <span className="inline-flex items-center gap-2">
                                <meta.Icon className="h-4 w-4" /> {meta.label}
                                <span className="ml-2 rounded bg-primary-foreground/20 px-1.5 py-0.5 align-middle text-xs font-semibold tabular-nums">
                                  {group.length + (hero && status === "active" ? 1 : 0)}
                                </span>
                              </span>
                            }
                          />
                          <div className="h-1" />
                          {group.map((leader) => (
                            <LeaderRankRow
                              key={leader.id}
                              leader={leader}
                              rank={ranked.indexOf(leader) + 1}
                              onClick={() => setSelectedLeader(leader)}
                              onViewMember={viewMember}
                              onEdit={canEditLeader ? (l) => setEditing(l) : undefined}
                              onDelete={canDeleteLeader ? (l) => requestRemoveLeader(l) : undefined}
                            />
                          ))}
                        </section>
                      );
                    })}
                  </div>
                );
              })()
            )}
          </div>
        }

        {/* Quick Actions — hidden for visitors (view-only role) */}
        {perms.canShowQuickActions() && (
          <div className="quick-actions rounded-xl border bg-card shadow-sm p-5">
            <h2 className="text-sm font-bold text-foreground mb-4">ການດຳເນີນການດ່ວນ</h2>
            <div className="flex gap-2 flex-wrap">
              {quickActions
                .filter(({ label }) => {
                  if (label === "ເພີ່ມຜູ້ນຳ") return canCreateLeader;
                  if (label === "Export ລາຍຊື່") return true;
                  if (label === "ສ້າງປະກາດ") return perms.canCreate("news");
                  if (label === "ຈັດກອງປະຊຸມ") return perms.canCreate("activities");
                  return false;
                })
                .map(({ Icon, label }) => (
                  <button
                    key={label}
                    onClick={() => {
                      if (label === "ເພີ່ມຜູ້ນຳ") setShowAdd(true);
                      else if (label === "Export ລາຍຊື່") exportLeaders();
                      else if (label === "ສ້າງປະກາດ")
                        navigate({ to: "/news", search: { action: "add" } } as never);
                      else if (label === "ຈັດກອງປະຊຸມ")
                        navigate({ to: "/activities", search: { action: "add" } } as never);
                    }}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border bg-background text-muted-foreground text-xs font-semibold hover:bg-primary hover:text-primary-foreground hover:border-primary transition-all"
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* Detail Panel */}
      {selectedLeader && (
        <DetailPanel
          leader={selectedLeader}
          onClose={() => setSelectedLeader(null)}
          onViewMember={viewMember}
          onEdit={
            canEditLeader
              ? () => {
                  setEditing(selectedLeader);
                  setSelectedLeader(null);
                }
              : undefined
          }
        />
      )}

      {/* Add Modal — guarded */}
      {showAdd && canCreateLeader && (
        <AddLeaderModal onClose={() => setShowAdd(false)} onAdd={addLeader} />
      )}

      {/* Edit Modal */}
      {editing && (
        <EditLeaderModal
          leader={editing}
          onClose={() => setEditing(null)}
          onSave={async (patch) => {
            const id = editing.id;
            setEditing(null);
            const ok = await updateLeaderStore(id, patch);
            if (ok) toast.success("ບັນທຶກການແກ້ໄຂສຳເລັດ");
          }}
        />
      )}

      {/* Delete confirmation */}
      <ConfirmDialog
        open={!!deletingLeader}
        onOpenChange={(v) => {
          if (!v) setDeletingLeader(null);
        }}
        title="ຢືນຢັນລຶບຄະນະນຳ"
        description={deletingLeader ? `ຕ້ອງການລຶບ "${deletingLeader.name}" ອອກຈາກລາຍຊື່ຄະນະນຳແທ້ບໍ?` : ""}
        confirmLabel="ລຶບ"
        destructive
        onConfirm={confirmRemoveLeader}
      />
    </>
  );
}
