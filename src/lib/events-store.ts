// Events store — public.events, realtime-synced.
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";
import { assertPermission } from "@/lib/access";
import type { ClanEvent } from "@/lib/models";
import { createStore, runOptimistic, watchTable } from "@/lib/store-kit";

type EventRow = Database["public"]["Tables"]["events"]["Row"];
type EventWrite = Database["public"]["Tables"]["events"]["Update"];

function fromRow(r: EventRow): ClanEvent {
  return {
    id: r.id,
    title: r.title ?? "ບໍ່ມີຫົວຂໍ້",
    category: r.category ?? "ງານຕະກູນ",
    status: r.status ?? "upcoming",
    description: r.description ?? "",
    date: r.date ?? "",
    time: r.time ?? "",
    location: r.location ?? "",
    organizer: r.organizer ?? "",
    attendees: r.attendees ?? 0,
    budget: Number(r.budget ?? 0),
    spent: Number(r.spent ?? 0),
    contributions: Number(r.contributions ?? 0),
    expectedPerMember: Number(r.expected_per_member ?? 0),
    tags: Array.isArray(r.tags) ? (r.tags as string[]) : [],
    cover: r.cover ?? "📅",
    colorA: r.color_a ?? "#1b4332",
    colorB: r.color_b ?? "#52b788",
  };
}

const COLUMN: Partial<Record<keyof ClanEvent, keyof EventWrite>> = {
  title: "title",
  category: "category",
  status: "status",
  description: "description",
  date: "date",
  time: "time",
  location: "location",
  organizer: "organizer",
  attendees: "attendees",
  budget: "budget",
  spent: "spent",
  contributions: "contributions",
  expectedPerMember: "expected_per_member",
  tags: "tags",
  cover: "cover",
  colorA: "color_a",
  colorB: "color_b",
};

function toRow(e: Partial<ClanEvent>): EventWrite {
  const row: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(e)) {
    const col = COLUMN[k as keyof ClanEvent];
    if (col) row[col] = col === "tags" ? ((v ?? []) as Json) : v;
  }
  return row as EventWrite;
}

const store = createStore<ClanEvent[]>([], init);

async function hydrate(): Promise<void> {
  const { data, error } = await supabase
    .from("events")
    .select("*")
    .order("id", { ascending: true });
  if (error) {
    console.error("events hydrate", error);
    return;
  }
  store.set((data ?? []).map(fromRow));
}

function init(): void {
  void hydrate();
  watchTable<EventRow>("events", {
    onInsert(row) {
      if (!store.get().some((e) => e.id === row.id)) store.update((l) => [fromRow(row), ...l]);
    },
    onUpdate(row) {
      store.update((l) => l.map((e) => (e.id === row.id ? fromRow(row) : e)));
    },
    onDelete(old) {
      store.update((l) => l.filter((e) => e.id !== old.id));
    },
  });
}

/** Returns true when saved; rolls back and shows the error otherwise. */
export async function updateEvent(id: number, patch: Partial<ClanEvent>): Promise<boolean> {
  if (!assertPermission("edit", "activities")) return false;
  return runOptimistic(
    store,
    (l) => l.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    () => supabase.from("events").update(toRow(patch)).eq("id", id),
    "ອັບເດດບໍ່ສຳເລັດ",
  );
}

export async function addEvent(data: Partial<ClanEvent>): Promise<ClanEvent | null> {
  if (!assertPermission("create", "activities")) return null;
  const merged: Partial<ClanEvent> = {
    title: "ກິດຈະກຳໃໝ່",
    category: "ງານຕະກູນ",
    status: "upcoming",
    description: "",
    date: "",
    time: "",
    location: "",
    organizer: "",
    attendees: 0,
    contributions: 0,
    budget: 0,
    spent: 0,
    tags: [],
    cover: "📅",
    colorA: "#1b4332",
    colorB: "#52b788",
    ...data,
  };
  const { data: inserted, error } = await supabase
    .from("events")
    .insert(toRow(merged))
    .select("*")
    .single();
  if (error || !inserted) {
    console.error("addEvent", error);
    toast.error("ບັນທຶກບໍ່ສຳເລັດ: " + (error?.message ?? ""));
    return null;
  }
  const obj = fromRow(inserted);
  if (!store.get().some((e) => e.id === obj.id)) store.update((l) => [obj, ...l]);
  return obj;
}

export async function deleteEvent(id: number): Promise<boolean> {
  if (!assertPermission("delete", "activities")) return false;
  return runOptimistic(
    store,
    (l) => l.filter((e) => e.id !== id),
    () => supabase.from("events").delete().eq("id", id),
    "ລຶບບໍ່ສຳເລັດ",
  );
}

export function useEvents(): ClanEvent[] {
  return store.use();
}
