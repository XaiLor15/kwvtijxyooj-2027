// Event photo gallery — public.gallery rows pointing at files in the
// clan-media Storage bucket. Exposed as { [eventId]: GalleryItem[] }.
// Older rows hold a base64 data URL in `url` and no `path`; they still display.
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { assertPermission } from "@/lib/access";
import type { GalleryItem } from "@/lib/models";
import { removeMediaObjects, uploadMedia, validateMedia, type Uploaded } from "@/lib/storage";
import { createStore, runOptimistic, watchTable } from "@/lib/store-kit";

type GalleryRow = Database["public"]["Tables"]["gallery"]["Row"];
export type GalleryByEvent = Record<number, GalleryItem[]>;

const toItem = (r: GalleryRow): GalleryItem => ({
  id: r.id,
  url: r.url,
  name: r.name ?? "",
  path: r.path ?? null,
});

const store = createStore<GalleryByEvent>({}, init);

function add(map: GalleryByEvent, eventId: number, items: GalleryItem[]): GalleryByEvent {
  const list = map[eventId] ?? [];
  const fresh = items.filter((x) => !list.some((y) => y.id === x.id));
  return fresh.length ? { ...map, [eventId]: [...list, ...fresh] } : map;
}

async function hydrate(): Promise<void> {
  const { data, error } = await supabase
    .from("gallery")
    .select("*")
    .order("id", { ascending: true });
  if (error) {
    console.error("gallery hydrate", error);
    return;
  }
  const map: GalleryByEvent = {};
  for (const r of data ?? []) (map[r.event_id] ??= []).push(toItem(r));
  store.set(map);
}

function init(): void {
  void hydrate();
  watchTable<GalleryRow>("gallery", {
    onInsert: (r) => store.update((m) => add(m, r.event_id, [toItem(r)])),
    onDelete: (old) => {
      const next: GalleryByEvent = {};
      for (const [k, list] of Object.entries(store.get()))
        next[Number(k)] = list.filter((x) => x.id !== old.id);
      store.set(next);
    },
  });
}

/** Uploads images to Storage and records them. Returns how many were saved. */
export async function addImages(eventId: number, files: File[]): Promise<number> {
  if (!assertPermission("edit", "activities")) return 0;
  const uploaded: Uploaded[] = [];
  for (const file of files) {
    const problem = validateMedia(file, "image");
    if (problem) {
      toast.error(problem);
      continue;
    }
    try {
      uploaded.push(await uploadMedia(file, `gallery/${eventId}`));
    } catch (e) {
      console.error("gallery upload", e);
      toast.error(`ອັບໂຫຼດບໍ່ສຳເລັດ: ${e instanceof Error ? e.message : file.name}`);
    }
  }
  if (uploaded.length === 0) return 0;
  const rows = uploaded.map((u) => ({ event_id: eventId, url: u.url, path: u.path, name: u.name }));
  const { data: inserted, error } = await supabase.from("gallery").insert(rows).select("*");
  if (error) {
    console.error("addImages", error);
    toast.error("ບັນທຶກຮູບບໍ່ສຳເລັດ: " + error.message);
    await removeMediaObjects(uploaded.map((u) => u.path)); // don't leave orphans in storage
    return 0;
  }
  store.update((m) => add(m, eventId, (inserted ?? []).map(toItem)));
  return inserted?.length ?? 0;
}

/** Deletes the gallery row, then its storage object. */
export async function removeImage(eventId: number, imgId: number): Promise<boolean> {
  if (!assertPermission("edit", "activities")) return false;
  const target = (store.get()[eventId] ?? []).find((i) => i.id === imgId);
  const ok = await runOptimistic(
    store,
    (m) => ({ ...m, [eventId]: (m[eventId] ?? []).filter((i) => i.id !== imgId) }),
    () => supabase.from("gallery").delete().eq("id", imgId),
    "ລຶບບໍ່ສຳເລັດ",
  );
  if (ok && target?.path) await removeMediaObjects([target.path]);
  return ok;
}

export function useGallery(eventId: number | null | undefined): GalleryItem[] {
  const all = store.use();
  return eventId == null ? [] : (all[eventId] ?? []);
}
