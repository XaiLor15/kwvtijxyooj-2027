// Part of the /activities page (split out of src/routes/activities.tsx).
import { CATEGORY_ICON } from "./shared";
import { CalendarDays } from "lucide-react";

export function CategoryIcon({
  category,
  className = "",
}: {
  category: string;
  className?: string;
}) {
  const Icon = CATEGORY_ICON[category] ?? CalendarDays;
  return <Icon className={className} />;
}
