// Part of the /leadership page (split out of src/routes/leadership.tsx).
import { Leader, statusMeta } from "./shared";
import { Building2, Calendar, Mail, Phone, ScrollText, Star, X } from "lucide-react";

export function DetailPanel({
  leader,
  onClose,
  onViewMember,
  onEdit,
}: {
  leader: Leader;
  onClose: () => void;
  onViewMember: (id?: number) => void;
  onEdit?: () => void;
}) {
  const sm = statusMeta(leader.status);
  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-start justify-end"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full overflow-y-auto bg-card border-l border-border shadow-2xl flex flex-col"
        style={{ animation: "slideIn 0.25s ease" }}
      >
        {/* Header */}
        <div className="bg-primary p-6 relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center text-white hover:bg-white/30 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center text-white font-bold text-xl mb-4 select-none">
            {leader.initials}
          </div>
          <div className="text-xl font-bold text-white mb-1">{leader.name}</div>
          <div className="text-sm text-white/80 mb-3">{leader.position}</div>
          <div className="flex gap-2 flex-wrap">
            <span className="text-xs bg-white/20 text-white px-2.5 py-1 rounded-full">
              {leader.generation}
            </span>
            <span className="text-xs bg-white/20 text-white px-2.5 py-1 rounded-full">
              {leader.department}
            </span>
            <span className={`text-xs px-2.5 py-1 rounded-full border ${sm.cls}`}>{sm.label}</span>
          </div>
        </div>

        <div className="p-6 space-y-6 flex-1">
          {/* Achievements */}
          <section>
            <div className="text-xs font-bold text-primary uppercase tracking-wider mb-2">
              ຜົນສຳເລັດ
            </div>
            <ul className="space-y-2">
              {leader.achievements.map((a, i) => (
                <li key={i} className="flex items-start gap-2">
                  <Star className="w-3.5 h-3.5 text-primary mt-0.5 flex-shrink-0" />
                  <span className="text-sm text-muted-foreground">{a}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Contact */}
          <section>
            <div className="text-xs font-bold text-primary uppercase tracking-wider mb-2">
              ຂໍ້ມູນຕິດຕໍ່
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span className="text-xs text-muted-foreground w-16">ໂທລະສັບ</span>
                <span className="text-sm font-medium text-foreground">{leader.phone}</span>
              </div>
              <div className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span className="text-xs text-muted-foreground w-16">ອີເມລ</span>
                <span className="text-sm font-medium text-foreground">{leader.email}</span>
              </div>
              <div className="flex items-center gap-3">
                <Building2 className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span className="text-xs text-muted-foreground w-16">ພາກສ່ວນ</span>
                <span className="text-sm font-medium text-foreground">{leader.department}</span>
              </div>
            </div>
          </section>

          {/* Service */}
          <section>
            <div className="text-xs font-bold text-primary uppercase tracking-wider mb-2">
              ການດຳລົງຕຳແໜ່ງ
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <Calendar className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span className="text-xs text-muted-foreground w-16">ເລີ່ມ</span>
                <span className="text-sm font-medium text-foreground">{leader.startYear}</span>
              </div>
              <div className="flex items-center gap-3">
                <ScrollText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span className="text-xs text-muted-foreground w-16">ສາຍຕະກູນ</span>
                <span className="text-sm font-medium text-foreground">{leader.lineage}</span>
              </div>
            </div>
          </section>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            {onEdit && (
              <button
                onClick={onEdit}
                className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-sm hover:bg-primary/90 transition-colors"
              >
                ແກ້ໄຂຂໍ້ມູນ
              </button>
            )}
            <button
              onClick={() => onViewMember(leader.memberId)}
              disabled={!leader.memberId}
              className="flex-1 py-2.5 rounded-xl border border-border bg-background text-foreground font-semibold text-sm hover:bg-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              ໂປຣໄຟລ໌ສະມາຊິກ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
