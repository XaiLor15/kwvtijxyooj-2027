// Leadership store — public.leadership (see person-store.ts for the rules).
import type { Leader } from "@/lib/models";
import { createPersonStore } from "@/lib/person-store";

const leaders = createPersonStore<Leader>({
  table: "leadership",
  module: "leadership",
  defaultPersonType: "leadership",
  extraColumns: {},
});

export const addLeader = leaders.add;
export const updateLeader = leaders.update;
export const deleteLeader = leaders.remove;
export const useLeaders = leaders.use;
