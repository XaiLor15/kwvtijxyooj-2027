// Part of the /activities page (split out of src/routes/activities.tsx).
import { useState } from "react";
import { CategoryIcon } from "./category-icon";
import { DonationsTab } from "./donations-tab";
import { ExpensesTab } from "./expenses-tab";
import { GalleryTab } from "./gallery-tab";
import { InfoTab } from "./info-tab";
import { ParticipantsTab } from "./participants-tab";
import { CATEGORY_BAND, eventStatus, fmt } from "./shared";
import { useEvents } from "@/lib/events-store";
import { useGallery } from "@/lib/gallery-store";
import { useParticipants } from "@/lib/participants-store";
import { eventTotals, useTransactions } from "@/lib/treasury-store";
import {
  Banknote,
  CalendarDays,
  ClipboardList,
  CreditCard,
  DollarSign,
  Image as ImageIcon,
  MapPin,
  Trash2,
  User,
  Users,
  X,
} from "lucide-react";

// ── Event Detail Modal (5 interactive sections) ──────────────────────────────
export function EventDetailModal({
  eventId,
  onClose,
  onOpenFinance,
  onRequestDelete,
}: {
  eventId: number;
  onClose: () => void;
  onOpenFinance?: (eventId: number | null, action?: "income" | "expense") => void;
  onRequestDelete?: () => void;
}) {
  const events = useEvents();
  const selected = events.find((e) => e.id === eventId) ?? null;
  const [detailTab, setDetailTab] = useState("info");

  const participants = useParticipants(eventId);
  const gallery = useGallery(eventId);
  const txns = useTransactions();

  if (!selected) return null;

  const donations = txns.filter((t) => t.eventId === eventId && t.direction !== "expense");
  const expenses = txns.filter((t) => t.eventId === eventId && t.direction === "expense");
  const totals = eventTotals(txns, eventId);
  const spent = totals.expense || selected.spent || 0;

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-background rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-auto shadow-2xl animate-in slide-in-from-bottom-4 duration-250"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Hero band */}
        <div
          className={`bg-gradient-to-br ${CATEGORY_BAND[selected.category] ?? "from-emerald-800 to-emerald-500"} p-8 relative`}
        >
          <div className="absolute top-4 right-4 flex items-center gap-2">
            {onRequestDelete && (
              <button
                onClick={onRequestDelete}
                className="w-8 h-8 rounded-full bg-white/20 text-white flex items-center justify-center hover:bg-rose-500/80 transition"
                title="ລຶບກິດຈະກຳ"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/20 text-white flex items-center justify-center hover:bg-white/30 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center mb-4">
            <CategoryIcon category={selected.category} className="w-8 h-8 text-white" />
          </div>

          <div className="flex gap-2 mb-3 flex-wrap">
            <span className="bg-white/25 text-white rounded-full px-3 py-0.5 text-xs font-bold">
              {selected.category}
            </span>
            <span
              className="rounded-full px-3 py-0.5 text-xs font-bold"
              style={{ background: eventStatus(selected).bg, color: eventStatus(selected).text }}
            >
              {eventStatus(selected).label}
            </span>
          </div>

          <h2 className="text-white text-xl font-bold mb-3 leading-snug">{selected.title}</h2>

          <div className="flex flex-wrap gap-4 text-white/80 text-sm">
            <span className="flex items-center gap-1">
              <CalendarDays className="w-3.5 h-3.5" />
              {selected.date}
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" />
              {selected.location}
            </span>
            <span className="flex items-center gap-1">
              <User className="w-3.5 h-3.5" />
              {selected.organizer}
            </span>
          </div>

          {/* Quick stats — live */}
          <div className="flex flex-wrap gap-3 mt-5">
            {[
              { Icon: Users, val: participants.length + " ຄົນ", lbl: "ເຂົ້າຮ່ວມ" },
              { Icon: CreditCard, val: donations.length + " ລາຍການ", lbl: "ບໍລິຈາກ" },
              { Icon: Banknote, val: fmt(totals.income) + " ກີບ", lbl: "ຍອດບໍລິຈາກ" },
              { Icon: DollarSign, val: fmt(spent) + " ກີບ", lbl: "ໃຊ້ໄປ" },
            ].map(({ Icon, val, lbl }) => (
              <div key={lbl} className="bg-white/20 rounded-xl px-4 py-2 text-center min-w-[80px]">
                <Icon className="w-4 h-4 text-white/80 mx-auto mb-1" />
                <div className="text-white font-bold text-sm">{val}</div>
                <div className="text-white/65 text-xs">{lbl}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Detail tabs */}
        <div className="border-b border-border flex px-6 overflow-x-auto">
          {[
            ["info", <ClipboardList className="w-3.5 h-3.5" />, "ຂໍ້ມູນ"],
            ["attendees", <Users className="w-3.5 h-3.5" />, "ຜູ້ຮ່ວມ"],
            ["contributions", <CreditCard className="w-3.5 h-3.5" />, "ບໍລິຈາກ"],
            ["expenses", <DollarSign className="w-3.5 h-3.5" />, "ຄ່າໃຊ້ຈ່າຍ"],
            ["gallery", <ImageIcon className="w-3.5 h-3.5" />, "ຮູບພາບ"],
          ]
            .map((t) => t as [string, React.ReactNode, string])
            .map(([id, icon, label]) => (
              <button
                key={id}
                onClick={() => setDetailTab(id)}
                className={`flex items-center gap-1.5 px-4 py-3 border-b-2 text-xs whitespace-nowrap transition ${
                  detailTab === id
                    ? "border-emerald-700 text-emerald-800 font-bold"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:border-emerald-300"
                }`}
              >
                {icon}
                {label}
              </button>
            ))}
        </div>

        <div className="p-6 space-y-4">
          {detailTab === "info" && <InfoTab event={selected} />}
          {detailTab === "attendees" && (
            <ParticipantsTab eventId={eventId} participants={participants} />
          )}
          {detailTab === "contributions" && (
            <DonationsTab
              donations={donations}
              total={totals.income}
              onOpenFinance={onOpenFinance ? () => onOpenFinance(eventId, "income") : undefined}
            />
          )}
          {detailTab === "expenses" && (
            <ExpensesTab
              expenses={expenses}
              spent={spent}
              onOpenFinance={onOpenFinance ? () => onOpenFinance(eventId, "expense") : undefined}
            />
          )}
          {detailTab === "gallery" && <GalleryTab eventId={eventId} gallery={gallery} />}
        </div>
      </div>
    </div>
  );
}
