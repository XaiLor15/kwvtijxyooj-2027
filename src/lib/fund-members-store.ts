// Fund members store — public.fund_members (enrollment only; money comes from
// the transactions store). Readable by everyone, writable by admins (RLS).
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { assertPermission } from "@/lib/access";
import { newId } from "@/lib/ids";
import type { FundMember } from "@/lib/models";
import { createStore, runOptimistic, watchTable } from "@/lib/store-kit";
import { cascadeDeleteMemberDonations } from "@/lib/treasury-store";

type FmRow = Database["public"]["Tables"]["fund_members"]["Row"];
type FmInsert = Database["public"]["Tables"]["fund_members"]["Insert"];

function fromRow(r: FmRow): FundMember {
  return {
    id: r.id,
    memberId: r.member_id,
    joinedAt: r.joined_at ?? "",
    status: r.status ?? "active",
    note: r.note ?? "",
    createdAt: Number(r.created_at ?? Date.now()),
    updatedAt: Number(r.updated_at ?? Date.now()),
  };
}

function toRow(o: Partial<FundMember>): Partial<FmInsert> {
  const row: Partial<FmInsert> = {};
  if (o.id !== undefined) row.id = o.id;
  if (o.memberId !== undefined) row.member_id = o.memberId;
  if (o.joinedAt !== undefined) row.joined_at = o.joinedAt;
  if (o.status !== undefined) row.status = o.status;
  if (o.note !== undefined) row.note = o.note;
  if (o.createdAt !== undefined) row.created_at = o.createdAt;
  if (o.updatedAt !== undefined) row.updated_at = o.updatedAt;
  return row;
}

const store = createStore<FundMember[]>([], init);

async function hydrate(): Promise<void> {
  const { data, error } = await supabase
    .from("fund_members")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) {
    console.error("fund_members hydrate", error);
    return;
  }
  store.set((data ?? []).map(fromRow));
}

function init(): void {
  void hydrate();
  watchTable<FmRow>("fund_members", {
    onInsert(row) {
      if (!store.get().some((x) => x.id === row.id)) store.update((l) => [fromRow(row), ...l]);
    },
    onUpdate(row) {
      store.update((l) => l.map((x) => (x.id === row.id ? fromRow(row) : x)));
    },
    onDelete(old) {
      store.update((l) => l.filter((x) => x.id !== old.id));
    },
  });
}

interface FundInput {
  memberId: number;
  joinedAt?: string;
  status?: string;
  note?: string;
}

/** Enrolls a member (or re-activates an existing enrollment). Returns the record or null. */
export async function addFundMember({
  memberId,
  joinedAt,
  status = "active",
  note = "",
}: FundInput): Promise<FundMember | null> {
  if (!memberId) throw new Error("memberId required");
  if (!assertPermission("create", "fund")) return null;
  const existing = store.get().find((x) => x.memberId === memberId);
  if (existing) {
    const patch = { status, note, joinedAt: joinedAt || existing.joinedAt, updatedAt: Date.now() };
    const ok = await runOptimistic(
      store,
      (l) => l.map((x) => (x.memberId === memberId ? { ...x, ...patch } : x)),
      () => supabase.from("fund_members").update(toRow(patch)).eq("id", existing.id),
      "ອັບເດດບໍ່ສຳເລັດ",
    );
    return ok ? (store.get().find((x) => x.memberId === memberId) ?? null) : null;
  }
  const now = Date.now();
  const item: FundMember = {
    id: newId("FM"),
    memberId,
    joinedAt: joinedAt || new Date().toISOString().slice(0, 10),
    status,
    note,
    createdAt: now,
    updatedAt: now,
  };
  const ok = await runOptimistic(
    store,
    (l) => [item, ...l],
    () => supabase.from("fund_members").insert(toRow(item) as FmInsert),
    "ບັນທຶກບໍ່ສຳເລັດ",
  );
  return ok ? item : null;
}

export async function updateFundMember(
  memberId: number,
  patch: Partial<FundMember>,
): Promise<boolean> {
  if (!assertPermission("edit", "fund")) return false;
  const target = store.get().find((x) => x.memberId === memberId);
  if (!target) return false;
  const merged = { ...patch, updatedAt: Date.now() };
  return runOptimistic(
    store,
    (l) => l.map((x) => (x.memberId === memberId ? { ...x, ...merged } : x)),
    () => supabase.from("fund_members").update(toRow(merged)).eq("id", target.id),
    "ອັບເດດບໍ່ສຳເລັດ",
  );
}

export interface RemoveResult {
  ok: boolean;
  snapshot: FundMember[] | null;
  deletedDonations?: number;
}

/** Removes an enrollment; with `cascade`, also the member's income records. */
export async function removeFundMember(
  memberId: number,
  opts: { cascade?: boolean } = {},
): Promise<RemoveResult> {
  if (!assertPermission("delete", "fund")) return { ok: false, snapshot: null };
  const snapshot = store.get();
  const target = snapshot.find((x) => x.memberId === memberId);
  if (target) {
    const ok = await runOptimistic(
      store,
      (l) => l.filter((x) => x.memberId !== memberId),
      () => supabase.from("fund_members").delete().eq("id", target.id),
      "ລຶບບໍ່ສຳເລັດ",
    );
    if (!ok) return { ok: false, snapshot: null };
  }
  const deletedDonations = opts.cascade ? await cascadeDeleteMemberDonations(memberId) : 0;
  return { ok: true, snapshot, deletedDonations };
}

/** Undo for removeFundMember (without cascade): re-inserts the removed rows. */
export async function restoreFundMembers(snapshot: FundMember[] | null): Promise<void> {
  if (!Array.isArray(snapshot)) return;
  const currentIds = new Set(store.get().map((x) => x.id));
  const toRestore = snapshot.filter((x) => !currentIds.has(x.id));
  if (!toRestore.length) return;
  await runOptimistic(
    store,
    () => [...snapshot],
    () => supabase.from("fund_members").insert(toRestore.map((x) => toRow(x) as FmInsert)),
    "ກູ້ຄືນບໍ່ສຳເລັດ",
  );
}

export function useFundMembers(): FundMember[] {
  return store.use();
}
