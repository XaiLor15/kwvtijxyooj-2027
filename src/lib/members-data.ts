// Members store — public.members + public.member_relations, realtime-synced.
//
// members.parent_id is the father (lineage). member_relations holds every
// parent→child link (father and mother) and spouses (stored both ways by a DB
// trigger). Edits send only the changed columns, so private columns that were
// not loaded for this user are never overwritten.
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { assertPermission } from "@/lib/access";
import { onRoleChange, whenRoleReady } from "@/lib/auth-state";
import { changedFields } from "@/lib/diff";
import type { Gender, LifeStatus, Member, MemberInput } from "@/lib/models";
import { readSource } from "@/lib/public-read";
import { createStore, watchTable } from "@/lib/store-kit";
import {
  ageFromBirthdate,
  formatAddress,
  normalizeBranch,
  normalizeDistrict,
  normalizeProvince,
  normalizeVillage,
} from "@/lib/utils";

type MemberRow = Database["public"]["Tables"]["members"]["Row"];
type MemberWrite = Database["public"]["Tables"]["members"]["Update"];
type RelationRow = Database["public"]["Tables"]["member_relations"]["Row"];

// ---- Row <-> object mapping ----
function fromRow(r: Partial<MemberRow> & { id: number }): Member {
  return {
    id: r.id,
    name: r.name ?? "ບໍ່ມີຊື່",
    nickname: r.nickname ?? "",
    gender: (r.gender === "F" ? "F" : "M") as Gender,
    // Computed from the birthdate when known, so it never goes stale.
    age: ageFromBirthdate(r.birthdate) ?? r.age ?? 0,
    gen: r.gen ?? 1,
    role: r.role ?? "ສະມາຊິກ",
    branch: normalizeBranch(r.branch),
    village: r.village ?? "-",
    district: r.district ?? "-",
    province: r.province ?? "-",
    address: r.address ?? "",
    status: (r.status === "deceased" ? "deceased" : "alive") as LifeStatus,
    phone: r.phone ?? "-",
    photo: r.photo ?? null,
    parent: r.parent_id ?? undefined,
    note: r.note ?? undefined,
    birthdate: r.birthdate ?? undefined,
    category: r.category ?? undefined,
    position: r.position ?? undefined,
    children: [],
    spouse: [],
    parents: [],
  };
}

const COLUMN: Record<string, keyof MemberWrite> = {
  name: "name",
  nickname: "nickname",
  gender: "gender",
  age: "age",
  gen: "gen",
  role: "role",
  branch: "branch",
  village: "village",
  district: "district",
  province: "province",
  address: "address",
  status: "status",
  phone: "phone",
  photo: "photo",
  parent: "parent_id",
  note: "note",
  birthdate: "birthdate",
  category: "category",
  position: "position",
};

/** Maps known member fields to DB columns; everything else is ignored. */
function toRow(m: Partial<Member>): MemberWrite {
  const row: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(m)) {
    const col = COLUMN[k];
    if (!col) continue;
    row[col] = col === "parent_id" ? (v ?? null) : col === "birthdate" && v === "" ? null : v;
  }
  return row as MemberWrite;
}

// ---- Store state ----
const store = createStore<Member[]>([], init);
/** Live, read-only view of the current members (prefer useMembers() in components). */
export const MEMBERS: readonly Member[] = new Proxy([] as Member[], {
  get: (_t, prop) => Reflect.get(store.get(), prop),
  has: (_t, prop) => Reflect.has(store.get(), prop),
});
// Whether the loaded rows include private columns (phone, address, ...).
let fullLoaded = false;
let hydrateSeq = 0;

function attachRelations(list: Member[], rels: RelationRow[]): Member[] {
  const fresh = list.map((m) => ({
    ...m,
    children: [] as number[],
    spouse: [] as number[],
    parents: [] as number[],
  }));
  const byId = new Map(fresh.map((m) => [m.id, m]));
  for (const r of rels) {
    const owner = byId.get(r.member_id);
    const other = byId.get(r.related_id);
    if (r.relation_type === "child") {
      if (owner && !owner.children.includes(r.related_id)) owner.children.push(r.related_id);
      if (other && !other.parents.includes(r.member_id)) other.parents.push(r.member_id);
    } else if (r.relation_type === "spouse" && owner && !owner.spouse.includes(r.related_id)) {
      owner.spouse.push(r.related_id);
    }
  }
  return fresh;
}

