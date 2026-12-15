// News store — public.news, realtime-synced. Attached media live in
// media_items / Storage; comments in comments-store.
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database, Json } from "@/integrations/supabase/types";
import { assertPermission } from "@/lib/access";
import { purgeOwnerMedia } from "@/lib/media-store";
import type { NewsItem } from "@/lib/models";
import { createStore, runOptimistic, watchTable } from "@/lib/store-kit";

type NewsRow = Database["public"]["Tables"]["news"]["Row"];
type NewsWrite = Database["public"]["Tables"]["news"]["Update"];

export const NEWS_CATEGORIES = ["ປະກາດ", "ກິດຈະກຳ", "ປະຊຸມ", "ການເງິນ", "ລຳລຶກ", "ດ່ວນ"];

function fromRow(r: NewsRow): NewsItem {
  return {
    id: r.id,
    title: r.title ?? "ບໍ່ມີຫົວຂໍ້",
    summary: r.summary ?? "",
    content: r.content ?? "",
    category: r.category ?? NEWS_CATEGORIES[0],
    author: r.author ?? "ບໍ່ລະບຸ",
    date: r.date ?? "",
    tags: Array.isArray(r.tags) ? (r.tags as string[]) : [],
    views: r.views ?? 0,
    comments: r.comments ?? 0,
    pinned: !!r.pinned,
    featured: !!r.featured,
    urgent: !!r.urgent,
    image: r.image ?? null,
  };
}

// Only these fields are ever written; views/comments are maintained by the database.
const EDITABLE = [
  "title",
  "summary",
  "content",
  "category",
  "author",
  "date",
  "tags",
  "pinned",
  "featured",
  "urgent",
  "image",
] as const;
function toRow(patch: Partial<NewsItem>): NewsWrite {
  const row: Record<string, unknown> = {};
  for (const k of EDITABLE)
    if (k in patch) row[k] = k === "tags" ? ((patch.tags ?? []) as Json) : patch[k];
  return row as NewsWrite;
}

const store = createStore<NewsItem[]>([], init);

async function hydrate(): Promise<void> {
  const { data, error } = await supabase.from("news").select("*").order("id", { ascending: false });
  if (error) {
    console.error("news hydrate", error);
    return;
  }
  store.set((data ?? []).map(fromRow));
}

function init(): void {
  void hydrate();
  watchTable<NewsRow>("news", {
    onInsert(row) {
      if (!store.get().some((n) => n.id === row.id)) store.update((l) => [fromRow(row), ...l]);
    },
    onUpdate(row) {
      store.update((l) => l.map((n) => (n.id === row.id ? fromRow(row) : n)));
    },
    onDelete(old) {
      store.update((l) => l.filter((n) => n.id !== old.id));
    },
  });
}

export type NewsInput = Partial<Omit<NewsItem, "id" | "views" | "comments">>;

/** Returns the saved news item, or null (the error was already shown). */
export async function addNews(data: NewsInput): Promise<NewsItem | null> {
  if (!assertPermission("create", "news")) return null;
  const item: NewsInput = {
    title: data.title?.trim() || "ບໍ່ມີຫົວຂໍ້",
    summary: data.summary?.trim() || "",
    content: data.content?.trim() || "",
    category: data.category || NEWS_CATEGORIES[0],
    author: data.author?.trim() || "ບໍ່ລະບຸ",
    date: data.date || new Date().toISOString().slice(0, 10),
    tags: Array.isArray(data.tags) ? data.tags : [],
    pinned: !!data.pinned,
    featured: !!data.featured,
    urgent: !!data.urgent,
    image: typeof data.image === "string" && /^https?:/.test(data.image) ? data.image : null,
  };
  const { data: inserted, error } = await supabase
    .from("news")
    .insert(toRow(item))
    .select("*")
    .single();
  if (error || !inserted) {
    console.error("addNews", error);
    toast.error("ບັນທຶກບໍ່ສຳເລັດ: " + (error?.message ?? ""));
    return null;
  }
  const obj = fromRow(inserted);
  if (!store.get().some((n) => n.id === obj.id)) store.update((l) => [obj, ...l]);
  return obj;
}

/** Saves only editable columns; rolls back on failure. */
export async function updateNews(id: number, patch: NewsInput): Promise<boolean> {
  if (!assertPermission("edit", "news")) return false;
  const row = toRow(patch);
  if (!store.get().some((n) => n.id === id)) return false;
  if (Object.keys(row).length === 0) return true;
  return runOptimistic(
    store,
    (l) => l.map((n) => (n.id === id ? { ...n, ...(row as Partial<NewsItem>) } : n)),
    () => supabase.from("news").update(row).eq("id", id),
    "ອັບເດດບໍ່ສຳເລັດ",
  );
}

/** Deletes the post; comments and media rows go with it (DB cascade/trigger), files are purged here. */
export async function deleteNews(id: number): Promise<boolean> {
  if (!assertPermission("delete", "news")) return false;
  const ok = await runOptimistic(
    store,
    (l) => l.filter((n) => n.id !== id),
    () => supabase.from("news").delete().eq("id", id),
    "ລຶບບໍ່ສຳເລັດ",
  );
  if (ok) await purgeOwnerMedia("news", id);
  return ok;
}

// Counted once per browser session per post; atomic on the server.
const viewed = new Set<number>();
export async function incrementNewsViews(id: number): Promise<void> {
  if (viewed.has(id)) return;
  viewed.add(id);
  const { data, error } = await supabase.rpc("increment_news_views", { _news_id: id });
  if (error) {
    console.error("incrementNewsViews", error);
    return;
  }
  if (typeof data === "number")
    store.update((l) => l.map((n) => (n.id === id ? { ...n, views: data } : n)));
}

export function useNews(): NewsItem[] {
  return store.use();
}
