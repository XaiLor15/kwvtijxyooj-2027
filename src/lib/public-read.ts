// Where to read member / elder / leadership rows from, depending on who is asking.
//
//   member, admin → base table, all columns
//   guest (anon)  → base table, public columns only (column-level grants)
//   pending       → *_public view (RLS gives signed-in, unapproved users no
//                   rows on the base tables, the view exposes public columns)
//
// Sensitive columns (phone, address, birthdate, private notes, JSONB extras)
// are only ever loaded for members and admins. (Finance rows are public to read
// since 20261127120000_public_finance_read.sql; see treasury-store.ts.)
import { canReadPrivate, getCurrentRole, type Role } from "@/lib/auth-state";

export const MEMBERS_PUBLIC_COLUMNS =
  "id,name,nickname,gender,age,gen,role,branch,village,district,province,status,photo,parent_id,category,position,created_at";

export const ELDERS_PUBLIC_COLUMNS =
  "id,name,age,branch,photo,member_id,created_at,position,bio,department,display_order,active,person_type,updated_at";

export const LEADERSHIP_PUBLIC_COLUMNS =
  "id,name,position,branch,photo,bio,member_id,created_at,department,display_order,active,person_type,updated_at";

type PrivateTable = "members" | "elders" | "leadership";

const PUBLIC_COLUMNS: Record<PrivateTable, string> = {
  members: MEMBERS_PUBLIC_COLUMNS,
  elders: ELDERS_PUBLIC_COLUMNS,
  leadership: LEADERSHIP_PUBLIC_COLUMNS,
};

export interface ReadSource {
  from: string;
  columns: string;
  /** false when sensitive columns were not loaded; such rows must not be written back whole. */
  full: boolean;
}

export function readSource(table: PrivateTable, role: Role = getCurrentRole()): ReadSource {
  if (canReadPrivate(role)) return { from: table, columns: "*", full: true };
  if (role === "pending") return { from: `${table}_public`, columns: "*", full: false };
  return { from: table, columns: PUBLIC_COLUMNS[table], full: false };
}