async function hydrate(): Promise<void> {
  const seq = ++hydrateSeq;
  const src = readSource("members", await whenRoleReady());
  const [membersRes, relationsRes] = await Promise.all([
    supabase
      .from(src.from as "members")
      .select(src.columns)
      .order("id", { ascending: true }),
    supabase.from("member_relations").select("*"),
  ]);
  if (seq !== hydrateSeq) return; // a newer load (e.g. after login/logout) superseded this one
  if (membersRes.error) {
    console.error("members hydrate", membersRes.error);
    return;
  }
  fullLoaded = src.full;
  const rows = (membersRes.data ?? []) as unknown as MemberRow[];
  store.set(attachRelations(rows.map(fromRow), relationsRes.data ?? []));
}

async function reloadRelations(): Promise<void> {
  const { data } = await supabase.from("member_relations").select("*");
  if (data) store.set(attachRelations(store.get(), data));
}

function init(): void {
  void hydrate();
  // Reload when the user signs in/out or is approved: the visible columns change,
  // and private data must not linger after logout.
  onRoleChange(() => void hydrate());
  watchTable<MemberRow>("members", {
    onInsert(row) {
      if (!store.get().some((m) => m.id === row.id)) store.update((l) => [fromRow(row), ...l]);
    },
    onUpdate(row) {
      store.update((l) =>
        l.map((m) =>
          m.id === row.id
            ? { ...fromRow(row), children: m.children, spouse: m.spouse, parents: m.parents }
            : m,
        ),
      );
    },
    onDelete(old) {
      store.update((l) => l.filter((m) => m.id !== old.id));
    },
  });
  watchTable<RelationRow>("member_relations", { onAny: () => void reloadRelations() });
}

// ---- Family helpers (relations are the single source; parent_id = father/lineage) ----
export function getMotherId(
  member: Pick<Member, "parent" | "parents"> | null | undefined,
): number | null {
  if (!member) return null;
  return (member.parents ?? []).find((id) => id !== member.parent) ?? null;
}

/** Children through either parent, de-duplicated. */
export function getChildren(member: Member | null | undefined, all: readonly Member[]): Member[] {
  if (!member) return [];
  const ids = new Set(member.children ?? []);
  for (const m of all) if (m.parent === member.id) ids.add(m.id);
  return all.filter((m) => ids.has(m.id));
}

const RELATION_CONFLICT = {
  onConflict: "member_id,related_id,relation_type",
  ignoreDuplicates: true,
};

/**
 * Sets the mother and/or the spouse list of a member in member_relations.
 * Returns true when all writes succeeded.
 */
export async function setFamilyLinks(
  memberId: number,
  { mother, spouses }: { mother?: number | null; spouses?: number[] } = {},
): Promise<boolean> {
  const me = store.get().find((m) => m.id === memberId);
  if (!me) return false;
  const ops: PromiseLike<{ error: { message: string } | null }>[] = [];
  const rel = () => supabase.from("member_relations");
  if (mother !== undefined) {
    const current = getMotherId(me);
    const next = mother ? Number(mother) : null;
    if (current !== next) {
      if (current)
        ops.push(
          rel()
            .delete()
            .eq("member_id", current)
            .eq("related_id", memberId)
            .eq("relation_type", "child"),
        );
      if (next)
        ops.push(
          rel().upsert(
            { member_id: next, related_id: memberId, relation_type: "child" },
            RELATION_CONFLICT,
          ),
        );
    }
  }
  if (spouses !== undefined) {
    const next = new Set(spouses.map(Number).filter((id) => id && id !== memberId));
    const current = new Set(me.spouse);
    for (const id of current)
      if (!next.has(id))
        ops.push(
          rel()
            .delete()
            .eq("member_id", memberId)
            .eq("related_id", id)
            .eq("relation_type", "spouse"),
        );
    for (const id of next)
      if (!current.has(id))
        ops.push(
          rel().upsert(
            { member_id: memberId, related_id: id, relation_type: "spouse" },
            RELATION_CONFLICT,
          ),
        );
  }
  if (!ops.length) return true;
  const results = await Promise.all(ops);
  await reloadRelations();
  const failed = results.find((r) => r.error);
  if (failed?.error) {
    console.error("setFamilyLinks", failed.error);
    toast.error("ບັນທຶກຄວາມສຳພັນບໍ່ສຳເລັດ: " + failed.error.message);
    return false;
  }
  return true;
}

export function getMemberById(id: number | null | undefined): Member | null {
  return store.get().find((m) => m.id === id) ?? null;
}

