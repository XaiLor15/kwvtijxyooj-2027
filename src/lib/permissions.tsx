// Centralized permission / RBAC layer, backed by Supabase Auth + user_roles.
// Mirrors the database RLS (see supabase/migrations/20261109120000_*):
//   - guest   → not signed in; read-only
//   - pending → signed in, not yet approved by an admin; read-only
//   - member  → edits clan content; cannot write finance or delete members
//   - admin   → everything, incl. finance, fund and user roles
// RLS in the database is the real source of truth; these helpers only decide
// what the UI offers.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "@/integrations/supabase/client";
import { setCurrentRole, type Role } from "@/lib/auth-state";
import { authMode } from "@/lib/auth-mode";
import { siteUrl } from "@/lib/site-url";
import {
  canCreate,
  canDelete,
  canEdit,
  canManage,
  canShowQuickActions,
  isAdmin,
  isAuthenticatedUser,
  isGuestUser,
  isPendingUser,
  type Module,
} from "@/lib/access";

export type { Role } from "@/lib/auth-state";
export type { Module } from "@/lib/access";

interface Session {
  role: Role;
  name?: string;
  email?: string;
  userId?: string;
}

const DEFAULT_GUEST: Session = { role: "guest" };

interface AuthCtx {
  session: Session;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signup: (
    email: string,
    password: string,
    displayName?: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  loginWithGoogle: () => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshRole: () => Promise<void>;
}

const AuthContext = createContext<AuthCtx | null>(null);

// Fails closed: any error or missing row means "pending" (no write access).
async function resolveRole(userId: string): Promise<Role> {
  const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", userId);
  if (error || !data) return "pending";
  if (data.some((r) => r.role === "admin")) return "admin";
  if (data.some((r) => r.role === "member")) return "member";
  return "pending";
}

type AuthUser = {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
};

function sessionFor(user: AuthUser, role: Role): Session {
  const meta = (user.user_metadata ?? {}) as { display_name?: string };
  return {
    role,
    userId: user.id,
    email: user.email ?? undefined,
    name: meta.display_name ?? user.email ?? undefined,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>(DEFAULT_GUEST);

  const apply = useCallback(async (user: AuthUser | null | undefined) => {
    if (!user) {
      setSession(DEFAULT_GUEST);
      setCurrentRole("guest");
      return;
    }
    const role = await resolveRole(user.id);
    setSession(sessionFor(user, role));
    setCurrentRole(role);
  }, []);

  useEffect(() => {
    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (mounted) return apply(data.session?.user);
      })
      .catch(() => {
        if (mounted) {
          setSession(DEFAULT_GUEST);
          setCurrentRole("guest");
        }
      });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => {
      // Defer the role query so it does not run inside the auth callback (deadlock).
      setTimeout(() => {
        if (mounted) void apply(sess?.user);
      }, 0);
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [apply]);

  const refreshRole = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    await apply(data.session?.user);
  }, [apply]);

  const login = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }, []);

  const signup = useCallback(async (email: string, password: string, displayName?: string) => {
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: typeof window !== "undefined" ? siteUrl() : undefined,
        data: displayName ? { display_name: displayName } : undefined,
      },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }, []);

  const loginWithGoogle = useCallback(async () => {
    if (authMode() !== "supabase") return { ok: false, error: "Google sign-in is turned off" };
    try {
      // Google must be enabled in the Supabase Auth settings.
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: siteUrl() },
      });
      return error ? { ok: false, error: error.message } : { ok: true };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : "Google sign-in failed" };
    }
  }, []);

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    setSession(DEFAULT_GUEST);
    setCurrentRole("guest");
  }, []);

  const value = useMemo<AuthCtx>(
    () => ({ session, login, signup, loginWithGoogle, logout, refreshRole }),
    [session, login, signup, loginWithGoogle, logout, refreshRole],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthCtx {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    return {
      session: DEFAULT_GUEST,
      login: async () => ({ ok: false, error: "AuthProvider missing" }),
      signup: async () => ({ ok: false, error: "AuthProvider missing" }),
      loginWithGoogle: async () => ({ ok: false, error: "AuthProvider missing" }),
      logout: async () => {},
      refreshRole: async () => {},
    };
  }
  return ctx;
}

export function usePermissions() {
  const { session } = useAuth();
  const role = session.role;
  return useMemo(
    () => ({
      role,
      session,
      isGuest: isGuestUser(role),
      isPending: isPendingUser(role),
      isAuthenticated: isAuthenticatedUser(role),
      isAdmin: isAdmin(role),
      canCreate: (m: Module) => canCreate(role, m),
      canEdit: (m: Module) => canEdit(role, m),
      canDelete: (m: Module) => canDelete(role, m),
      canManage: (m: Module) => canManage(role, m),
      canShowQuickActions: () => canShowQuickActions(role),
    }),
    [role, session],
  );
}
