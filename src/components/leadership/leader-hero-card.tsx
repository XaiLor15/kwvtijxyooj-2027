// Part of the /leadership page (split out of src/routes/leadership.tsx).
import { Leader, termLabel } from "./shared";
import { PersonAvatar } from "@/components/person-avatar";
import { Building2, CalendarRange, Crown, GitBranch, MapPin, Phone } from "lucide-react";

const realPhone = (p?: string) => !!p && p !== "-" && p !== "020-xxxx-xxxx";

// Featured card for the top-ranked serving leader.
export function LeaderHeroCard({
  leader,
  onClick,
  onViewMember,
}: {
  leader: Leader;
  onClick: () => void;
  onViewMember: (id?: number) => void;
}) {
  const term = termLabel(leader);
  const facts = [
    leader.department && { Icon: Building2, text: leader.department },
    term && { Icon: CalendarRange, text: `ວາລະ ${term}` },
    (leader.memberGen || leader.lineage) && {
      Icon: GitBranch,
      text: [leader.memberGen ? `Phaj ${leader.memberGen}` : "", leader.lineage]
        .filter(Boolean)
        .join(" · "),
    },
    leader.village && leader.village !== "-" && { Icon: MapPin, text: `ບ້ານ${leader.village}` },
    realPhone(leader.phone) && { Icon: Phone, text: leader.phone },
  ].filter(Boolean) as { Icon: typeof Crown; text: string }[];

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      className="relative cursor-pointer overflow-hidden rounded-2xl bg-primary p-6 text-primary-foreground shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-8"
    >
      <Crown
        className="pointer-events-none absolute -right-6 -top-6 h-40 w-40 rotate-12 text-primary-foreground/10"
        strokeWidth={1.25}
      />
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
        <PersonAvatar
          name={leader.name}
          photo={leader.image || leader.photo}
          initials={leader.initials}
          className="h-20 w-20 rounded-2xl text-2xl"
          onPrimary
        />
        <div className="min-w-0 flex-1 space-y-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
            <Crown className="h-3.5 w-3.5" /> ຫົວໜ້າຕະກູນປັດຈຸບັນ
          </span>
          <div>
            <div className="text-2xl font-bold leading-tight sm:text-3xl">{leader.name}</div>
            <div className="mt-1 text-sm text-primary-foreground/85">{leader.position}</div>
          </div>
          {facts.length > 0 && (
            <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-primary-foreground/85">
              {facts.map(({ Icon, text }) => (
                <span key={text} className="inline-flex items-center gap-1.5">
                  <Icon className="h-4 w-4" /> {text}
                </span>
              ))}
            </div>
          )}
          {leader.bio && (
            <p className="line-clamp-2 max-w-2xl text-sm text-primary-foreground/75">
              {leader.bio}
            </p>
          )}
        </div>
        {leader.memberId ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onViewMember(leader.memberId);
            }}
            className="w-fit shrink-0 rounded-xl bg-primary-foreground/15 px-5 py-2.5 text-sm font-semibold text-primary-foreground backdrop-blur transition-colors hover:bg-primary-foreground/25"
          >
            ເບິ່ງໃນສາຍຕະກູນ
          </button>
        ) : null}
      </div>
    </div>
  );
}