/** Creates a member (and mother/spouse links). Returns it, or null on failure. */
export async function addMember(data: MemberInput): Promise<Member | null> {
  if (!assertPermission("create", "members")) return null;
  const village = normalizeVillage(data.village ?? "");
  const district = normalizeDistrict(data.district ?? "");
  const province = normalizeProvince(data.province ?? "");
  const merged: Partial<Member> = {
    name: data.name?.trim() || "ບໍ່ມີຊື່",
    nickname: data.nickname ?? "",
    gender: data.gender ?? "M",
    age: Number(data.age) || 0,
    gen: Number(data.gen) || 1,
    role: data.role ?? "ສະມາຊິກ",
    branch: normalizeBranch(data.branch),
    status: data.status ?? "alive",
    phone: data.phone ?? "-",
    photo: data.photo ?? null,
    parent: data.parent ?? undefined,
    note: data.note,
    birthdate: data.birthdate,
    category: data.category,
    position: data.position,
    village: village || "-",
    district: district || "-",
    province: province || "-",
    address: formatAddress({ village, district, province }) || data.address || "",
  };
  const { data: inserted, error } = await supabase
    .from("members")
    .insert(toRow(merged) as Database["public"]["Tables"]["members"]["Insert"])
    .select("*")
    .single();
  if (error || !inserted) {
    console.error("addMember", error);
    toast.error("ບັນທຶກສະມາຊິກບໍ່ສຳເລັດ: " + (error?.message ?? ""));
    return null;
  }
  const obj = fromRow(inserted);
  if (!store.get().some((m) => m.id === obj.id)) store.update((l) => [obj, ...l]);
  // The father link is created by a DB trigger; mother/spouses are set here.
  if (data.mother || data.spouses?.length) {
    await setFamilyLinks(obj.id, { mother: data.mother ?? null, spouses: data.spouses ?? [] });
  } else if (obj.parent) {
    await reloadRelations();
  }
  return getMemberById(obj.id) ?? obj;
}

/**
 * Saves only the fields that actually changed, so private columns that were
 * not loaded (or not touched) are never overwritten. Returns the updated
 * member, or null when nothing was saved.
 */
export async function updateMember(id: number, input: MemberInput): Promise<Member | null> {
  if (!assertPermission("edit", "members")) return null;
  const { mother, spouses, ...patch } = input ?? {};
  if (!getMemberById(id)) return null;
  if (!fullLoaded) await hydrate();
  const current = getMemberById(id);
  if (!current) return null;
  const next: Member = { ...current, ...patch } as Member;
  if ("village" in patch || "district" in patch || "province" in patch) {
    next.village = normalizeVillage(next.village ?? "") || "-";
    next.district = normalizeDistrict(next.district ?? "") || "-";
    next.province = normalizeProvince(next.province ?? "") || "-";
    next.address = formatAddress(next);
  }
  const changed = changedFields(
    current as unknown as Record<string, unknown>,
    next as unknown as Record<string, unknown>,
    ["id", "children", "spouse", "parents"],
  ) as Partial<Member>;
  const saveLinks = () =>
    mother === undefined && spouses === undefined
      ? Promise.resolve(true)
      : setFamilyLinks(id, { mother, spouses });
  const row = toRow(changed);
  if (Object.keys(row).length === 0) return (await saveLinks()) ? current : null;

  store.update((l) => l.map((m) => (m.id === id ? next : m)));
  const { error } = await supabase.from("members").update(row).eq("id", id);
  if (error) {
    console.error("updateMember", error);
    toast.error("ອັບເດດບໍ່ສຳເລັດ: " + error.message);
    store.update((l) => l.map((m) => (m.id === id ? current : m)));
    return null;
  }
  // A changed father also changes the relations (DB trigger) — refresh them.
  if ("parent_id" in row && mother === undefined && spouses === undefined) await reloadRelations();
  if (!(await saveLinks())) return null;
  return getMemberById(id) ?? next;
}

/** Deletes a member (admin only). Returns the removed member, or false. */
export async function deleteMember(id: number): Promise<Member | false> {
  if (!assertPermission("delete", "members")) return false;
  const prev = store.get();
  const removed = prev.find((m) => m.id === id);
  if (!removed) return false;
  store.set(
    prev
      .filter((m) => m.id !== id)
      .map((m) => ({
        ...m,
        parent: m.parent === id ? undefined : m.parent,
        children: m.children.filter((c) => c !== id),
        spouse: m.spouse.filter((s) => s !== id),
        parents: m.parents.filter((p) => p !== id),
      })),
  );
  const { error } = await supabase.from("members").delete().eq("id", id);
  if (error) {
    console.error("deleteMember", error);
    toast.error("ລຶບບໍ່ສຳເລັດ: " + error.message);
    store.set(prev);
    return false;
  }
  return removed;
}

export function useMembers(): Member[] {
  return store.use();
}

/** For tests: replace the loaded members without touching the database. */
export function __setMembersForTest(list: Member[], full = true): void {
  fullLoaded = full;
  store.set(list);
}
