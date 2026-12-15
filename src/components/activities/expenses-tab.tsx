// Part of the /activities page (split out of src/routes/activities.tsx).
import { fmt, fmtKip } from "./shared";
import { type Transaction } from "@/lib/models";
import { DollarSign, ExternalLink } from "lucide-react";

// ── Tab: Expenses (pull from treasury) ───────────────────────────────────────
export function ExpensesTab({
  expenses,
  spent,
  onOpenFinance,
}: {
  expenses: Transaction[];
  spent: number;
  onOpenFinance?: () => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center gap-2">
        <h4 className="font-bold text-foreground">ຄ່າໃຊ້ຈ່າຍ ({expenses.length})</h4>
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 text-xs text-amber-700 font-bold">
          ໃຊ້ໄປ: {fmtKip(spent)} ກີບ
        </div>
      </div>
      {expenses.length === 0 ? (
        <div className="text-center py-10 text-sm text-muted-foreground space-y-3">
          <DollarSign className="w-10 h-10 mx-auto opacity-30" />
          <p>ຍັງບໍ່ມີຄ່າໃຊ້ຈ່າຍທີ່ເຊື່ອມກັບງານນີ້</p>
          {onOpenFinance && (
            <button
              onClick={onOpenFinance}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-600 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" /> ເພີ່ມລາຍຈ່າຍໃນຄັງເງິນ
            </button>
          )}
        </div>
      ) : (
        expenses.map((x) => (
          <div
            key={x.id}
            className="flex items-center gap-3 p-3 rounded-xl border border-border hover:bg-muted/50 transition"
          >
            <div className="w-9 h-9 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
              <DollarSign className="w-4 h-4 text-rose-600" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm text-foreground break-words">
                {x.category || x.contributor}
              </div>
              <div className="text-xs text-muted-foreground">
                {x.date} · {x.contributor}
              </div>
            </div>
            <div className="text-rose-600 font-bold text-sm shrink-0">
              {fmt(Math.abs(x.amount))} ກີບ
            </div>
          </div>
        ))
      )}
    </div>
  );
}
