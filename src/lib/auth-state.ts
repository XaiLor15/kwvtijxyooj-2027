// Framework-free holder for the current user's role, shared by the React
// AuthProvider (which writes it) and the data stores (which read it and
// reload their data when it changes).
//
// Roles:
//   guest   – not signed in (visitor)
//   pending – signed in, waiting for an admin to approve the account
//   member  – approved clan member
//   admin   – full access, incl. finance and user management

export type Role = "guest" | "pending" | "member" | "admin";

let currentRole: Role = "guest";
let resolved = false;
const listeners = new Set<(role: Role) => void>();
let readyResolvers: Array<(role: Role) => void> = [];

export function getCurrentRole(): Role {
  return currentRole;
}

/** True for roles that may read private columns (phone, address, finance). */
export function canReadPrivate(role: Role = currentRole): boolean {
  return role === "member" || role === "admin";
}

/** Resolves once the first role lookup has finished (immediately afterwards). */
export function whenRoleReady(): Promise<Role> {
  if (resolved) return Promise.resolve(currentRole);
  return new Promise((resolve) => readyResolvers.push(resolve));
}

/** Called on every role change after the first resolution. */
export function onRoleChange(cb: (role: Role) => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function setCurrentRole(role: Role): void {
  const changed = role !== currentRole;
  const first = !resolved;
  currentRole = role;
  resolved = true;
  if (typeof document !== "undefined") document.body.setAttribute("data-role", role);
  if (first) {
    const pending = readyResolvers;
    readyResolvers = [];
    for (const r of pending) r(role);
    return;
  }
  if (changed) for (const l of listeners) l(role);
}
