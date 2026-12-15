// Treasury (transactions) store — public.transactions, realtime-synced.
// Readable by everyone, visitors included (20261127120000_public_finance_read.sql);
// writable by admins only (RLS).
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { assertPermission } from "@/lib/access";
import { onRoleChange, whenRoleReady } from "@/lib/auth-state";
import { newId } from "@/lib/ids";
import type { Transaction } from "@/lib/models";
import { createStore, runOptimistic, watchTable } from "@/lib/store-kit";

type TxRow = Database["public"]["Tables"]["transactions"]["Row"];
type TxWrite = Database["public"]["Tables"]["transactions"]["Update"];

function fromRow(r: TxRow): Transaction {
  return {
    id: r.id,
    createdAt: Number(r.created_at ?? Date.now()),
    date: r.date ?? "",
    direction: r.direction === "expense" ? "expense" : "income",
    amount: Number(r.amount ?? 0),
    description: r.description ?? "",
    eventId: r.event_id ?? undefined,
    eventTitle: r.event_title ?? "",
    category: r.category ?? undefined,
    memberId: r.member_id ?? undefined,
    type: r.type ?? "",
    contributor: r.contributor ?? "",
    method: r.method ?? "",
    note: r.note ?? "",
  };
}

const COLUMN: Partial<Record<keyof Transaction, keyof TxWrite>> = {
  id: "id",
  createdAt: "created_at",
  date: "date",
  direction: "direction",
  amount: "amount",
  description: "description",
  eventId: "event_id",
  eventTitle: "event_title",
  category: "category",
  memberId: "member_id",
  type: "type",
  contributor: "contributor",
  method: "method",
  note: "note",
};

function toRow(t: Partial<Transaction>): TxWrite {
  const row: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(t)) {
    const col = COLUMN[k as keyof Transaction];
    if (col) row[col] = v ?? null;
  }
  return row as TxWrite;
}

const store = createStore<Transaction[]>([], init);
let hydrateSeq = 0;

/**
 * Whether finance rows could be loaded. "denied" means the database still
 * refuses reads for this visitor (the public-read migration is not applied
 * yet); pages then explain that instead of showing everyone as unpaid.
 */
export type FinanceReadState = "loading" | "ok" | "denied" | "error";
const readState = createStore<FinanceReadState>("loading");

async function hydrate(): Promise<void> {
  const seq = ++hydrateSeq;
  await whenRoleReady(); // the session decides which policy applies
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .order("created_at", { ascending: false });
  if (seq !== hydrateSeq) return;
  if (error) {
    console.error("tx hydrate", error);
    store.set([]);
    readState.set(error.code === "42501" ? "denied" : "error");
    return;
  }
  store.set((data ?? []).map(fromRow));
  readState.set("ok");
}

function init(): void {
  void hydrate();
  onRoleChange(() => void hydrate());
  watchTable<TxRow>("transactions", {
    onInsert(row) {
      if (!store.get().some((t) => t.id === row.id)) store.update((l) => [fromRow(row), ...l]);
    },
    onUpdate(row) {
      store.update((l) => l.map((t) => (t.id === row.id ? fromRow(row) : t)));
    },
    onDelete(old) {
      store.update((l) => l.filter((t) => t.id !== old.id));
    },
  });
}

export type NewTransaction = Partial<Transaction> & Pick<Transaction, "direction" | "amount">;

/** Admin only. Returns the new id, or null when not saved. */
export async function addTransaction(t: NewTransaction): Promise<string | null> {
  if (!assertPermission("create", "finance")) return null;
  const item: Transaction = {
    id: newId("TXN"),
    createdAt: Date.now(),
    date: new Date().toISOString().slice(0, 10),
    description: "",
    eventTitle: "",
    type: "",
    contributor: "",
    method: "",
    note: "",
    ...t,
  };
  const ok = await runOptimistic(
    store,
    (l) => [item, ...l],
    () =>
      supabase
        .from("transactions")
        .insert(toRow(item) as Database["public"]["Tables"]["transactions"]["Insert"]),
    "ບັນທຶກບໍ່ສຳເລັດ",
  );
  return ok ? item.id : null;
}

export async function updateTransaction(id: string, patch: Partial<Transaction>): Promise<boolean> {
  if (!assertPermission("edit", "finance")) return false;
  const { id: _ignored, ...rest } = patch;
  return runOptimistic(
    store,
    (l) => l.map((t) => (t.id === id ? { ...t, ...rest } : t)),
    () => supabase.from("transactions").update(toRow(rest)).eq("id", id),
    "ອັບເດດບໍ່ສຳເລັດ",
  );
}

export async function deleteTransaction(id: string): Promise<boolean> {
  if (!assertPermission("delete", "finance")) return false;
  return runOptimistic(
    store,
    (l) => l.filter((t) => t.id !== id),
    () => supabase.from("transactions").delete().eq("id", id),
    "ລຶບບໍ່ສຳເລັດ",
  );
}

/**
 * Deletes every income record credited to this member (same rule as
 * fund-finance isDonation: direction "income", linked by memberId).
 * Returns the number deleted, or -1 when the delete failed (nothing changed).
 */
export async function cascadeDeleteMemberDonations(memberId: number): Promise<number> {
  if (!assertPermission("delete", "finance")) return -1;
  const targets = store.get().filter((t) => t.memberId === memberId && t.direction === "income");
  if (targets.length === 0) return 0;
  const ids = new Set(targets.map((t) => t.id));
  const ok = await runOptimistic(
    store,
    (l) => l.filter((t) => !ids.has(t.id)),
    () =>
      supabase
        .from("transactions")
        .delete()
        .in("id", [...ids]),
    "ລຶບປະຫວັດການບໍລິຈາກບໍ່ສຳເລັດ",
  );
  return ok ? targets.length : -1;
}

export function useTransactions(): Transaction[] {
  return store.use();
}

/** Load state of the finance rows (also starts loading them). */
export function useFinanceReadState(): FinanceReadState {
  store.use();
  return readState.use();
}

/** Income / expense / balance of one event. */
export function eventTotals(txns: readonly Transaction[], eventId: number | null | undefined) {
  let income = 0;
  let expense = 0;
  for (const t of txns) {
    if (t.eventId !== eventId) continue;
    if (t.direction === "expense") expense += Math.abs(t.amount);
    else income += Math.abs(t.amount);
  }
  return { income, expense, balance: income - expense };
}
