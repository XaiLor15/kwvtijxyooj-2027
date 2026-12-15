// Shared store factory for the leadership and elders tables (same shape:
// real columns + free-form UI extras in the JSONB `data` column).
//   - visitors / pending users load only public columns (see public-read.ts)
//   - edits send only changed columns; `data` is written whole, and only when
//     an extra field changed, so unloaded private fields are never overwritten
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { assertPermission, type Module } from "@/lib/access";
import { onRoleChange, whenRoleReady } from "@/lib/auth-state";
import { changedFields } from "@/lib/diff";
import { purgeOwnerMedia, type MediaOwner } from "@/lib/media-store";
import type { PersonRecord } from "@/lib/models";
import { readSource } from "@/lib/public-read";
import { createStore, runOptimistic, watchTable } from "@/lib/store-kit";
import { normalizeBranch } from "@/lib/utils";

type DbRow = Record<string, unknown> & { id: number };

interface PersonStoreConfig {
  table: "leadership" | "elders";
  module: Module;
  defaultPersonType: string;
  /** Extra real columns beyond the common ones: field name → column name. */
  extraColumns: Record<string, string>;
  mediaOwner?: MediaOwner;
}

const COMMON_COLUMNS: Record<string, string> = {
  name: "name",
  position: "position",
  department: "department",
  branch: "branch",
  phone: "phone",
  photo: "photo",
  bio: "bio",
  memberId: "member_id",
  displayOrder: "display_order",
  active: "active",
  personType: "person_type",
};
// When two UI fields map to one column, this one wins.
const COLUMN_PRIMARY: Record<string, string> = { position: "position" };
// Fields that are never stored in `data`.
const RESERVED = new Set([
  "id",
  "createdAt",
  "updatedAt",
  "data",
  "member_id",
  "display_order",
  "person_type",
  "created_at",
  "updated_at",
]);

