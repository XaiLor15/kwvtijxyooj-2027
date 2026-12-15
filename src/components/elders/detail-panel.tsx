// Part of the /elders page (split out of src/routes/elders.tsx).
import { Section } from "./section";
import { Elder } from "./shared";
import { MEMBERS } from "@/lib/members-data";
import { formatAddress } from "@/lib/utils";
import {
  Award,
  Baby,
  CheckCircle2,
  Flame,
  Image,
  MapPin,
  Pencil,
  Phone,
  UsersRound,
  X,
} from "lucide-react";

export function DetailPanel({
  elder,
  onClose,
  onViewMember,
  onEdit,
  onViewPhotos,
  hasPhotos,
}: {
  elder: Elder;
  onClose: () => void;
  onViewMember: (id?: number) => void;
  onEdit?: () => void;
  onViewPhotos: () => void;
  hasPhotos: boolean;
}) {
  const isDeceased = elder.status === "deceased";

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-start justify-end"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-screen overflow-y-auto bg-background shadow-2xl animate-in slide-in-from-right duration-200"
      >
        {/* Header */}
        <div className={`p-8 relative ${isDeceased ? "bg-slate-500" : "bg-primary"}`}>
          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-8 h-8 rounded-lg bg-white/20 hover:bg-white/30 flex items-center justify-center text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="relative inline-block mb-4">
            <div className="w-20 h-20 rounded-2xl bg-white/20 flex items-center justify-center text-2xl font-bold text-white">
              {elder.initials}
            </div>
            {isDeceased && (
              <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-slate-600 flex items-center justify-center">
                <Flame className="w-4 h-4 text-white" />
              </div>
            )}
          </div>

          <div className="text-xl font-bold text-white mb-1">{elder.name}</div>
          <div className="text-sm text-white/80 mb-4">
            {isDeceased
              ? elder.birthYear
                ? `ເກີດ ${elder.birthYear}`
                : "ລ່ວງລັບແລ້ວ"
              : elder.age
                ? `ອາຍຸ ${elder.age} ປີ`
                : "ອາຍຸ —"}{" "}
            · {elder.role}
          </div>

          <div className="flex flex-wrap gap-2">
            {[elder.generation, elder.lineage, elder.province].map((tag) => (
              <span key={tag} className="text-xs bg-white/20 text-white px-2.5 py-0.5 rounded-full">
                {tag}
              </span>
            ))}
          </div>
        </div>

        <div className="p-6">
          <Section title="ການປະກອບສ່ວນ">
            {elder.contributions.map((c, i) => (
              <div key={i} className="flex gap-2 items-start mb-2">
                <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                <span className="text-sm text-muted-foreground">{c}</span>
              </div>
            ))}
          </Section>

          <Section title="ກຽດຕິຍົດ ແລະ ຕຳແໜ່ງ">
            <div className="flex flex-wrap gap-2">
              {elder.honors.map((h, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1.5 text-xs font-medium bg-primary/10 text-primary px-3 py-1.5 rounded-full border border-primary/20"
                >
                  <Award className="w-3 h-3" />
                  {h}
                </span>
              ))}
            </div>
          </Section>

          <Section title="ຄອບຄົວ">
            {(() => {
              const linkedMember = MEMBERS.find((m) => m.id === elder.memberId);
              const memberAddress =
                linkedMember?.address ||
                formatAddress({
                  village: linkedMember?.village ?? elder.village,
                  district: linkedMember?.district ?? elder.district,
                  province: linkedMember?.province ?? elder.province,
                }) ||
                "-";
              return (
                <>
                  <div className="bg-muted rounded-xl p-3 mb-3">
                    <MapPin className="w-4 h-4 text-muted-foreground mb-1.5" />
                    <div className="text-xs text-muted-foreground mb-0.5">ທີ່ຢູ່ (ຈາກຂໍ້ມູນສະມາຊິກ)</div>
                    <div className="text-sm font-semibold text-foreground">{memberAddress}</div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-muted rounded-xl p-3">
                      <Baby className="w-4 h-4 text-muted-foreground mb-1.5" />
                      <div className="text-xs text-muted-foreground mb-0.5">ລູກ</div>
                      <div className="text-sm font-semibold text-foreground">
                        {elder.children} ຄົນ
                      </div>
                    </div>
                    <div className="bg-muted rounded-xl p-3">
                      <UsersRound className="w-4 h-4 text-muted-foreground mb-1.5" />
                      <div className="text-xs text-muted-foreground mb-0.5">ຫຼານ</div>
                      <div className="text-sm font-semibold text-foreground">
                        {elder.grandchildren} ຄົນ
                      </div>
                    </div>
                  </div>
                </>
              );
            })()}
          </Section>

          {!isDeceased && elder.phone && (
            <Section title="ຂໍ້ມູນຕິດຕໍ່">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Phone className="w-4 h-4 text-primary" />
                {elder.phone}
              </div>
            </Section>
          )}

          {isDeceased && (
            <div className="bg-muted border border-border rounded-xl p-4 mb-6 text-center">
              <Flame className="w-6 h-6 text-slate-400 mx-auto mb-2" />
              <div className="text-sm text-muted-foreground leading-relaxed">
                ດ້ວຍຄວາມເຄົາລົບ ແລະ ລໍາລຶກ
                <br />
                {elder.birthYear ? (
                  <strong className="text-foreground">ເກີດ {elder.birthYear}</strong>
                ) : null}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 mb-3">
            {onEdit && (
              <button
                onClick={onEdit}
                className="py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors inline-flex items-center justify-center gap-1.5"
              >
                <Pencil className="w-4 h-4" /> ແກ້ໄຂຂໍ້ມູນ
              </button>
            )}
            <button
              onClick={() => onViewMember(elder.memberId)}
              disabled={!elder.memberId}
              className="py-2.5 rounded-xl border border-border bg-background text-foreground text-sm font-semibold hover:bg-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              ໂປຣໄຟລ໌ສະມາຊິກ
            </button>
          </div>
          {hasPhotos && (
            <button
              onClick={onViewPhotos}
              className="w-full mb-8 py-2.5 rounded-xl border border-primary/30 bg-primary/5 text-primary text-sm font-semibold hover:bg-primary/10 transition-colors inline-flex items-center justify-center gap-1.5"
            >
              <Image className="w-4 h-4" /> ດູຮູບອະດີດ
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
