// Event status helpers shared by the Activities, Finance and Dashboard pages.
import type { ClanEvent } from "@/lib/models";

export type EventStatus = "upcoming" | "past";

export const EVENT_STATUS: Record<
  EventStatus,
  { label: string; bg: string; text: string; dot: string }
> = {
  upcoming: { label: "ກຳລັງຈະຈັດ", bg: "#dcfce7", text: "#166534", dot: "#22c55e" },
  past: { label: "ຜ່ານມາແລ້ວ", bg: "#f1f5f9", text: "#64748b", dot: "#94a3b8" },
};

/**
 * Display status derived from date/time: "past" once the event has ended.
 * The end time is the last HH:MM in `time` (e.g. "08:00 – 16:00"); without
 * one, the event stays upcoming until the end of its day (local time).
 */
export function getEventStatus(
  event: Pick<ClanEvent, "date" | "time"> | null | undefined,
  now: Date = new Date(),
): EventStatus {
  if (!event?.date) return "upcoming";
  const endMatch = String(event.time || "").match(/(\d{1,2}):(\d{2})\s*$/);
  const endTime = endMatch ? `${endMatch[1].padStart(2, "0")}:${endMatch[2]}:00` : "23:59:59";
  const end = new Date(`${event.date}T${endTime}`);
  if (Number.isNaN(end.getTime())) return "upcoming";
  return now > end ? "past" : "upcoming";
}
