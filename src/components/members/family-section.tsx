// Family block (father, mother, spouses, children) in the member profile.
import type { Member } from "@/lib/models";
import { useState } from "react";
import { initials, shortName } from "./utils";
import { Badge } from "@/components/ui/badge";
import { getChildren, getMotherId } from "@/lib/members-data";
import { ChevronDown, ChevronRight } from "lucide-react";

// ── Family Section (redesigned) ────────────────────────────────────────────────
export const FamilySection = ({
  member,
  allMembers,
  onSelect,
}: {
  member: Member | null;
  allMembers: readonly Member[];
  onSelect?: (m: Member) => void;
}) => {
  const [expanded, setExpanded] = useState(true);
  const parent = member?.parent ? allMembers.find((m) => m.id === member.parent) : null;
  const motherId = getMotherId(member);
  const mother = motherId ? allMembers.find((m) => m.id === motherId) : null;
  const spouse = allMembers.filter((m) => member?.spouse?.includes(m.id));
  const children = getChildren(member, allMembers);
  const sons = children.filter((m) => m.gender === "M");
  const daughters = children.filter((m) => m.gender === "F");

  const hasFamily = parent || mother || spouse.length > 0 || children.length > 0;
  if (!hasFamily) return null;

  const RelRow = ({ m, highlight = false }: { m: Member; highlight?: boolean }) => (
    <button
      type="button"
      onClick={() => onSelect?.(m)}
      className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors ${
        highlight ? "bg-muted" : "hover:bg-muted/60"
      }`}
    >
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
          m.gender === "M" ? "bg-amber-100 text-amber-800" : "bg-amber-100 text-amber-800"
        }`}
      >
        {initials(m.name)}
      </span>
      <span className="truncate text-base font-medium text-foreground">{shortName(m.name)}</span>
      <Badge className="ml-auto shrink-0 bg-amber-100 text-amber-800 hover:bg-amber-100">
        Phaj {m.gen}
      </Badge>
    </button>
  );

  const GroupHeader = ({ icon, label, count }: { icon: string; label: string; count: number }) => (
    <div className="mt-3 mb-1 flex items-center gap-2">
      <span className="text-base">{icon}</span>
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="flex h-5 min-w-5 items-center justify-center rounded-md bg-muted px-1.5 text-xs font-semibold text-muted-foreground">
        {count}
      </span>
    </div>
  );

  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <h3 className="text-base font-bold text-foreground">ຄອບຄົວ</h3>

      {/* Parent */}
      {parent && (
        <button
          type="button"
          onClick={() => onSelect?.(parent)}
          className="mt-3 flex w-full items-center justify-between gap-2 border-b border-border/60 pb-3 text-left"
        >
          <span className="text-sm text-muted-foreground">
            {parent.gender === "M" ? "ພໍ່" : "ແມ່"}
          </span>
          <span className="truncate text-base font-semibold text-emerald-600">
            {shortName(parent.name)}
          </span>
        </button>
      )}
      {mother && (
        <button
          type="button"
          onClick={() => onSelect?.(mother)}
          className="mt-3 flex w-full items-center justify-between gap-2 border-b border-border/60 pb-3 text-left"
        >
          <span className="text-sm text-muted-foreground">ແມ່</span>
          <span className="truncate text-base font-semibold text-emerald-600">
            {shortName(mother.name)}
          </span>
        </button>
      )}

      {/* Spouse */}
      {spouse.length > 0 && (
        <div className="border-b border-border/60 py-3">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="flex w-full items-center justify-between"
          >
            <span className="text-sm text-muted-foreground">ຄູ່ສົມລົດ</span>
            {expanded ? (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            )}
          </button>
          {expanded && (
            <div className="mt-2 space-y-1">
              {spouse.map((m) => (
                <RelRow key={m.id} m={m} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Children */}
      {children.length > 0 && (
        <div className="pt-3">
          <p className="text-sm text-muted-foreground">
            ລູກທັງໝົດ: <span className="font-semibold text-foreground">{children.length}</span> ຄົນ
          </p>

          {sons.length > 0 && (
            <>
              <GroupHeader icon="👦" label="ລູກຊາຍ" count={sons.length} />
              <div className="space-y-1">
                {sons.map((m) => (
                  <RelRow key={m.id} m={m} highlight={m.id === member?.id} />
                ))}
              </div>
            </>
          )}

          {daughters.length > 0 && (
            <>
              <GroupHeader icon="👧" label="ລູກສາວ" count={daughters.length} />
              <div className="space-y-1">
                {daughters.map((m) => (
                  <RelRow key={m.id} m={m} highlight={m.id === member?.id} />
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
