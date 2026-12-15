// Event participants — public.participants, exposed as { [eventId]: memberId[] }.
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { assertPermission } from "@/lib/access";
import { createStore, runOptimistic, watchTable } from "@/lib/store-kit";

type ParticipantRow = Database["public"]["Tables"]["participants"]["Row"];
export type ParticipantsByEvent = Record<number, number[]>;

const store = createStore<ParticipantsByEvent>({}, init);

function withMember(
  map: ParticipantsByEvent,
  eventId: number,
  memberId: number,
): ParticipantsByEvent {
  const list = map[eventId] ?? [];
  return list.includes(memberId) ? map : { ...map, [eventId]: [...list, memberId] };
}
function withoutMember(
  map: ParticipantsByEvent,
  eventId: number,
  memberId: number,
): ParticipantsByEvent {
  return { ...map, [eventId]: (map[eventId] ?? []).filter((id) => id !== memberId) };
}

async function hydrate(): Promise<void> {
  const { data, error } = await supabase.from("participants").select("event_id, member_id");
  if (error) {
    console.error("participants hydrate", error);
    return;
  }
  let map: ParticipantsByEvent = {};
  for (const r of data ?? []) map = withMember(map, r.event_id, r.member_id);
  store.set(map);
}

function init(): void {
  void hydrate();
  watchTable<ParticipantRow>("participants", {
    onInsert: (r) => store.update((m) => withMember(m, r.event_id, r.member_id)),
    onDelete: (r) => {
      if (r.event_id != null && r.member_id != null)
        store.update((m) => withoutMember(m, r.event_id!, r.member_id!));
      else void hydrate(); // DELETE payloads may carry only the primary key
    },
  });
}

export async function addParticipant(eventId: number, memberId: number): Promise<boolean> {
  if (!assertPermission("edit", "activities")) return false;
  if ((store.get()[eventId] ?? []).includes(memberId)) return true;
  return runOptimistic(
    store,
    (m) => withMember(m, eventId, memberId),
    async () => {
      const res = await supabase
        .from("participants")
        .insert({ event_id: eventId, member_id: memberId });
      // 23505 = already added (e.g. by someone else at the same time) — not an error.
      return { error: res.error && res.error.code !== "23505" ? res.error : null };
    },
    "ບັນທຶກບໍ່ສຳເລັດ",
  );
}

export async function removeParticipant(eventId: number, memberId: number): Promise<boolean> {
  if (!assertPermission("edit", "activities")) return false;
  return runOptimistic(
    store,
    (m) => withoutMember(m, eventId, memberId),
    () => supabase.from("participants").delete().eq("event_id", eventId).eq("member_id", memberId),
    "ລຶບບໍ່ສຳເລັດ",
  );
}

export function useParticipants(eventId: number | null | undefined): number[] {
  const all = store.use();
  return eventId == null ? [] : (all[eventId] ?? []);
}

export function useAllParticipants(): ParticipantsByEvent {
  return store.use();
}
