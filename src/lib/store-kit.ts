// Minimal building blocks shared by every data store:
//   createStore()   – state + subscribe + a React hook (useSyncExternalStore)
//   watchTable()    – Supabase realtime INSERT/UPDATE/DELETE for one table
//   runOptimistic() – apply a local change, run the write, roll back on error
import { useEffect, useSyncExternalStore } from "react";
import { toast } from "sonner";
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export interface Store<T> {
  get(): T;
  set(next: T): void;
  update(fn: (prev: T) => T): void;
  subscribe(cb: () => void): () => void;
  /** React hook; `init` runs once on the client before the first subscription. */
  use(): T;
}

export function createStore<T>(initial: T, init?: () => void): Store<T> {
  let state = initial;
  let started = false;
  const listeners = new Set<() => void>();
  const start = () => {
    if (started || typeof window === "undefined") return;
    started = true;
    init?.();
  };
  const store: Store<T> = {
    get: () => state,
    set(next) {
      state = next;
      for (const l of listeners) l();
    },
    update(fn) {
      store.set(fn(state));
    },
    subscribe(cb) {
      start();
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    use() {
      useEffect(start, []);
      return useSyncExternalStore(store.subscribe, store.get, store.get);
    },
  };
  return store;
}

type Row = Record<string, unknown>;

export interface TableHandlers<R extends Row> {
  onInsert?(row: R): void;
  onUpdate?(row: R): void;
  onDelete?(old: Partial<R>): void;
  onAny?(): void;
}

/** Subscribes to realtime changes of a public table. */
export function watchTable<R extends Row>(table: string, h: TableHandlers<R>): void {
  try {
    supabase
      .channel(`realtime:${table}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table },
        (payload: RealtimePostgresChangesPayload<R>) => {
          if (payload.eventType === "INSERT") h.onInsert?.(payload.new as R);
          else if (payload.eventType === "UPDATE") h.onUpdate?.(payload.new as R);
          else if (payload.eventType === "DELETE") h.onDelete?.(payload.old as Partial<R>);
          h.onAny?.();
        },
      )
      .subscribe();
  } catch (err) {
    console.error(`[${table}] realtime subscribe failed`, err);
  }
}

/**
 * Optimistic write: applies `apply` to the store, awaits `write`, and restores
 * the previous state (with an error toast) if the write fails.
 */
export async function runOptimistic<T>(
  store: Store<T>,
  apply: (prev: T) => T,
  write: () => PromiseLike<{ error: { message: string } | null }>,
  failMessage: string,
): Promise<boolean> {
  const prev = store.get();
  store.set(apply(prev));
  const { error } = await write();
  if (error) {
    console.error(failMessage, error);
    toast.error(`${failMessage}: ${error.message}`);
    store.set(prev);
    return false;
  }
  return true;
}
