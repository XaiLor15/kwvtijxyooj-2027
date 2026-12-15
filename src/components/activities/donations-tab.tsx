// Part of the /activities page (split out of src/routes/activities.tsx).
import { fmt } from "./shared";
import { getMemberById } from "@/lib/members-data";
import { type Transaction } from "@/lib/models";
import { useNavigate } from "@tanstack/react-router";
import { CreditCard, ExternalLink, Wallet } from "lucide-react";

// ── Tab: Donations (pull from treasury) ──────────────────────────────────────
export function DonationsTab({
  donations,
  total,
  onOpenFinance,
}: {
  donations: Transaction[];
  total: number;
  onOpenFinance?: () => void;
}) {
  const navigate = useNavigate();
  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center gap-2">
        <h4 className="font-bold text-foreground">ລາຍການບໍລິຈາກ ({donations.length})</h4>
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5 text-xs text-emerald-700 font-bold">
          ລວມ: {fmt(total)} ກີບ
        </div>
      </div>
      {donations.length === 0 ? (
        <div className="text-center py-10 text-sm text-muted-foreground space-y-3">
          <Wallet className="w-10 h-10 mx-auto opacity-30" />
          <p>ຍັງບໍ່ມີການບໍລິຈາກທີ່ເຊື່ອມກັບງານນີ້</p>
          {onOpenFinance && (
            <button
              onClick={onOpenFinance}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-600 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" /> ເພີ່ມລາຍຮັບໃນຄັງເງິນ
            </button>
          )}
        </div>
      ) : (
        donations.map((c) => {
          const m = c.memberId ? getMemberById(c.memberId) : null;
          return (
            <div
              key={c.id}
              className="flex items-center gap-3 p-3 rounded-xl border border-border bg-muted/30"
            >
              <div className="w-9 h-9 rounded-full bg-sky-100 flex items-center justify-center shrink-0">
                <CreditCard className="w-4 h-4 text-sky-600" />
              </div>
              <div className="flex-1 min-w-0">
                {m ? (
                  <>
                    <button
                      type="button"
                      onClick={() => navigate({ to: "/members", search: { member: m.id } })}
                      className="font-semibold text-sm text-foreground hover:text-emerald-700 hover:underline text-left break-words"
                    >
                      {m.name}
                      <span className="text-xs text-muted-foreground font-normal">
                        {" "}
                        · {m.village}
                        {m.province && m.province !== "-" ? `, ${m.province}` : ""}
                      </span>
                    </button>
                    <div className="text-xs text-muted-foreground">
                      Phaj {m.gen} · {c.date} · {c.method}
                      {c.category ? ` · ${c.category}` : ""}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="font-semibold text-sm text-foreground break-words">
                      {c.contributor}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {c.date} · {c.method}
                      {c.category ? ` · ${c.category}` : ""}
                    </div>
                  </>
                )}
              </div>
              <div className="text-emerald-700 font-bold text-sm shrink-0">
                {fmt(Math.abs(c.amount))} ກີບ
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
