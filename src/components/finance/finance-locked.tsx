// Shown instead of finance figures when they could not be loaded, so nobody
// sees zeros or everyone marked as unpaid. Finance is public to read; this
// only appears while loading, if the database still refuses reads (the
// public-read migration not applied yet), or on a network error.
import { Loader2, Lock, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FinanceReadState } from "@/lib/treasury-store";

const TEXT: Record<Exclude<FinanceReadState, "ok">, { title: string; body: string }> = {
  loading: { title: "ກຳລັງໂຫຼດຂໍ້ມູນການເງິນ…", body: "" },
  denied: {
    title: "ຖານຂໍ້ມູນຍັງບໍ່ເປີດໃຫ້ເບິ່ງຂໍ້ມູນການເງິນ",
    body: "ຜູ້ດູແລລະບົບຕ້ອງອັບເດດຖານຂໍ້ມູນ (migration: public_finance_read) ກ່ອນ ຈຶ່ງຈະເຫັນລາຍຮັບ-ລາຍຈ່າຍ ແລະ ສະຖານະການຈ່າຍ.",
  },
  error: {
    title: "ໂຫຼດຂໍ້ມູນການເງິນບໍ່ສຳເລັດ",
    body: "ກວດການເຊື່ອມຕໍ່ອິນເຕີເນັດ ແລ້ວລອງໂຫຼດໜ້າໃໝ່.",
  },
};

export function FinanceUnavailable({
  state,
  compact = false,
}: {
  state: Exclude<FinanceReadState, "ok">;
  compact?: boolean;
}) {
  const t = TEXT[state];
  const Icon = state === "loading" ? Loader2 : Lock;
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-dashed bg-card text-center ${compact ? "px-4 py-8" : "px-6 py-14"}`}
    >
      <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-primary-subtle text-primary">
        <Icon className={`h-5 w-5 ${state === "loading" ? "animate-spin" : ""}`} />
      </span>
      <p className="text-sm font-semibold text-foreground">{t.title}</p>
      {t.body && <p className="mt-1.5 max-w-md text-xs text-muted-foreground">{t.body}</p>}
      {state === "error" && (
        <Button
          size="sm"
          variant="outline"
          className="mt-4 gap-1.5"
          onClick={() => location.reload()}
        >
          <RefreshCw className="h-4 w-4" /> ໂຫຼດໃໝ່
        </Button>
      )}
    </div>
  );
}
