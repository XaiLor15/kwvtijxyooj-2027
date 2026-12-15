import { useMemo, useState } from "react";
import { SearchInput } from "@/components/search-input";
import { matchesSearchTokens, memberCodes } from "@/lib/search";
import { PortalHeading } from "@/components/portal/portal-section";
import { AddElderModal } from "@/components/elders/add-elder-modal";
import { DetailPanel } from "@/components/elders/detail-panel";
import { EditElderModal } from "@/components/elders/edit-elder-modal";
import { ElderRankRow } from "@/components/elders/elder-rank-row";
import { PhotoModal } from "@/components/elders/photo-modal";
import {
  Elder,
  computeElderStats,
  deriveInitials,
  groupByRole,
  quickActions,
  rankElder,
} from "@/components/elders/shared";
import { StatCard } from "@/components/elders/stat-card";
import { BackToHomeButton } from "@/components/enterprise/back-to-home-button";
import { ConfirmDialog } from "@/components/enterprise/confirm-dialog";
import { PersonAvatar } from "@/components/person-avatar";
import { familyCounts } from "@/lib/lineage";
import { downloadCsv } from "@/lib/csv";
import {
  addElder as addElderStore,
  deleteElder as deleteElderStore,
  updateElder as updateElderStore,
  useElders,
} from "@/lib/elders-store";
import { useMedia } from "@/lib/media-store";
import { useMembers } from "@/lib/members-data";
import { usePermissions } from "@/lib/permissions";
import { stringList, textOf } from "@/lib/utils";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Flame, HeartPulse, Landmark, Medal, TreePine, UserPlus, Users, X } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/elders")({
  head: () => ({
    meta: [
      { title: "ຜູ້ອາວຸໂສ — ລະບົບຄຸ້ມຄອງຕະກູນ" },
      { name: "description", content: "ຜູ້ອາວຸໂສ — ລະບົບຄຸ້ມຄອງຂໍ້ມູນຕະກູນ" },
      { property: "og:title", content: "ຜູ້ອາວຸໂສ — ລະບົບຄຸ້ມຄອງຕະກູນ" },
      { property: "og:description", content: "ຜູ້ອາວຸໂສ — ລະບົບຄຸ້ມຄອງຂໍ້ມູນຕະກູນ" },
    ],
  }),
  component: EldersPage,
});

