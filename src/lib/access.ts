// Role → permission rules (no React). Used by the stores (assertPermission)
// and by the usePermissions() hook. Mirrors the database RLS policies; RLS
// remains the real source of truth.
import { toast } from "sonner";
import { getCurrentRole, type Role } from "@/lib/auth-state";

export type { Role } from "@/lib/auth-state";
export type Module =
  | "members"
  | "leadership"
  | "elders"
  | "activities"
  | "finance"
  | "fund"
  | "news"
  | "statistics"
  | "comments"
  | "dashboard"
  | "users";

// ---------- Permission helpers ----------
// Keep in sync with the RLS policies.
const ADMIN_ONLY_WRITE: ReadonlySet<Module> = new Set(["finance", "fund", "users"]);

export function isGuestUser(role: Role): boolean {
  return role === "guest" || role === "pending";
}
export function isPendingUser(role: Role): boolean {
  return role === "pending";
}
export function isAuthenticatedUser(role: Role): boolean {
  return role === "admin" || role === "member";
}
export function isAdmin(role: Role): boolean {
  return role === "admin";
}

export function canCreate(role: Role, module: Module): boolean {
  if (ADMIN_ONLY_WRITE.has(module)) return isAdmin(role);
  return isAuthenticatedUser(role);
}
export function canEdit(role: Role, module: Module): boolean {
  return canCreate(role, module);
}
export function canDelete(role: Role, module: Module): boolean {
  if (module === "members") return isAdmin(role);
  return canCreate(role, module);
}
export function canManage(role: Role, _module: Module): boolean {
  return isAdmin(role);
}
export function canShowQuickActions(role: Role): boolean {
  return isAuthenticatedUser(role);
}

// Sync guard used by store mutations. Reads the shared role from auth-state
// (kept in sync by AuthProvider). RLS in the database is the real source of truth.
export function assertPermission(action: "create" | "edit" | "delete", module: Module): boolean {
  const role = getCurrentRole();
  const ok =
    action === "create"
      ? canCreate(role, module)
      : action === "edit"
        ? canEdit(role, module)
        : canDelete(role, module);
  if (!ok) {
    try {
      toast.error("ທ່ານບໍ່ມີສິດດຳເນີນການນີ້");
    } catch {
      /* noop */
    }
  }
  return ok;
}
