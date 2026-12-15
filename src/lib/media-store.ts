// Images / videos attached to news posts and elders (table media_items,
// files in the clan-media Storage bucket). Realtime-synced.
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { assertPermission, type Module } from "@/lib/access";
import { removeMediaObjects, uploadMedia, validateMedia, type MediaKind } from "@/lib/storage";

export type MediaItem = Database["public"]["Tables"]["media_items"]["Row"];
export type MediaOwner = MediaItem["owner_type"];

const MODULE_OF: Record<MediaOwner, Module> = { news: "news", elder: "elders" };
const FOLDER_OF: Record<MediaOwner, string> = { news: "news", elder: "elders" };

let items: MediaItem[] = [];
let snapshot: MediaItem[] = [];
const listeners = new Set<() => void>();
let initialized = false;

function emit() {
  snapshot = items.slice();
  for (const l of listeners) l();
}
function subscribe(cb: () => void) {
  ensureInit();
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
function getSnapshot() {
  return snapshot;
}

async function hydrate() {
  const { data, error } = await supabase
    .from("media_items")
    .select("*")
    .order("id", { ascending: true });
  if (error) {
    console.error("media hydrate", error);
    return;
  }
  items = data ?? [];
  emit();
}

function ensureInit() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  void hydrate();
  supabase
    .channel("realtime:media_items")
    .on("postgres_changes", { event: "*", schema: "public", table: "media_items" }, (payload) => {
      if (payload.eventType === "INSERT") {
        const row = payload.new as MediaItem;
        if (!items.some((m) => m.id === row.id)) items = [...items, row];
      } else if (payload.eventType === "UPDATE") {
        const row = payload.new as MediaItem;
        items = items.map((m) => (m.id === row.id ? row : m));
      } else if (payload.eventType === "DELETE") {
        const old = payload.old as Partial<MediaItem>;
        items = items.filter((m) => m.id !== old.id);
      }
      emit();
    })
    .subscribe();
}

export function useMedia(
  ownerType: MediaOwner,
  ownerId: number | null | undefined,
  kind?: MediaKind,
) {
  useEffect(() => {
    ensureInit();
  }, []);
  const all = useSyncExternalStore(subscribe, getSnapshot, () => snapshot);
  return useMemo(
    () =>
      all.filter(
        (m) => m.owner_type === ownerType && m.owner_id === ownerId && (!kind || m.kind === kind),
      ),
    [all, ownerType, ownerId, kind],
  );
}

/** Uploads files and attaches them. Returns the number saved. */
export async function addMedia(
  ownerType: MediaOwner,
  ownerId: number,
  files: File[],
  only?: MediaKind,
): Promise<number> {
  if (!assertPermission("edit", MODULE_OF[ownerType])) return 0;
  let saved = 0;
  for (const file of files) {
    const problem = validateMedia(file, only);
    if (problem) {
      toast.error(problem);
      continue;
    }
    let up;
    try {
      up = await uploadMedia(file, `${FOLDER_OF[ownerType]}/${ownerId}`);
    } catch (e) {
      console.error("media upload", e);
      toast.error(`ອັບໂຫຼດບໍ່ສຳເລັດ: ${e instanceof Error ? e.message : file.name}`);
      continue;
    }
    const kind: MediaKind = file.type.startsWith("video/") ? "video" : "image";
    const { data, error } = await supabase
      .from("media_items")
      .insert({
        owner_type: ownerType,
        owner_id: ownerId,
        kind,
        path: up.path,
        url: up.url,
        name: up.name,
      })
      .select("*")
      .single();
    if (error || !data) {
      console.error("media insert", error);
      toast.error("ບັນທຶກບໍ່ສຳເລັດ: " + (error?.message ?? file.name));
      await removeMediaObjects([up.path]);
      continue;
    }
    if (!items.some((m) => m.id === data.id)) {
      items = [...items, data];
      emit();
    }
    saved += 1;
  }
  return saved;
}

export async function removeMedia(item: MediaItem): Promise<boolean> {
  if (!assertPermission("edit", MODULE_OF[item.owner_type])) return false;
  const prev = items;
  items = items.filter((m) => m.id !== item.id);
  emit();
  const { error } = await supabase.from("media_items").delete().eq("id", item.id);
  if (error) {
    console.error("media delete", error);
    toast.error("ລຶບບໍ່ສຳເລັດ: " + error.message);
    items = prev;
    emit();
    return false;
  }
  await removeMediaObjects([item.path]);
  return true;
}

/**
 * Call after a news post / elder was deleted: the DB trigger already removed
 * the media rows, this removes the files from Storage.
 */
export async function purgeOwnerMedia(ownerType: MediaOwner, ownerId: number): Promise<void> {
  const owned = items.filter((m) => m.owner_type === ownerType && m.owner_id === ownerId);
  if (!owned.length) return;
  items = items.filter((m) => !owned.includes(m));
  emit();
  await removeMediaObjects(owned.map((m) => m.path));
}
