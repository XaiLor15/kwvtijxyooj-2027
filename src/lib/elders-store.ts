// Elders store — public.elders (see person-store.ts for the rules).
// Elder photos are media_items (owner "elder"); they are purged on delete.
import type { ElderRecord } from "@/lib/models";
import { createPersonStore } from "@/lib/person-store";

const elders = createPersonStore<ElderRecord>({
  table: "elders",
  module: "elders",
  defaultPersonType: "senior",
  // `role` is an older UI name for the position column.
  extraColumns: { age: "age", note: "note", role: "position" },
  mediaOwner: "elder",
});

export const addElder = elders.add;
export const updateElder = elders.update;
export const deleteElder = elders.remove;
export const useElders = elders.use;
