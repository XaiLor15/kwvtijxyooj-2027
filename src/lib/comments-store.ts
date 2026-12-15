// News comments (table news_comments). Loaded per post on demand, realtime-synced.
// The author's name and user id are filled in by the database, not the client.
import { useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { assertPermission } from "@/lib/access";

export type NewsComment = Database["public"]["Tables"]["news_comments"]["Row"];

const byNews = new Map<number, NewsComment[]>();
const loaded = new Set<number>();
const listeners = new Set<() => void>();
let version = 0;
let channelStarted = false;

function emit() {
  version += 1;
  for (const l of listeners) l();
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function put(row: NewsComment) {
  const list = byNews.get(row.news_id) ?? [];
  if (list.some((c) => c.id === row.id)) return;
  byNews.set(
    row.news_id,
    [row, ...list].sort((a, b) => b.created_at.localeCompare(a.created_at)),
  );
}

function startChannel() {
  if (channelStarted || typeof window === "undefined") return;
  channelStarted = true;
  supabase
    .channel("realtime:news_comments")
    .on("postgres_changes", { event: "*", schema: "public", table: "news_comments" }, (payload) => {
      if (payload.eventType === "INSERT") put(payload.new as NewsComment);
      else if (payload.eventType === "DELETE") {
        const old = payload.old as Partial<NewsComment>;
        for (const [id, list] of byNews)
          byNews.set(
            id,
            list.filter((c) => c.id !== old.id),
          );
      }
      emit();
    })
    .subscribe();
}

async function load(newsId: number) {
  if (loaded.has(newsId)) return;
  loaded.add(newsId);
  const { data, error } = await supabase
    .from("news_comments")
    .select("*")
    .eq("news_id", newsId)
    .order("created_at", { ascending: false });
  if (error) {
    loaded.delete(newsId);
    console.error("comments load", error);
    return;
  }
  byNews.set(newsId, data ?? []);
  emit();
}

const EMPTY: NewsComment[] = [];

export function useNewsComments(newsId: number | null | undefined): NewsComment[] {
  useEffect(() => {
    startChannel();
    if (newsId != null) void load(newsId);
  }, [newsId]);
  useSyncExternalStore(
    subscribe,
    () => version,
    () => 0,
  );
  return newsId == null ? EMPTY : (byNews.get(newsId) ?? EMPTY);
}

/** Returns true when the comment was saved. */
export async function addComment(newsId: number, body: string): Promise<boolean> {
  if (!assertPermission("create", "comments")) return false;
  const text = body.trim();
  if (!text) return false;
  const { data, error } = await supabase
    .from("news_comments")
    .insert({ news_id: newsId, body: text })
    .select("*")
    .single();
  if (error || !data) {
    console.error("addComment", error);
    toast.error("ສົ່ງຄຳເຫັນບໍ່ສຳເລັດ: " + (error?.message ?? ""));
    return false;
  }
  put(data);
  emit();
  return true;
}

export async function deleteComment(comment: NewsComment): Promise<boolean> {
  const prev = byNews.get(comment.news_id) ?? [];
  byNews.set(
    comment.news_id,
    prev.filter((c) => c.id !== comment.id),
  );
  emit();
  const { error } = await supabase.from("news_comments").delete().eq("id", comment.id);
  if (error) {
    console.error("deleteComment", error);
    toast.error("ລຶບບໍ່ສຳເລັດ: " + error.message);
    byNews.set(comment.news_id, prev);
    emit();
    return false;
  }
  return true;
}
