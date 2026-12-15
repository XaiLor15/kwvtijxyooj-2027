// Part of the /elders page (split out of src/routes/elders.tsx).
import { Elder } from "./shared";

export function StatusBadge({ status }: { status: Elder["status"] }) {
  if (status === "deceased")
    return (
      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600">
        ລ່ວງລັບ
      </span>
    );
  if (status === "advisor")
    return (
      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700">
        ທີ່ປຶກສາ
      </span>
    );
  return (
    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
      ຍັງມີຊີວິດ
    </span>
  );
}
