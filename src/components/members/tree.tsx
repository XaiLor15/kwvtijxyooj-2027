// Family tree (lineage by father) and lineage breadcrumb.
import { PortalHeading } from "@/components/portal/portal-section";
import type { Member } from "@/lib/models";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { MemberAvatar } from "./badges";
import { shortName } from "./utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Network,
  Star,
} from "lucide-react";
import { BRANCHES } from "@/lib/utils";

export const LineagePath = ({
  member,
  allMembers,
  onSelect,
}: {
  member: Member;
  allMembers: readonly Member[];
  onSelect?: (m: Member) => void;
}) => {
  const buildPath = (m: Member, acc: Member[] = []): Member[] => {
    acc.unshift(m);
    if (m.parent) {
      const parent = allMembers.find((x) => x.id === m.parent);
      if (parent) return buildPath(parent, acc);
    }
    return acc;
  };
  const path = buildPath(member);
  return (
    <div className="flex items-center flex-wrap gap-1.5">
      {path.map((m, i) => {
        const isCurrent = m.id === member.id;
        return (
          <span key={m.id} className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => !isCurrent && onSelect?.(m)}
              disabled={isCurrent}
              className={
                isCurrent
                  ? "inline-flex items-center gap-1 rounded-full border-2 border-emerald-500 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700"
                  : "inline-flex items-center rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-emerald-50 hover:text-emerald-700"
              }
            >
              {shortName(m.name)}
              {isCurrent && <Star className="h-3 w-3 fill-emerald-500 text-emerald-500" />}
            </button>
            {i < path.length - 1 && (
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50" />
            )}
          </span>
        );
      })}
    </div>
  );
};

// ── Family tree ───────────────────────────────────────────────────────────────
// Lineage by father (members.parent). Children and descendant counts are
// computed once per member list instead of filtering the whole list per node.

type ExpandCommand = { mode: "default" | "all" | "none"; version: number };

interface TreeCtx {
  childrenOf: Map<number, Member[]>;
  descendants: Map<number, number>;
  onSelect: (m: Member) => void;
  visibleIds?: Set<number>;
  matchedIds?: Set<number>;
  searching: boolean;
  command: ExpandCommand;
}
const TreeContext = createContext<TreeCtx | null>(null);

/** Children (by father) of every member, oldest id first. */
function buildChildrenMap(members: readonly Member[]) {
  const ids = new Set(members.map((m) => m.id));
  const map = new Map<number, Member[]>();
  for (const m of members) {
    if (m.parent == null || !ids.has(m.parent)) continue;
    const list = map.get(m.parent) ?? [];
    list.push(m);
    map.set(m.parent, list);
  }
  for (const list of map.values()) list.sort((a, b) => a.id - b.id);
  return map;
}

function countDescendants(members: readonly Member[], childrenOf: Map<number, Member[]>) {
  const memo = new Map<number, number>();
  const visit = (id: number, seen: Set<number>): number => {
    const cached = memo.get(id);
    if (cached != null) return cached;
    if (seen.has(id)) return 0; // guards against a parent cycle in bad data
    seen.add(id);
    let n = 0;
    for (const c of childrenOf.get(id) ?? []) n += 1 + visit(c.id, seen);
    memo.set(id, n);
    return n;
  };
  for (const m of members) visit(m.id, new Set());
  return memo;
}

const DEFAULT_OPEN_DEPTH = 1;

