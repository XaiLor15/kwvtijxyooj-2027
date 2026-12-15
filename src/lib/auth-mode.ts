// How "Sign in with Google" works, chosen at build time with VITE_AUTH_MODE:
//   email    (default) no Google button; email + password only
//   supabase           Google through your Supabase Auth (enable the Google
//                      provider there first — see docs/DEPLOY_RAILWAY.md)
export type AuthMode = "supabase" | "email";

export function authMode(): AuthMode {
  return String(import.meta.env.VITE_AUTH_MODE ?? "").toLowerCase() === "supabase"
    ? "supabase"
    : "email";
}
