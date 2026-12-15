// Members table: sortable columns, pagination, hides empty columns, and a
// card list on small screens instead of a sideways-scrolling table.
import { PortalHeading } from "@/components/portal/portal-section";
import type { Member } from "@/lib/models";
import { birthOrder } from "@/lib/birth-order";
import { useEffect, useMemo, useState } from "react";
import { MemberAvatar, StatusBadge } from "./badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Trash2,
  Users,
} from "lucide-react";

type SortKey = "name" | "gen" | "father" | "children" | "age" | "status";
type SortDir = "asc" | "desc";

const PAGE_SIZES = [25, 50, 100, 0] as const; // 0 = all

const memberCode = (id: number) => `M${String(id).padStart(4, "0")}`;

const addressOf = (m: Member) =>
  m.address || [m.village, m.province].filter((p) => p && p !== "-").join(", ");

export function MembersTable({
  members,
  allMembers,
  onSelect,
  onEdit,
  onDelete,
  empty,
}: {
  /** Rows to show (already searched / filtered). */
  members: readonly Member[];
  /** Every member, to look up fathers. */
  allMembers: readonly Member[];
  onSelect: (m: Member) => void;
  onEdit?: (m: Member) => void;
  onDelete?: (m: Member) => void;
  empty: React.ReactNode;
}) {
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [pageSize, setPageSize] = useState<number>(25);
  const [page, setPage] = useState(0);

  const byId = useMemo(() => new Map(allMembers.map((m) => [m.id, m])), [allMembers]);
  const fatherOf = (m: Member) => (m.parent != null ? byId.get(m.parent) : undefined);

  // Columns with no data at all in the current rows are hidden rather than
  // showing a column full of "-".
  const showAge = members.some((m) => m.age > 0);
  const showAddress = members.some((m) => addressOf(m));
  const showRole = new Set(members.map((m) => m.role || "")).size > 1;

  const sorted = useMemo(() => {
    if (!sortKey) return members;
    const val = (m: Member): string | number => {
      switch (sortKey) {
        case "name":
          return m.name;
        case "gen":
          return m.gen;
        case "father":
          return fatherOf(m)?.name ?? "";
        case "children":
          return m.children.length;
        case "age":
          return m.age || 0;
        case "status":
          return m.status;
      }
    };
    const dir = sortDir === "asc" ? 1 : -1;
    return [...members].sort((a, b) => {
      const va = val(a);
      const vb = val(b);
      const c =
        typeof va === "number" && typeof vb === "number"
          ? va - vb
          : String(va).localeCompare(String(vb));
      return c !== 0 ? c * dir : a.id - b.id;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [members, sortKey, sortDir, byId]);

  const pageCount = pageSize ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1;
  // Back to the first page whenever the result set changes.
  useEffect(() => setPage(0), [members.length, pageSize, sortKey, sortDir]);
  const current = Math.min(page, pageCount - 1);
  const rows = pageSize ? sorted.slice(current * pageSize, current * pageSize + pageSize) : sorted;

  const toggleSort = (k: SortKey) => {
    if (sortKey !== k) {
      setSortKey(k);
      setSortDir("asc");
    } else if (sortDir === "asc") setSortDir("desc");
    else setSortKey(null);
  };

  const SortHeader = ({ k, label }: { k: SortKey; label: string }) => {
    const active = sortKey === k;
    const Icon = !active ? ArrowUpDown : sortDir === "asc" ? ArrowUp : ArrowDown;
    return (
      <button
        type="button"
        onClick={() => toggleSort(k)}
        className={`inline-flex items-center gap-1 hover:text-foreground ${active ? "text-foreground" : ""}`}
        aria-sort={active ? (sortDir === "asc" ? "ascending" : "descending") : "none"}
      >
        {label}
        <Icon className={`h-3 w-3 ${active ? "" : "opacity-40"}`} />
      </button>
    );
  };

  const th =
    "text-left text-[11px] font-semibold text-muted-foreground px-4 py-3 whitespace-nowrap";

  const Actions = ({ m }: { m: Member }) =>
    onEdit || onDelete ? (
      <div className="inline-flex items-center gap-1">
        {onEdit && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onEdit(m);
            }}
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-muted-foreground hover:bg-primary/10 hover:text-primary transition"
            aria-label={`ແກ້ໄຂ ${m.name}`}
            title="ແກ້ໄຂ"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        )}
        {onDelete && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(m);
            }}
            className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-muted-foreground hover:bg-rose-100 hover:text-rose-700 transition"
            aria-label={`ລຶບ ${m.name}`}
            title="ລຶບ"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    ) : null;

  const FatherLink = ({ m }: { m: Member }) => {
    const f = fatherOf(m);
    if (!f) return <span className="text-muted-foreground/60">—</span>;
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSelect(f);
        }}
        className="text-foreground/80 hover:text-primary hover:underline underline-offset-2 truncate max-w-[160px] text-left"
        title={`ເບິ່ງ ${f.name}`}
      >
        {f.name}
        {(() => {
          const o = birthOrder(m, allMembers);
          return o ? (
            <span className="block text-[11px] text-muted-foreground">
              ລູກຜູ້ທີ {o.position} ຈາກ {o.total}
            </span>
          ) : null;
        })()}
      </button>
    );
  };

  if (members.length === 0) return <div className="rounded-2xl border bg-card py-10">{empty}</div>;

  return (
    <div className="rounded-2xl border bg-card shadow-sm overflow-hidden">
      <PortalHeading
        title="ລາຍຊື່ສະມາຊິກ"
        actions={<span className="text-xs text-muted-foreground">{members.length} ຄົນ</span>}
      />
      {/* ── Desktop / tablet: table ── */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 sticky top-0">
            <tr className="border-b border-border">
              <th className={th}>
                <SortHeader k="name" label="ສະມາຊິກ" />
              </th>
              <th className={th}>
                <SortHeader k="gen" label="Phaj" />
              </th>
              <th className={th}>
                <SortHeader k="father" label="ພໍ່" />
              </th>
              <th className={th}>
                <SortHeader k="children" label="ລູກ" />
              </th>
              {showAge && (
                <th className={th}>
                  <SortHeader k="age" label="ອາຍຸ" />
                </th>
              )}
              {showRole && <th className={th}>ຕຳແໜ່ງ</th>}
              {showAddress && <th className={th}>ທີ່ຢູ່</th>}
              <th className={th}>
                <SortHeader k="status" label="ສະຖານະ" />
              </th>
              {(onEdit || onDelete) && <th className={th} aria-label="ຈັດການ" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {rows.map((m) => (
              <tr
                key={m.id}
                onClick={() => onSelect(m)}
                className={`cursor-pointer hover:bg-muted/50 transition-colors group ${m.status === "deceased" ? "opacity-70" : ""}`}
              >
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <MemberAvatar member={m} className="h-9 w-9 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate text-foreground">
                        {m.name}
                        <span
                          className={`ml-1.5 text-xs font-normal ${m.gender === "F" ? "text-rose-500" : "text-sky-600"}`}
                          title={m.gender === "F" ? "ຍິງ" : "ຊາຍ"}
                        >
                          {m.gender === "F" ? "♀" : "♂"}
                        </span>
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate tabular-nums">
                        {memberCode(m.id)}
                        {m.nickname ? ` · ${m.nickname}` : ""}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-2.5">
                  <Badge
                    variant="outline"
                    className="text-[10px] whitespace-nowrap text-primary border-primary/25 bg-primary/5"
                  >
                    Phaj {m.gen}
                  </Badge>
                </td>
                <td className="px-4 py-2.5 text-xs">
                  <FatherLink m={m} />
                </td>
                <td className="px-4 py-2.5 text-xs tabular-nums">
                  {m.children.length > 0 ? (
                    <span className="inline-flex items-center gap-1 text-foreground/80">
                      <Users className="h-3 w-3 text-muted-foreground" />
                      {m.children.length}
                    </span>
                  ) : (
                    <span className="text-muted-foreground/60">—</span>
                  )}
                </td>
                {showAge && <td className="px-4 py-2.5 text-xs tabular-nums">{m.age || "—"}</td>}
                {showRole && (
                  <td className="px-4 py-2.5 text-xs text-foreground/80 max-w-[160px] truncate">
                    {m.role}
                  </td>
                )}
                {showAddress && (
                  <td className="px-4 py-2.5 text-xs text-muted-foreground max-w-[200px] truncate">
                    {addressOf(m) || "—"}
                  </td>
                )}
                <td className="px-4 py-2.5">
                  <StatusBadge status={m.status} />
                </td>
                {(onEdit || onDelete) && (
                  <td className="px-4 py-2.5 text-right">
                    <Actions m={m} />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Mobile: compact list ── */}
      <ul className="md:hidden divide-y divide-border/60">
        {rows.map((m) => {
          const f = fatherOf(m);
          return (
            <li
              key={m.id}
              onClick={() => onSelect(m)}
              className={`flex items-center gap-3 px-3 py-3 active:bg-muted/60 ${m.status === "deceased" ? "opacity-70" : ""}`}
            >
              <MemberAvatar member={m} className="h-10 w-10 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <p className="text-sm font-semibold truncate">{m.name}</p>
                  <Badge
                    variant="outline"
                    className="text-[10px] px-1.5 py-0 h-4 shrink-0 whitespace-nowrap text-primary border-primary/25"
                  >
                    Phaj {m.gen}
                  </Badge>
                </div>
                <p className="text-[11px] text-muted-foreground truncate">
                  {memberCode(m.id)}
                  {f ? ` · ພໍ່: ${f.name}` : ""}
                  {m.children.length ? ` · ລູກ ${m.children.length}` : ""}
                  {m.status === "deceased" ? " · ເສຍຊີວິດ" : ""}
                </p>
              </div>
              <Actions m={m} />
            </li>
          );
        })}
      </ul>

      {/* ── Footer: page size + pagination ── */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 sm:px-4 py-2.5 text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <span>ສະແດງ</span>
          <select
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            className="h-7 rounded-md border border-border bg-background px-1.5 text-xs text-foreground"
            aria-label="ຈຳນວນແຖວຕໍ່ໜ້າ"
          >
            {PAGE_SIZES.map((n) => (
              <option key={n} value={n}>
                {n || "ທັງໝົດ"}
              </option>
            ))}
          </select>
          <span className="tabular-nums">
            {pageSize
              ? `${current * pageSize + 1}–${current * pageSize + rows.length}`
              : rows.length}{" "}
            ຈາກ {sorted.length}
          </span>
        </div>
        {pageCount > 1 && (
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7"
              disabled={current === 0}
              onClick={() => setPage(current - 1)}
              aria-label="ໜ້າກ່ອນ"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <span className="px-2 tabular-nums">
              {current + 1} / {pageCount}
            </span>
            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7"
              disabled={current >= pageCount - 1}
              onClick={() => setPage(current + 1)}
              aria-label="ໜ້າຖັດໄປ"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