function EldersPage() {
  const navigate = useNavigate();
  const viewMember = (id?: number) => {
    if (id) navigate({ to: "/members", search: { member: id } });
  };
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [activeTab, setActiveTab] = useState<"grid" | "cultural">("grid");
  const [selectedElder, setSelectedElder] = useState<Elder | null>(null);
  const members = useMembers();
  // Single source of truth: the elders table in the database (realtime).
  const elderRows = useElders();
  // Status / gender use the values the stats expect ("living" | "advisor" |
  // "deceased", "male" | "female"); when an elder is linked to a member, the
  // member record is the source for deceased status, gender and age.
  const elders = useMemo<Elder[]>(() => {
    const byId = new Map(members.map((m) => [m.id, m]));
    const family = familyCounts(members);
    return elderRows.map((r) => {
      const m = r.memberId ? byId.get(r.memberId) : undefined;
      const status =
        m?.status === "deceased"
          ? "deceased"
          : r.status === "advisor" || r.status === "deceased" || r.status === "living"
            ? r.status
            : r.status === "alive"
              ? "living"
              : "living";
      const gender =
        r.gender === "male" || r.gender === "female"
          ? r.gender
          : m
            ? m.gender === "F"
              ? "female"
              : "male"
            : r.gender === "F"
              ? "female"
              : "male";
      return {
        ...(r as unknown as Elder),
        id: r.id,
        name: r.name,
        memberId: r.memberId,
        lineage: textOf(r.lineage) || r.branch || "",
        generation: textOf(r.generation) || (m ? `Phaj ${m.gen}` : ""),
        province: textOf(r.province) || m?.province || "",
        age: m?.age || r.age,
        status,
        gender,
        role: textOf(r.role) || r.position,
        bio: r.bio,
        image: r.photo ?? textOf(r.image),
        contributions: stringList(r.contributions),
        honors: stringList(r.honors),
        initials: textOf(r.initials) || deriveInitials(r.name || ""),
        village: textOf(r.village) || m?.village || "",
        // Family numbers come from the family tree when the elder is linked.
        children: m ? (family.get(m.id)?.children ?? 0) : Number(r.children) || 0,
        grandchildren: m ? (family.get(m.id)?.grandchildren ?? 0) : Number(r.grandchildren) || 0,
        descendants: m ? (family.get(m.id)?.descendants ?? 0) : 0,
      } as Elder;
    });
  }, [elderRows, members]);
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<Elder | null>(null);
  const selectedElderPhotos = useMedia("elder", selectedElder?.id, "image");
  const perms = usePermissions();
  const canAddElder = perms.canCreate("elders");
  const canEditElder = perms.canEdit("elders");
  const canDeleteElder = perms.canDelete("elders");
  const [photoModal, setPhotoModal] = useState<{
    mode: "upload" | "view";
    elder: Elder | null;
  } | null>(null);

  const addElder = (e: Partial<Elder>) => addElderStore(e as Parameters<typeof addElderStore>[0]);
  const [deletingElder, setDeletingElder] = useState<Elder | null>(null);
  const removeElder = (e: Elder) => setDeletingElder(e);
  const confirmRemoveElder = async () => {
    const e = deletingElder;
    if (!e) return;
    setDeletingElder(null);
    setSelectedElder(null);
    const ok = await deleteElderStore(e.id);
    if (ok) toast.success("ລຶບຜູ້ອາວຸໂສສຳເລັດ");
  };

  const exportElders = () => {
    const rows = filtered.map((e) => ({
      ຊື່: e.name,
      ອາຍຸ: e.age ?? "",
      ບົດບາດ: e.position || e.role || "",
      Phaj: e.generation,
      ສາຍຕະກູນ: e.lineage,
      ສະຖານະ: e.status === "deceased" ? "ລ່ວງລັບ" : e.status === "advisor" ? "ທີ່ປຶກສາ" : "ມີຊີວິດ",
    }));
    if (!downloadCsv("elders.csv", rows)) toast.error("ບໍ່ມີຂໍ້ມູນໃຫ້ export");
  };

  const filtered = elders.filter((e) => {
    const matchSearch = matchesSearchTokens(
      search,
      e.name,
      e.role,
      e.generation,
      e.lineage,
      e.village,
      e.province,
    );
    const matchStatus = filterStatus === "all" || e.status === filterStatus;
    return matchSearch && matchStatus && e.active !== false;
  });

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6 lg:p-8">
        {/* Back button */}
        <BackToHomeButton />

        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
              ຜູ້ອາວຸໂສ
            </h1>
            <p className="text-sm text-muted-foreground mt-1">ຜູ້ໃຫຍ່ ແລະ ຜູ້ມີບົດບາດສຳຄັນໃນຕະກູນ</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canAddElder && (
              <button
                onClick={() => setShowAdd(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors shadow-sm"
              >
                <UserPlus className="w-4 h-4" /> ເພີ່ມຜູ້ອາວຸໂສ
              </button>
            )}
            <button
              onClick={exportElders}
              className="px-4 py-2 rounded-lg border border-border bg-background text-foreground text-sm font-semibold hover:bg-muted transition-colors"
            >
              Export
            </button>
            <button
              onClick={() => window.print()}
              className="px-4 py-2 rounded-lg border border-border bg-background text-foreground text-sm font-semibold hover:bg-muted transition-colors print:hidden"
            >
              ພິມ
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {computeElderStats(elders.filter((e) => e.active !== false)).map((s) => (
            <StatCard key={s.label} {...s} />
          ))}
        </div>

        {/* Search & Filter */}
        <div className="rounded-xl border bg-card shadow-sm p-4 flex flex-wrap gap-3 items-center">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="ຄົ້ນຫາຊື່, ບົດບາດ, Phaj, ບ້ານ..."
            aria-label="ຄົ້ນຫາຜູ້ອາວຸໂສ"
            className="flex-1 min-w-[200px]"
          />
          <div className="flex flex-wrap gap-2">
            {[
              { key: "all", label: "ທັງໝົດ" },
              { key: "living", label: "ຍັງມີຊີວິດ", Icon: HeartPulse },
              { key: "advisor", label: "ທີ່ປຶກສາ", Icon: Medal },
              { key: "deceased", label: "ລ່ວງລັບ", Icon: Flame },
            ].map((f) => (
              <button
                key={f.key}
                onClick={() => setFilterStatus(f.key)}
                className={[
                  "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors",
                  filterStatus === f.key
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:bg-muted/80",
                ].join(" ")}
              >
                {f.Icon && <f.Icon className="w-3.5 h-3.5" />}
                {f.label}
                <span className="tabular-nums opacity-70">
                  {
                    elders.filter(
                      (e) => e.active !== false && (f.key === "all" || e.status === f.key),
                    ).length
                  }
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-muted p-1 rounded-xl w-fit">
          {[
            { key: "grid", label: "ລາຍຊື່ຕາມ Phaj", Icon: Users },
            { key: "cultural", label: "ຕາມບົດບາດ", Icon: Landmark },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as typeof activeTab)}
              className={[
                "inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-all",
                activeTab === tab.key
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              ].join(" ")}
            >
              <tab.Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Tab: Grid — ranked by seniority (earliest generation, then earliest birth year, first) */}
        {activeTab === "grid" && (
          <div className="space-y-4">
            <PortalHeading
              flush
              title={
                <span className="inline-flex items-center gap-2">
                  ລາຍຊື່ຜູ້ອາວຸໂສ{" "}
                  <span className="ml-2 rounded bg-primary-foreground/20 px-1.5 py-0.5 align-middle text-xs font-semibold tabular-nums">
                    {filtered.length}
                  </span>
                </span>
              }
            />
            {filtered.length === 0 ? (
              <div className="rounded-xl border bg-card shadow-sm py-16 text-center">
                <X className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-muted-foreground">ບໍ່ພົບຜົນການຄົ້ນຫາ</p>
              </div>
            ) : (
              (() => {
                const ranked = [...filtered].sort((a, b) => rankElder(a) - rankElder(b));
                const topLiving = ranked.find((e) => e.status !== "deceased");
                return (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {ranked.map((elder, idx) => {
                      const prevGen = idx === 0 ? null : ranked[idx - 1].generation;
                      const showDivider = elder.generation !== prevGen;
                      return (
                        <div key={elder.id} className="contents">
                          {showDivider && (
                            <div className="col-span-full flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase tracking-wider mb-1 mt-2">
                              <TreePine className="w-3.5 h-3.5 text-primary" /> {elder.generation}
                            </div>
                          )}
                          <ElderRankRow
                            elder={elder}
                            rank={idx + 1}
                            isTop={elder === topLiving}
                            onClick={() => setSelectedElder(elder)}
                            onViewMember={viewMember}
                            onEdit={canEditElder ? (e) => setEditing(e) : undefined}
                            onDelete={canDeleteElder ? (e) => removeElder(e) : undefined}
                          />
                        </div>
                      );
                    })}
                  </div>
                );
              })()
            )}
          </div>
        )}

        {/* Tab: by recorded role (real data; nothing estimated) */}
        {activeTab === "cultural" && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              ຈັດກຸ່ມຕາມບົດບາດທີ່ບັນທຶກໄວ້ຂອງແຕ່ລະທ່ານ. ແກ້ໄຂບົດບາດໄດ້ໃນຂໍ້ມູນຜູ້ອາວຸໂສ.
            </p>
            {filtered.length === 0 ? (
              <div className="rounded-xl border bg-card py-16 text-center text-muted-foreground shadow-sm">
                ບໍ່ພົບຜົນການຄົ້ນຫາ
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {groupByRole(filtered).map(([role, list]) => (
                  <div key={role} className="rounded-xl border bg-card p-5 shadow-sm">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <p className="font-bold text-foreground">{role}</p>
                      <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary">
                        {list.length} ທ່ານ
                      </span>
                    </div>
                    <ul className="space-y-2">
                      {list.map((e) => (
                        <li key={e.id}>
                          <button
                            type="button"
                            onClick={() => setSelectedElder(e)}
                            className="flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left hover:bg-muted"
                          >
                            <PersonAvatar
                              name={e.name}
                              photo={e.image || e.photo}
                              initials={e.initials}
                              className="h-8 w-8 rounded-lg text-xs"
                              muted={e.status === "deceased"}
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium">{e.name}</span>
                              <span className="block truncate text-[11px] text-muted-foreground">
                                {[e.generation, e.status === "deceased" ? "ລ່ວງລັບ" : ""]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Quick Actions */}
        {canAddElder && (
          <div className="quick-actions rounded-xl border bg-card shadow-sm p-5">
            <div className="text-sm font-bold text-foreground mb-4">ການດຳເນີນການດ່ວນ</div>
            <div className="flex flex-wrap gap-2">
              {quickActions.map((action) => (
                <button
                  key={action.label}
                  onClick={() => {
                    if (action.label === "ເພີ່ມຜູ້ອາວຸໂສ") setShowAdd(true);
                    else if (action.label === "ອັບໂຫຼດຮູບອະດີດ")
                      setPhotoModal({ mode: "upload", elder: null });
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-muted text-foreground text-xs font-semibold border border-border hover:bg-primary hover:text-primary-foreground transition-all duration-150"
                >
                  <action.Icon className="w-3.5 h-3.5" />
                  {action.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Detail Panel */}
      {selectedElder && (
        <DetailPanel
          elder={selectedElder}
          onClose={() => setSelectedElder(null)}
          onViewMember={viewMember}
          onEdit={
            canEditElder
              ? () => {
                  setEditing(selectedElder);
                  setSelectedElder(null);
                }
              : undefined
          }
          onViewPhotos={() => setPhotoModal({ mode: "view", elder: selectedElder })}
          hasPhotos={selectedElderPhotos.length > 0}
        />
      )}

      {/* Add Modal */}
      {showAdd && <AddElderModal onClose={() => setShowAdd(false)} onAdd={addElder} />}

      {/* Edit Modal */}
      {editing && (
        <EditElderModal
          elder={editing}
          onClose={() => setEditing(null)}
          onSave={async (patch) => {
            const id = editing.id;
            setEditing(null);
            const ok = await updateElderStore(id, patch);
            if (ok) toast.success("ບັນທຶກການແກ້ໄຂສຳເລັດ");
          }}
        />
      )}

      <ConfirmDialog
        open={!!deletingElder}
        onOpenChange={(v) => {
          if (!v) setDeletingElder(null);
        }}
        title="ຢືນຢັນລຶບຜູ້ອາວຸໂສ"
        description={deletingElder ? `ຕ້ອງການລຶບ "${deletingElder.name}" ອອກຈາກລາຍຊື່ຜູ້ອາວຸໂສແທ້ບໍ?` : ""}
        confirmLabel="ລຶບ"
        destructive
        onConfirm={confirmRemoveElder}
      />

      {/* Photo modal — upload or gallery view */}
      {photoModal && (
        <PhotoModal
          mode={photoModal.mode}
          elder={photoModal.elder}
          elders={elders}
          canEdit={perms.canEdit("elders")}
          onClose={() => setPhotoModal(null)}
        />
      )}
    </div>
  );
}
