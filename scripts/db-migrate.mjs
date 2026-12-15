#!/usr/bin/env node
// Applies supabase/migrations/*.sql (oldest first) to the database in
// DATABASE_URL, each exactly once. Used as Railway's pre-deploy command and
// runnable by hand:
//   DATABASE_URL=postgres://... node scripts/db-migrate.mjs            apply pending
//   DATABASE_URL=postgres://... node scripts/db-migrate.mjs --dry-run  list pending only
//   DATABASE_URL=postgres://... node scripts/db-migrate.mjs --baseline mark all as applied
//                                         (only for a database set up some other way)
//
// Applied versions are recorded in supabase_migrations.schema_migrations, the
// same table the Supabase CLI uses, so `supabase db push` and this script agree.
// Each migration runs in its own transaction; a failure stops the run and
// leaves that migration unapplied.
import { readdir, readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import { parseDbUrl } from "./lib/db-url.mjs";

const args = new Set(process.argv.slice(2));
const DRY = args.has("--dry-run");
const BASELINE = args.has("--baseline");
const url = process.env.DATABASE_URL;
const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "supabase", "migrations");

if (!url) {
  // Pre-deploy must not block a deploy that has no database configured yet.
  console.warn("[db-migrate] DATABASE_URL is not set — skipping migrations.");
  process.exit(0);
}

const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
const versionOf = (f) => f.split("_")[0];
const nameOf = (f) => f.replace(/^\d+_?/, "").replace(/\.sql$/, "");

let conn;
try {
  conn = parseDbUrl(url);
} catch (err) {
  console.error(`[db-migrate] ${err.message}`);
  process.exit(1);
}
// Hosted Supabase (and most clouds) accept TLS; local test servers may not.
const isLocal = /^(localhost|127\.0\.0\.1|::1)$/.test(conn.host);
const sql = postgres({
  host: conn.host,
  port: conn.port,
  database: conn.database,
  username: conn.username,
  password: conn.password,
  max: 1,
  onnotice: () => {},
  ssl: conn.sslmode === "disable" || (isLocal && !conn.sslmode) ? false : "require",
  connect_timeout: 30,
});
console.log(`[db-migrate] connecting to ${conn.host}:${conn.port} as ${conn.username}`);

try {
  // One runner at a time (two deploys starting together).
  await sql`select pg_advisory_lock(hashtext('kwvtij_db_migrate'))`;
  await sql.unsafe(`
    create schema if not exists supabase_migrations;
    create table if not exists supabase_migrations.schema_migrations (
      version text primary key, statements text[], name text);`);
  const applied = new Set(
    (await sql`select version from supabase_migrations.schema_migrations`).map((r) => r.version),
  );
  const pending = files.filter((f) => !applied.has(versionOf(f)));

  // A database that already has the app's tables but no record of migrations
  // was set up another way: re-running everything could fail or damage it.
  const [{ has_app }] = await sql`select to_regclass('public.members') is not null as has_app`;
  if (applied.size === 0 && has_app && !BASELINE) {
    console.error(
      "[db-migrate] This database already has the app's tables but no migration history.\n" +
        "             Refusing to run. If it is up to date, run once with --baseline.",
    );
    process.exit(1);
  }

  if (BASELINE) {
    for (const f of pending)
      await sql`insert into supabase_migrations.schema_migrations (version, name)
                values (${versionOf(f)}, ${nameOf(f)}) on conflict do nothing`;
    console.log(`[db-migrate] baseline: marked ${pending.length} migration(s) as applied.`);
    process.exit(0);
  }

  // In a self-hosted Supabase (e.g. Railway's template) the Storage service
  // finishes the storage tables when it first starts. Migrations that create
  // buckets need those columns, so wait for them instead of failing early.
  const needsStorage = [];
  for (const f of pending)
    if (/storage\.buckets/.test(await readFile(join(dir, f), "utf8"))) needsStorage.push(f);
  if (needsStorage.length && !DRY) {
    const waitSec = Number(process.env.STORAGE_WAIT_SECONDS || 180);
    for (let waited = 0; ; waited += 5) {
      const [{ ready }] = await sql`select exists (
          select 1 from information_schema.columns
          where table_schema = 'storage' and table_name = 'buckets' and column_name = 'public'
        ) as ready`;
      if (ready) break;
      if (waited >= waitSec) {
        console.error(
          "[db-migrate] Supabase Storage has not finished setting up its tables\n" +
            `             (storage.buckets.public is missing after ${waitSec}s).\n` +
            "             Start the Storage service, then redeploy. Nothing was changed for\n" +
            `             ${needsStorage[0]} and later.`,
        );
        process.exit(1);
      }
      if (waited === 0)
        console.log("[db-migrate] waiting for Supabase Storage to finish its setup…");
      await new Promise((r) => setTimeout(r, 5000));
    }
  }

  if (pending.length === 0) {
    console.log(`[db-migrate] up to date (${files.length} migrations).`);
    process.exit(0);
  }
  console.log(`[db-migrate] ${pending.length} pending:\n  ${pending.join("\n  ")}`);
  if (DRY) process.exit(0);

  for (const f of pending) {
    const body = await readFile(join(dir, f), "utf8");
    process.stdout.write(`[db-migrate] applying ${f} … `);
    await sql.begin(async (tx) => {
      await tx.unsafe(body);
      await tx`insert into supabase_migrations.schema_migrations (version, name)
               values (${versionOf(f)}, ${nameOf(f)})`;
    });
    console.log("ok");
  }
  console.log("[db-migrate] done.");
} catch (err) {
  console.error(`\n[db-migrate] FAILED: ${err.message}`);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 });
}
