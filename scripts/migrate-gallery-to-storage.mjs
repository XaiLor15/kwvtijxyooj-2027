#!/usr/bin/env node
// One-off: move event-gallery images that are stored as base64 data URLs in
// public.gallery.url into the `clan-media` Storage bucket, then point the row
// at the public URL. Safe to re-run (only rows whose url starts with "data:").
//
// Needs the service-role key (run on your own machine, never in the browser):
//   SUPABASE_URL=https://xxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=... \
//     node scripts/migrate-gallery-to-storage.mjs            # dry run
//   ... node scripts/migrate-gallery-to-storage.mjs --apply  # do it
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const apply = process.argv.includes("--apply");
if (!url || !key) {
  console.error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });
const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

const { data: rows, error } = await supabase
  .from("gallery")
  .select("id, event_id, name, url")
  .like("url", "data:%");
if (error) throw error;
console.log(
  `${rows.length} gallery row(s) still hold base64 images.${apply ? "" : " (dry run — add --apply)"}`,
);

let moved = 0;
for (const row of rows) {
  const m = /^data:([^;,]+);base64,(.*)$/s.exec(row.url);
  if (!m || !EXT[m[1]]) {
    console.warn(`  #${row.id}: unsupported data URL (${row.url.slice(0, 30)}…) — skipped`);
    continue;
  }
  const bytes = Buffer.from(m[2], "base64");
  const path = `gallery/${row.event_id}/legacy-${row.id}-${randomBytes(4).toString("hex")}.${EXT[m[1]]}`;
  console.log(`  #${row.id}: ${(bytes.length / 1024).toFixed(0)} KB → ${path}`);
  if (!apply) continue;
  const up = await supabase.storage
    .from("clan-media")
    .upload(path, bytes, { contentType: m[1], upsert: false });
  if (up.error) {
    console.error(`    upload failed: ${up.error.message}`);
    continue;
  }
  const publicUrl = supabase.storage.from("clan-media").getPublicUrl(path).data.publicUrl;
  const upd = await supabase.from("gallery").update({ url: publicUrl, path }).eq("id", row.id);
  if (upd.error) {
    console.error(`    row update failed: ${upd.error.message}`);
    await supabase.storage.from("clan-media").remove([path]);
    continue;
  }
  moved += 1;
}
console.log(apply ? `Done: moved ${moved}/${rows.length}.` : "Dry run finished.");
