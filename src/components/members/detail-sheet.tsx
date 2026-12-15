// Member profile side sheet.
import type { Member } from "@/lib/models";
import type { LucideIcon } from "lucide-react";
import { genLabel, initials, shortName } from "./utils";
import { Sheet } from "@/components/ui/sheet";
import { getChildren, getMotherId } from "@/lib/members-data";
import { birthOrder, childrenInOrder, siblingWord, splitSiblings } from "@/lib/birth-order";
import {
  Calendar,
  ChevronRight,
  MapPin,
  Pencil,
  Phone,
  Printer,
  Share2,
  Star,
  User,
  X,
} from "lucide-react";
import { toast } from "sonner";

// ── Detail Sheet (Member Profile — aligned with Leadership DetailPanel) ───────
// Section title — matches the leadership page: uppercase, primary, tracked.
export const ProfileSectionTitle = ({ children }: { children: React.ReactNode }) => (
  <div className="text-xs font-bold text-primary uppercase tracking-wider mb-2">{children}</div>
);

// Info row — matches leadership contact/service rows (icon · label · value).
export const ProfileRow = ({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: React.ReactNode;
}) => (
  <div className="flex items-center gap-3">
    {Icon ? (
      <Icon className="w-4 h-4 text-muted-foreground flex-shrink-0" />
    ) : (
      <span className="w-4 flex-shrink-0" />
    )}
    <span className="text-xs text-muted-foreground w-20 flex-shrink-0">{label}</span>
    <span className="text-sm font-medium text-foreground min-w-0 truncate">{value ?? "-"}</span>
  </div>
);

// Relationship row — restyled to the leadership palette (primary accents).
export const RelCard = ({
  m,
  sideLabel,
  onSelect,
}: {
  m: Member;
  sideLabel?: string;
  onSelect?: (m: Member) => void;
}) => (
  <button
    type="button"
    onClick={() => onSelect?.(m)}
    className="group flex w-full items-center gap-3 rounded-xl border border-border bg-background px-3 py-2.5 text-left transition-all hover:bg-muted active:scale-[0.99]"
  >
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary text-xs font-bold select-none">
      {initials(m.name)}
    </span>
    <span className="min-w-0 flex-1">
      <span className="block truncate text-sm font-semibold text-foreground">
        {shortName(m.name)}
        {m.status === "deceased" && <span className="ml-1 text-muted-foreground">†</span>}
      </span>
      {sideLabel && <span className="block text-xs text-muted-foreground">{sideLabel}</span>}
    </span>
    <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full shrink-0">
      Phaj {m.gen}
    </span>
    <ChevronRight className="h-4 w-4 text-muted-foreground/50 group-hover:text-primary shrink-0" />
  </button>
);

