import { createFileRoute, Link } from "@tanstack/react-router";
import { SearchInput } from "@/components/search-input";
import { matchesSearchTokens, memberCodes } from "@/lib/search";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { RefreshCw, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { usePermissions } from "@/lib/permissions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [{ title: "ຈັດການຜູ້ໃຊ້ — ລະບົບຄຸ້ມຄອງຕະກູນ" }, { name: "robots", content: "noindex" }],
  }),
  component: AdminPage,
});

type AppRole = Database["public"]["Enums"]["app_role"];
type UserRow = Database["public"]["Functions"]["admin_list_users"]["Returns"][number];

const ROLE_LABEL: Record<AppRole, string> = {
  guest: "ລໍຖ້າອະນຸມັດ",
  member: "ສະມາຊິກ",
  admin: "ຜູ້ດູແລລະບົບ",
};

const ROLE_BADGE: Record<AppRole, string> = {
  guest: "bg-amber-100 text-amber-800 hover:bg-amber-100",
  member: "bg-emerald-100 text-emerald-800 hover:bg-emerald-100",
  admin: "bg-violet-100 text-violet-800 hover:bg-violet-100",
};

function AdminPage() {
  const { isAdmin, session } = usePermissions();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.rpc("admin_list_users");
    setLoading(false);
    if (error) {
      toast.error("ໂຫຼດລາຍຊື່ຜູ້ໃຊ້ບໍ່ສຳເລັດ: " + error.message);
      return;
    }
    setUsers(data ?? []);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
  }, [isAdmin, load]);

  const setRole = async (user: UserRow, role: AppRole) => {
    if (role === user.role) return;
    setSavingId(user.user_id);
    const { error } = await supabase.rpc("admin_set_user_role", {
      _user_id: user.user_id,
      _role: role,
    });
    setSavingId(null);
    if (error) {
      toast.error("ປ່ຽນສິດບໍ່ສຳເລັດ: " + error.message);
      return;
    }
    toast.success(`ປ່ຽນ ${user.email ?? ""} ເປັນ "${ROLE_LABEL[role]}" ແລ້ວ`);
    setUsers((list) => list.map((u) => (u.user_id === user.user_id ? { ...u, role } : u)));
  };

  const filtered = useMemo(() => {
    const list = users.filter((u) => matchesSearchTokens(search, u.display_name, u.email));
    // Pending accounts first, then newest.
    return [...list].sort((a, b) => Number(b.role === "guest") - Number(a.role === "guest"));
  }, [users, search]);

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md p-6 text-center text-sm text-muted-foreground">
        ໜ້ານີ້ສຳລັບຜູ້ດູແລລະບົບເທົ່ານັ້ນ.{" "}
        <Link to="/dashboard" className="text-primary underline">
          ກັບໜ້າຫຼັກ
        </Link>
      </div>
    );
  }

  const pendingCount = users.filter((u) => u.role === "guest").length;

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
          <CardTitle className="flex items-center gap-2 text-lg">
            <ShieldCheck className="h-5 w-5 text-primary" /> ຈັດການຜູ້ໃຊ້
            {pendingCount > 0 && (
              <Badge className={ROLE_BADGE.guest}>{pendingCount} ລໍຖ້າອະນຸມັດ</Badge>
            )}
          </CardTitle>
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`mr-1.5 h-4 w-4 ${loading ? "animate-spin" : ""}`} /> ໂຫຼດໃໝ່
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            ບັນຊີໃໝ່ທຸກບັນຊີເລີ່ມເປັນ "ລໍຖ້າອະນຸມັດ" (ເບິ່ງໄດ້ຢ່າງດຽວ). ສະມາຊິກແກ້ໄຂຂໍ້ມູນຕະກູນໄດ້;
            ສະເພາະຜູ້ດູແລລະບົບທີ່ບັນທຶກການເງິນ, ກອງທຶນ ແລະ ລຶບສະມາຊິກໄດ້.
          </p>
          <SearchInput value={search} onChange={setSearch} placeholder="ຄົ້ນຫາອີເມວ ຫຼື ຊື່..." />
          <div className="divide-y divide-border rounded-lg border border-border">
            {filtered.length === 0 && (
              <div className="p-6 text-center text-sm text-muted-foreground">
                {loading ? "ກຳລັງໂຫຼດ..." : "ບໍ່ພົບຜູ້ໃຊ້"}
              </div>
            )}
            {filtered.map((u) => {
              const isSelf = u.user_id === session.userId;
              return (
                <div key={u.user_id} className="flex flex-wrap items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{u.display_name || u.email}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {u.email} · {new Date(u.created_at).toLocaleDateString()}
                    </div>
                  </div>
                  <Badge className={ROLE_BADGE[u.role]}>{ROLE_LABEL[u.role]}</Badge>
                  <select
                    aria-label={`ສິດຂອງ ${u.email ?? ""}`}
                    className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                    value={u.role}
                    disabled={isSelf || savingId === u.user_id}
                    title={isSelf ? "ບໍ່ສາມາດປ່ຽນສິດຂອງຕົນເອງ" : undefined}
                    onChange={(e) => void setRole(u, e.target.value as AppRole)}
                  >
                    {(Object.keys(ROLE_LABEL) as AppRole[]).map((r) => (
                      <option key={r} value={r}>
                        {ROLE_LABEL[r]}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
