// Part of the /activities page (split out of src/routes/activities.tsx).
import { useState } from "react";
import { EVENT_CATEGORIES, fmtKip } from "./shared";
import { SearchableMemberSelect } from "@/components/searchable-member-select";
import { updateEvent } from "@/lib/events-store";
import { MEMBERS, getMemberById } from "@/lib/members-data";
import { type ClanEvent } from "@/lib/models";
import { usePermissions } from "@/lib/permissions";
import { Banknote, CalendarDays, Clock, Edit, MapPin, Save, Star, User } from "lucide-react";
import { toast } from "sonner";

// ── Tab: Info (editable) ─────────────────────────────────────────────────────
export function InfoTab({ event }: { event: ClanEvent }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(event);
  const set = <K extends keyof ClanEvent>(k: K, v: ClanEvent[K]) =>
    setForm((p) => ({ ...p, [k]: v }));

  function startEdit() {
    setForm(event);
    setEditing(true);
  }
  const canEditEvent = usePermissions().canEdit("activities");
  async function save() {
    const ok = await updateEvent(event.id, {
      title: form.title,
      organizer: form.organizer,
      category: form.category,
      date: form.date,
      time: form.time,
      location: form.location,
      expectedPerMember: Number(form.expectedPerMember) || 0,
      description: form.description,
    });
    if (!ok) return; // the store already showed the error
    setEditing(false);
    toast.success("ບັນທຶກຂໍ້ມູນກິດຈະກຳແລ້ວ");
  }

  if (editing) {
    return (
      <div className="space-y-3">
        <div className="flex justify-between items-center">
          <h4 className="font-bold text-foreground">ແກ້ໄຂຂໍ້ມູນ</h4>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-emerald-600 mb-1">ຊື່ກິດຈະກຳ *</label>
            <input
              type="text"
              value={form.title ?? ""}
              onChange={(e) => set("title", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-muted/30 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/40 focus:border-emerald-400 transition"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-emerald-600 mb-1">ຜູ້ຈັດງານ *</label>
            <SearchableMemberSelect
              value={MEMBERS.find((m) => m.name === form.organizer)?.id ?? ""}
              onChange={(id) => set("organizer", getMemberById(id)?.name ?? "")}
              placeholder="ເລືອກຜູ້ຈັດງານ..."
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-emerald-600 mb-1">ປະເພດກິດຈະກຳ</label>
            <select
              value={form.category}
              onChange={(e) => set("category", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-muted/30 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/40 focus:border-emerald-400 transition text-foreground"
            >
              {EVENT_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-emerald-600 mb-1">ວັນທີຈັດງານ *</label>
            <input
              type="date"
              value={form.date ?? ""}
              onChange={(e) => set("date", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-muted/30 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/40 focus:border-emerald-400 transition"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-emerald-600 mb-1">ເວລາຈັດງານ *</label>
            <input
              type="text"
              placeholder="08:00 – 16:00"
              value={form.time ?? ""}
              onChange={(e) => set("time", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-muted/30 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/40 focus:border-emerald-400 transition"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-emerald-600 mb-1">ສະຖານທີ່ *</label>
            <input
              type="text"
              value={form.location ?? ""}
              onChange={(e) => set("location", e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-muted/30 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/40 focus:border-emerald-400 transition"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-emerald-600 mb-1">
              ຈຳນວນເງິນຕໍ່ຄົນ (ກີບ) *
            </label>
            <input
              type="number"
              placeholder="50000"
              value={form.expectedPerMember ?? ""}
              onChange={(e) => set("expectedPerMember", Number(e.target.value) || 0)}
              className="w-full px-3 py-2 rounded-lg border border-border bg-muted/30 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/40 focus:border-emerald-400 transition"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold text-emerald-600 mb-1">ລາຍລະອຽດ</label>
          <textarea
            rows={3}
            value={form.description ?? ""}
            onChange={(e) => set("description", e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-border bg-muted/30 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400/40 focus:border-emerald-400 transition resize-vertical"
          />
        </div>
        <div className="flex gap-2">
          <button
            onClick={save}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-800 text-white text-sm font-semibold hover:bg-emerald-700 transition"
          >
            <Save className="w-3.5 h-3.5" /> ບັນທຶກ
          </button>
          <button
            onClick={() => setEditing(false)}
            className="px-4 py-2 rounded-lg bg-muted text-foreground text-sm hover:bg-muted/70 transition"
          >
            ຍົກເລີກ
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-start gap-2">
        <h4 className="font-bold text-foreground">ລາຍລະອຽດ</h4>
        {canEditEvent && (
          <button
            onClick={startEdit}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100 transition shrink-0"
          >
            <Edit className="w-3 h-3" /> ແກ້ໄຂ
          </button>
        )}
      </div>
      <p className="text-muted-foreground text-sm leading-relaxed">{event.description}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {[
          [<CalendarDays className="w-3.5 h-3.5" />, "ວັນທີ", event.date],
          [<Clock className="w-3.5 h-3.5" />, "ເວລາ", event.time],
          [<MapPin className="w-3.5 h-3.5" />, "ສະຖານທີ", event.location],
          [<User className="w-3.5 h-3.5" />, "ຜູ້ຈັດງານ", event.organizer],
          [
            <Banknote className="w-3.5 h-3.5" />,
            "ຈຳນວນເງິນຕໍ່ຄົນ",
            fmtKip(event.expectedPerMember) + " ກີບ",
          ],
          [<Star className="w-3.5 h-3.5" />, "ປະເພດກິດຈະກຳ", event.category],
        ]
          .map((row) => row as [React.ReactNode, string, React.ReactNode])
          .map(([icon, k, v]) => (
            <div key={k} className="bg-muted/50 rounded-xl p-3 border border-border">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
                {icon}
                {k}
              </div>
              <div className="text-sm text-foreground font-semibold">{v}</div>
            </div>
          ))}
      </div>
      {Array.isArray(event.tags) && (
        <div className="flex flex-wrap gap-2">
          {event.tags.map((t: string) => (
            <span
              key={t}
              className="bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full px-3 py-0.5 text-xs"
            >
              #{t}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