export const DetailSheet = ({
  member,
  allMembers,
  onClose,
  onSelect,
  onEdit,
}: {
  member: Member | null;
  allMembers: readonly Member[];
  onClose: () => void;
  onSelect: (m: Member) => void;
  onEdit?: (m: Member) => void;
}) => {
  if (!member) return null;

  const parent = member.parent ? allMembers.find((x) => x.id === member.parent) : null;
  const children = getChildren(member, allMembers);
  const motherId = getMotherId(member);
  const mother = motherId ? allMembers.find((x) => x.id === motherId) : null;
  // Birth order: whoever was added first is the elder (see lib/birth-order.ts).
  const orderedChildren = (() => {
    const byFather = childrenInOrder(member.id, allMembers);
    const rest = children
      .filter((c) => !byFather.some((b) => b.id === c.id))
      .sort((a, b) => a.id - b.id);
    return [...byFather, ...rest];
  })();
  const myOrder = birthOrder(member, allMembers);
  const { older: olderSiblings, younger: youngerSiblings } = splitSiblings(member, allMembers);
  const elderSiblings = [...olderSiblings, ...youngerSiblings];
  const spouses = (member.spouse || [])
    .map((id) => allMembers.find((x) => x.id === id))
    .filter((x): x is Member => x !== undefined);

  const birthdate = member.birthdate || "-";
  const isAlive = member.status === "alive";
  const codeNo = `#${String(member.id).padStart(4, "0")}`;
  const genFull = genLabel(member.gen).split(" — ")[1] || "";
  const address =
    member.address ||
    [member.village, member.province].filter((p) => p && p !== "-").join(", ") ||
    "-";

  const handlePrint = () => {
    if (typeof window !== "undefined") window.print();
  };
  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.share) await navigator.share({ title: member.name, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success("ສຳເນົາລິ້ງແລ້ວ");
      }
    } catch {
      /* user cancelled */
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-start justify-end"
      onClick={onClose}
    >
      <style>{`@keyframes slideIn { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }`}</style>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full overflow-y-auto bg-card border-l border-border shadow-2xl flex flex-col"
        style={{ animation: "slideIn 0.25s ease" }}
      >
        {/* Header — primary background, matching leadership DetailPanel */}
        <div className="bg-primary p-6 relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center text-white hover:bg-white/30 transition-colors"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center text-white font-bold text-xl mb-4 select-none">
            {initials(member.name)}
          </div>
          <div className="text-xl font-bold text-white mb-1">{member.name}</div>
          <div className="text-sm text-white/80 mb-3">
            {codeNo}
            {myOrder && (
              <>
                {" · "}
                <span className="font-semibold text-white">
                  {member.gender === "F" ? "ລູກສາວ" : "ລູກຊາຍ"}ຜູ້ທີ {myOrder.position}
                </span>{" "}
                ຈາກ {myOrder.total} ຄົນ
                {myOrder.position === 1 && myOrder.total > 1 ? " (ກົກ)" : ""}
                {myOrder.position === myOrder.total && myOrder.total > 1 ? " (ຫຼ້າ)" : ""}
              </>
            )}
          </div>

          <div className="flex gap-2 flex-wrap">
            <span className="text-xs bg-white/20 text-white px-2.5 py-1 rounded-full">
              Phaj {member.gen}
            </span>
            {member.role && (
              <span className="text-xs bg-white/20 text-white px-2.5 py-1 rounded-full">
                {member.role}
              </span>
            )}
            <span
              className={`text-xs px-2.5 py-1 rounded-full border ${
                isAlive
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-slate-100 text-slate-500 border-slate-200"
              }`}
            >
              {isAlive ? "ມີຊີວິດ" : "ເສຍຊີວິດ"}
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 flex-1">
          {/* Personal info */}
          <section>
            <ProfileSectionTitle>ຂໍ້ມູນສ່ວນຕົວ</ProfileSectionTitle>
            <div className="space-y-2">
              <ProfileRow icon={Calendar} label="ວັນເກີດ" value={birthdate} />
              <ProfileRow icon={User} label="ອາຍຸ" value={member.age ? `${member.age} ປີ` : "-"} />
              <ProfileRow icon={Phone} label="ເບີໂທ" value={member.phone} />
              <ProfileRow icon={MapPin} label="ທີ່ຢູ່" value={address} />
            </div>
          </section>

          {/* Position */}
          {member.role && (
            <section>
              <ProfileSectionTitle>ຕຳແໜ່ງ</ProfileSectionTitle>
              <div className="flex items-center gap-3">
                <Star className="w-4 h-4 text-primary flex-shrink-0" />
                <span className="text-xs text-muted-foreground w-20 flex-shrink-0">ໜ້າທີ່</span>
                <span className="text-sm font-medium text-foreground min-w-0 truncate">
                  {member.role}
                </span>
                <span
                  className={`ml-auto shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full border ${
                    isAlive
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-slate-100 text-slate-500 border-slate-200"
                  }`}
                >
                  {isAlive ? "ກຳລັງດຳລົງ" : "ສິ້ນສຸດ"}
                </span>
              </div>
            </section>
          )}

          {/* Family */}
          <section>
            <ProfileSectionTitle>ຄອບຄົວ</ProfileSectionTitle>

            {(parent || mother) && (
              <div className="mb-4">
                <p className="text-xs text-muted-foreground mb-2">ພໍ່ / ແມ່</p>
                <div className="space-y-2">
                  {parent && (
                    <RelCard
                      m={parent}
                      sideLabel={parent.gender === "F" ? "ແມ່" : "ພໍ່"}
                      onSelect={onSelect}
                    />
                  )}
                  {mother && <RelCard m={mother} sideLabel="ແມ່" onSelect={onSelect} />}
                </div>
              </div>
            )}

            {spouses.length > 0 && (
              <div className="mb-4">
                <p className="text-xs text-muted-foreground mb-2">ຄູ່ສົມລົດ</p>
                <div className="space-y-2">
                  {spouses.map((s) => (
                    <RelCard key={s.id} m={s} sideLabel="ຄູ່ສົມລົດ" onSelect={onSelect} />
                  ))}
                </div>
              </div>
            )}

            {olderSiblings.length > 0 && (
              <div className="mb-4">
                <p className="text-xs text-muted-foreground mb-2">
                  ອ້າຍ / ເອື້ອຍ{" "}
                  <span className="text-muted-foreground/70">({olderSiblings.length})</span>
                </p>
                <div className="space-y-2">
                  {olderSiblings.map((s) => (
                    <RelCard
                      key={s.member.id}
                      m={s.member}
                      sideLabel={`${siblingWord(s.member, true)}ຜູ້ທີ ${s.rank} · ລູກຜູ້ທີ ${s.birth}`}
                      onSelect={onSelect}
                    />
                  ))}
                </div>
              </div>
            )}

            {youngerSiblings.length > 0 && (
              <div className="mb-4">
                <p className="text-xs text-muted-foreground mb-2">
                  ນ້ອງ <span className="text-muted-foreground/70">({youngerSiblings.length})</span>
                </p>
                <div className="space-y-2">
                  {youngerSiblings.map((s) => (
                    <RelCard
                      key={s.member.id}
                      m={s.member}
                      sideLabel={`${siblingWord(s.member, false)}ຜູ້ທີ ${s.rank} · ລູກຜູ້ທີ ${s.birth}`}
                      onSelect={onSelect}
                    />
                  ))}
                </div>
              </div>
            )}

            {children.length > 0 && (
              <div>
                <p className="text-xs text-muted-foreground mb-2">
                  ລູກ <span className="text-muted-foreground/70">({children.length})</span>
                </p>
                <div className="space-y-2">
                  {orderedChildren.map((c, i) => (
                    <RelCard
                      key={c.id}
                      m={c}
                      sideLabel={`ລູກຜູ້ທີ ${i + 1} · ${c.gender === "F" ? "ລູກສາວ" : "ລູກຊາຍ"}${i === 0 && orderedChildren.length > 1 ? " (ກົກ)" : ""}${i === orderedChildren.length - 1 && orderedChildren.length > 1 ? " (ຫຼ້າ)" : ""}`}
                      onSelect={onSelect}
                    />
                  ))}
                </div>
              </div>
            )}

            {!parent &&
              !mother &&
              spouses.length === 0 &&
              elderSiblings.length === 0 &&
              children.length === 0 && <p className="text-sm text-muted-foreground">ບໍ່ມີຂໍ້ມູນຄອບຄົວ</p>}
          </section>

          {/* Actions — matching leadership detail panel footer */}
          <div className="grid grid-cols-3 gap-2 pt-2">
            {onEdit && (
              <button
                onClick={() => onEdit(member)}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-colors"
              >
                <Pencil className="h-4 w-4" /> ແກ້ໄຂ
              </button>
            )}
            <button
              onClick={handleShare}
              className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-border bg-background text-foreground font-semibold text-sm hover:bg-muted transition-colors"
            >
              <Share2 className="h-4 w-4" /> ແຊຣ໌
            </button>
            <button
              onClick={handlePrint}
              className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-border bg-background text-foreground font-semibold text-sm hover:bg-muted transition-colors"
            >
              <Printer className="h-4 w-4" /> ພິມ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
