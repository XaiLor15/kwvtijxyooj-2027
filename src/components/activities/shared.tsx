// Part of the /activities page (split out of src/routes/activities.tsx).
import { EVENT_STATUS, getEventStatus } from "@/lib/events-data";
import { type ClanEvent } from "@/lib/models";
import { ClipboardList, Flame, Heart, HeartPulse, Home, Star, type LucideIcon } from "lucide-react";

export const EVENT_CATEGORIES = ["ງານຕະກູນ", "ງານສົບ", "ປະຊຸມ", "ງານບຸນ", "ງານດອງ", "ຊ່ວຍເຫຼືອຜ່າຕັດ"];

export const CATEGORIES = ["ທັງໝົດ", "ກຳລັງຈະຈັດ", "ຜ່ານມາ", "ປະຊຸມ", "ງານບຸນ", "ງານສົບ", "ງານຕະກູນ"];

export const CAT_COLORS: Record<string, { bg: string; text: string; [k: string]: string }> = {
  ງານຕະກູນ: { bg: "#dcfce7", text: "#166534" },
  ງານສົບ: { bg: "#f1f5f9", text: "#334155" },
  ປະຊຸມ: { bg: "#dbeafe", text: "#1e40af" },
  ງານບຸນ: { bg: "#fef3c7", text: "#92400e" },
  ງານດອງ: { bg: "#fce7f3", text: "#9d174d" },
  ຊ່ວຍເຫຼືອຜ່າຕັດ: { bg: "#ffe4e6", text: "#9f1239" },
};

export interface EventStats {
  attendees: number;
  donors: number;
  collected: number;
  spent: number;
}

export const eventStatus = (e: ClanEvent) => EVENT_STATUS[getEventStatus(e)];

export const fmt = (n: number | null | undefined) =>
  (n ?? 0) >= 1000000 ? ((n ?? 0) / 1000000).toFixed(1) + "M" : Number(n || 0).toLocaleString();

// Full Kip formatter (no K/M abbreviation): 1,000 / 1,500,000 / 10,000,000
export const fmtKip = (n: number | null | undefined) => Number(n || 0).toLocaleString();

// Category → lucide icon
export const CATEGORY_ICON: Record<string, LucideIcon> = {
  ງານຕະກູນ: Home,
  ງານສົບ: Flame,
  ປະຊຸມ: ClipboardList,
  ງານບຸນ: Star,
  ງານດອງ: Heart,
  ຊ່ວຍເຫຼືອຜ່າຕັດ: HeartPulse,
};

// Category → accent classes for the card cover band
export const CATEGORY_BAND: Record<string, string> = {
  ງານຕະກູນ: "from-emerald-800 to-emerald-500",
  ງານສົບ: "from-slate-700  to-slate-500",
  ປະຊຸມ: "from-sky-800    to-sky-500",
  ງານບຸນ: "from-amber-800  to-amber-500",
  ງານດອງ: "from-pink-700   to-pink-400",
  ຊ່ວຍເຫຼືອຜ່າຕັດ: "from-rose-800   to-rose-500",
};

/** Money collected from fund members for one event (members/admins only). */
export interface EventCollection {
  collected: number;
  expected: number;
  paid: number;
  members: number;
}