export const TreeNode = ({
  member,
  depth = 0,
  isLast = false,
  order,
}: {
  member: Member;
  depth?: number;
  isLast?: boolean;
  /** Birth order among the father's children (1 = eldest, added first). */
  order?: number;
}): React.ReactElement | null => {
  const ctx = useContext(TreeContext)!;
  const { childrenOf, descendants, onSelect, visibleIds, matchedIds, searching, command } = ctx;
  const isMatch = matchedIds?.has(member.id) ?? false;
  const initial = (mode: ExpandCommand["mode"]) =>
    searching || mode === "all" ? true : mode === "none" ? false : depth < DEFAULT_OPEN_DEPTH;
  const [expanded, setExpanded] = useState(() => initial(command.mode));

  // Expand-all / collapse-all from the toolbar, and auto-open while searching.
  useEffect(() => {
    setExpanded(initial(command.mode));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [command.version, searching]);

  if (searching && visibleIds && !visibleIds.has(member.id)) return null;

  const children = childrenOf.get(member.id) ?? [];
  const visibleChildren =
    searching && visibleIds ? children.filter((c) => visibleIds.has(c.id)) : children;
  const hasChildren = visibleChildren.length > 0;
  const total = descendants.get(member.id) ?? 0;
  const deceased = member.status === "deceased";

  return (
    <div className="relative flex flex-col items-start">
      {depth > 0 && (
        <>
          <div
            aria-hidden="true"
            className={`absolute -left-4 sm:-left-6 -top-2 w-px bg-primary/30 ${isLast ? "h-10" : "bottom-0"}`}
          />
          <div
            aria-hidden="true"
            className="absolute -left-4 sm:-left-6 top-8 h-px w-4 sm:w-6 bg-primary/30"
          />
        </>
      )}

      <div
        onClick={() => onSelect(member)}
        role="treeitem"
        aria-expanded={hasChildren ? expanded : undefined}
        aria-level={depth + 1}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelect(member);
          } else if (event.key === "ArrowRight" && hasChildren) setExpanded(true);
          else if (event.key === "ArrowLeft" && hasChildren) setExpanded(false);
        }}
        className={`group flex min-h-16 w-[230px] sm:w-[260px] cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 shadow-xs transition-all hover:border-primary/50 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
          isMatch
            ? "border-emerald-500 bg-emerald-50/60 ring-1 ring-emerald-200 dark:bg-emerald-950/30"
            : deceased
              ? "border-dashed border-muted-foreground/30 bg-muted/30"
              : "border-primary/20 bg-card"
        }`}
      >
        <MemberAvatar
          member={member}
          className={`h-9 w-9 shrink-0 ${deceased ? "grayscale opacity-70" : ""}`}
        />
        <div className="min-w-0 flex-1">
          <p
            className={`text-xs font-semibold leading-tight truncate ${deceased ? "text-muted-foreground" : "text-foreground"}`}
            title={member.name}
          >
            {member.name}
            {deceased && (
              <span className="ml-1 font-normal" title="ເສຍຊີວິດ">
                †
              </span>
            )}
          </p>
          <div className="flex items-center gap-1.5 mt-1">
            <Badge
              variant="outline"
              className="text-[9px] px-1.5 py-0 h-4 whitespace-nowrap text-primary border-primary/25"
            >
              Phaj {member.gen}
            </Badge>
            {order != null && (
              <span
                className="shrink-0 text-[10px] font-medium text-primary"
                title={`ລູກຜູ້ທີ ${order} (ເພີ່ມເຂົ້າລະບົບລຳດັບທີ ${order})`}
              >
                ລູກທີ {order}
              </span>
            )}
            <span
              className={`text-[10px] ${member.gender === "F" ? "text-rose-500" : "text-sky-600"}`}
            >
              {member.gender === "M" ? "♂" : "♀"}
            </span>
            {children.length > 0 && (
              <span
                className="text-[10px] text-muted-foreground tabular-nums truncate"
                title={`ລູກ ${children.length} ຄົນ · ລູກຫຼານທັງໝົດ ${total} ຄົນ`}
              >
                ລູກ {children.length}
                {total > children.length ? ` · ຫຼານ ${total - children.length}` : ""}
              </span>
            )}
          </div>
        </div>
        {hasChildren && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            tabIndex={-1}
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(!expanded);
            }}
            className="ml-auto h-7 w-7 shrink-0"
            aria-label={expanded ? `ຫຍໍ້ລູກຂອງ ${member.name}` : `ສະແດງລູກຂອງ ${member.name}`}
          >
            {expanded ? (
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
            )}
          </Button>
        )}
      </div>

      {hasChildren && expanded && (
        <div role="group" className="relative ml-4 sm:ml-6 mt-2 flex flex-col gap-2 pl-4 sm:pl-6">
          {visibleChildren.map((child, index) => (
            <TreeNode
              key={child.id}
              member={child}
              depth={depth + 1}
              isLast={index === visibleChildren.length - 1}
              order={children.indexOf(child) + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const OTHER_GROUP = "ບໍ່ໄດ້ລະບຸກຸ່ມ";

export function FamilyTree({
  members,
  onSelect,
  visibleIds,
  matchedIds,
  searching,
}: {
  members: readonly Member[];
  onSelect: (m: Member) => void;
  visibleIds: Set<number>;
  matchedIds: Set<number>;
  searching: boolean;
}) {
  const childrenOf = useMemo(() => buildChildrenMap(members), [members]);
  const descendants = useMemo(() => countDescendants(members, childrenOf), [members, childrenOf]);
  const [command, setCommand] = useState<ExpandCommand>({ mode: "default", version: 0 });

  // Roots: no father, or a father who is not in the list. Grouped by branch;
  // anyone whose branch is not one of the known groups goes to a last group
  // so nobody silently disappears from the tree.
  const groups = useMemo(() => {
    const ids = new Set(members.map((m) => m.id));
    const roots = members.filter((m) => m.parent == null || !ids.has(m.parent));
    const out = new Map<string, Member[]>();
    for (const b of [...BRANCHES, OTHER_GROUP]) out.set(b, []);
    for (const r of roots) {
      const key = BRANCHES.includes(r.branch) ? r.branch : OTHER_GROUP;
      out.get(key)!.push(r);
    }
    return [...out.entries()].filter(([, list]) => list.length > 0);
  }, [members]);

  const ctx: TreeCtx = {
    childrenOf,
    descendants,
    onSelect,
    visibleIds,
    matchedIds,
    searching,
    command,
  };
  const setMode = (mode: ExpandCommand["mode"]) =>
    setCommand((c) => ({ mode, version: c.version + 1 }));

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <PortalHeading
        title={
          <span className="inline-flex items-center gap-2">
            <Network className="h-4 w-4" /> ສາຍຕະກູນ
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {searching && (
              <Badge variant="secondary" className="text-[10px]">
                ພົບ {matchedIds.size} ຄົນ
              </Badge>
            )}
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={() => setMode("all")}
              disabled={searching}
            >
              <ChevronsUpDown className="h-3.5 w-3.5" /> ຂະຫຍາຍທັງໝົດ
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={() => setMode("none")}
              disabled={searching}
            >
              <ChevronsDownUp className="h-3.5 w-3.5" /> ຫຍໍ້ທັງໝົດ
            </Button>
          </div>
        }
      />
      <TreeContext.Provider value={ctx}>
        <div className="p-3 sm:p-4 overflow-x-auto">
          <div role="tree" aria-label="ສາຍຕະກູນ" className="flex flex-col gap-6 w-max min-w-full">
            {groups.map(([group, roots]) => {
              const visibleRoots = searching ? roots.filter((r) => visibleIds.has(r.id)) : roots;
              if (visibleRoots.length === 0) return null;
              const people = roots.reduce((n, r) => n + 1 + (descendants.get(r.id) ?? 0), 0);
              return (
                <section key={group}>
                  <p className="sticky left-0 mb-2 text-[11px] font-semibold text-muted-foreground">
                    {group}
                    <span className="ml-2 font-normal tabular-nums">
                      {roots.length} ສາຍ · {people} ຄົນ
                    </span>
                  </p>
                  <div className="flex flex-col gap-2">
                    {visibleRoots.map((root, i) => (
                      <TreeNode
                        key={root.id}
                        member={root}
                        depth={0}
                        isLast={i === visibleRoots.length - 1}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </TreeContext.Provider>
    </div>
  );
}