export function createPersonStore<T extends PersonRecord>(cfg: PersonStoreConfig) {
  const columns = { ...COMMON_COLUMNS, ...cfg.extraColumns };
  const isColumnField = (k: string) => k in columns || RESERVED.has(k);

  function fromRow(r: DbRow): T {
    const extra = (r.data && typeof r.data === "object" ? r.data : {}) as Record<string, unknown>;
    const obj: Record<string, unknown> = {
      // JSONB extras first, so a stray key in `data` can never override a real column.
      ...extra,
      id: r.id,
      name: r.name ?? "",
      position: r.position ?? "",
      department: r.department ?? "",
      branch: normalizeBranch(r.branch as string | null),
      phone: r.phone ?? "",
      photo: r.photo ?? null,
      bio: r.bio ?? "",
      memberId: r.member_id ?? undefined,
      displayOrder: r.display_order ?? 0,
      active: r.active !== false,
      personType: r.person_type ?? cfg.defaultPersonType,
      createdAt: r.created_at ?? null,
      updatedAt: r.updated_at ?? null,
    };
    for (const [field, col] of Object.entries(cfg.extraColumns)) {
      if (!(field in COMMON_COLUMNS)) obj[field] = r[col] ?? (field === "note" ? "" : undefined);
    }
    return obj as T;
  }

  function extrasOf(o: Record<string, unknown>): Json {
    const extra: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(o)) if (!isColumnField(k) && v !== undefined) extra[k] = v;
    return extra as Json;
  }

  function normalize(row: Record<string, unknown>): Record<string, unknown> {
    if ("branch" in row) row.branch = normalizeBranch(row.branch as string | null);
    if ("display_order" in row) row.display_order = Number(row.display_order) || 0;
    if ("active" in row) row.active = row.active !== false;
    if ("age" in row) row.age = row.age === "" || row.age == null ? null : Number(row.age);
    if ("member_id" in row) row.member_id = row.member_id ?? null;
    return row;
  }

  /** Full row for inserts. */
  function toInsertRow(o: Record<string, unknown>): Record<string, unknown> {
    const row: Record<string, unknown> = { person_type: cfg.defaultPersonType };
    for (const [field, col] of Object.entries(columns)) {
      if (o[field] === undefined || (col in row && field !== COLUMN_PRIMARY[col])) continue;
      row[col] = o[field];
    }
    row.data = extrasOf(o);
    return normalize(row);
  }

  /** Only changed columns; `data` (whole object) only when an extra changed. */
  function toPartialRow(
    changed: Record<string, unknown>,
    merged: Record<string, unknown>,
  ): Record<string, unknown> {
    const row: Record<string, unknown> = {};
    let extrasChanged = false;
    for (const [k, v] of Object.entries(changed)) {
      const col = columns[k];
      if (col) {
        // Two fields can share a column (elders: role → position); the primary one wins.
        if (col in row && k !== COLUMN_PRIMARY[col]) continue;
        row[col] = v;
      } else if (!RESERVED.has(k)) extrasChanged = true;
    }
    if (extrasChanged) row.data = extrasOf(merged);
    return normalize(row);
  }

  const sortItems = (list: T[]) =>
    [...list].sort(
      (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || Number(a.id) - Number(b.id),
    );

  const store = createStore<T[]>([], init);
  let fullLoaded = false;
  let hydrateSeq = 0;
  const set = (list: T[]) => store.set(sortItems(list));

  async function hydrate(): Promise<void> {
    const seq = ++hydrateSeq;
    const src = readSource(cfg.table, await whenRoleReady());
    const { data, error } = await supabase
      .from(src.from as "leadership")
      .select(src.columns)
      .order("display_order", { ascending: true })
      .order("id", { ascending: true });
    if (seq !== hydrateSeq) return;
    if (error) {
      console.error(`${cfg.table} hydrate`, error);
      return;
    }
    fullLoaded = src.full;
    set(((data ?? []) as unknown as DbRow[]).map(fromRow));
  }

  function init(): void {
    void hydrate();
    onRoleChange(() => void hydrate());
    watchTable<DbRow>(cfg.table, {
      onInsert(row) {
        if (!store.get().some((l) => l.id === row.id)) set([fromRow(row), ...store.get()]);
      },
      onUpdate(row) {
        set(store.get().map((l) => (l.id === row.id ? fromRow(row) : l)));
      },
      onDelete(old) {
        set(store.get().filter((l) => l.id !== old.id));
      },
    });
  }

  async function add(item: Partial<T>): Promise<T | null> {
    if (!assertPermission("create", cfg.module)) return null;
    const nextOrder =
      item?.displayOrder != null
        ? item.displayOrder
        : store.get().reduce((max, l) => Math.max(max, l.displayOrder ?? 0), 0) + 1;
    const row = toInsertRow({ ...item, displayOrder: nextOrder, active: item?.active !== false });
    const { data: inserted, error } = await supabase
      .from(cfg.table as "leadership")
      .insert(row as never)
      .select("*")
      .single();
    if (error || !inserted) {
      console.error(`add ${cfg.table}`, error);
      toast.error("ບັນທຶກບໍ່ສຳເລັດ: " + (error?.message ?? ""));
      return null;
    }
    const obj = fromRow(inserted as unknown as DbRow);
    if (!store.get().some((l) => l.id === obj.id)) set([obj, ...store.get()]);
    return obj;
  }

  async function update(id: number, patch: Partial<T>): Promise<boolean> {
    if (!assertPermission("edit", cfg.module)) return false;
    if (!fullLoaded) await hydrate();
    const prev = store.get().find((l) => l.id === id);
    if (!prev) return false;
    const merged = { ...prev, ...patch } as T;
    const changed = changedFields(
      prev as Record<string, unknown>,
      merged as Record<string, unknown>,
      ["id", "createdAt", "updatedAt"],
    );
    const row = toPartialRow(changed, merged as Record<string, unknown>);
    if (Object.keys(row).length === 0) return true;
    return runOptimistic(
      store,
      (l) => sortItems(l.map((x) => (x.id === id ? merged : x))),
      () =>
        supabase
          .from(cfg.table as "leadership")
          .update(row as never)
          .eq("id", id),
      "ອັບເດດບໍ່ສຳເລັດ",
    );
  }

  async function remove(id: number): Promise<boolean> {
    if (!assertPermission("delete", cfg.module)) return false;
    const ok = await runOptimistic(
      store,
      (l) => l.filter((x) => x.id !== id),
      () =>
        supabase
          .from(cfg.table as "leadership")
          .delete()
          .eq("id", id),
      "ລຶບບໍ່ສຳເລັດ",
    );
    if (ok && cfg.mediaOwner) await purgeOwnerMedia(cfg.mediaOwner, id);
    return ok;
  }

  return {
    add,
    update,
    remove,
    use: () => store.use(),
    __internals: { toPartialRow, toInsertRow, fromRow },
  };
}
