// Uploads to Supabase Storage.
//   clan-media      public bucket: event gallery, news images/videos, elder photos
//   (the private clan-documents bucket exists in the DB for a future documents page)
// The database only stores the object path (and, for public media, its URL).
import { supabase } from "@/integrations/supabase/client";
import { newId } from "@/lib/ids";

export const MEDIA_BUCKET = "clan-media";

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // before resizing
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // matches the bucket limit

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
const MAX_IMAGE_EDGE = 1920;

export type MediaKind = "image" | "video";

export interface Uploaded {
  path: string;
  url: string;
  name: string;
}

export function mediaKindOf(file: File): MediaKind | null {
  if (IMAGE_TYPES.includes(file.type)) return "image";
  if (VIDEO_TYPES.includes(file.type)) return "video";
  return null;
}

/** Human-readable reason a file cannot be uploaded, or null when it is fine. */
export function validateMedia(file: File, only?: MediaKind): string | null {
  const kind = mediaKindOf(file);
  if (!kind || (only && kind !== only)) {
    return only === "video"
      ? `${file.name}: ຮອງຮັບສະເພາະວິດີໂອ MP4, WebM, MOV`
      : only === "image"
        ? `${file.name}: ຮອງຮັບສະເພາະຮູບ JPG, PNG, WebP, GIF`
        : `${file.name}: ປະເພດໄຟລ໌ບໍ່ຮອງຮັບ`;
  }
  const limit = kind === "image" ? MAX_IMAGE_BYTES : MAX_VIDEO_BYTES;
  if (file.size > limit) return `${file.name}: ໃຫຍ່ເກີນ ${Math.round(limit / 1024 / 1024)} MB`;
  return null;
}

function extensionOf(name: string, fallback: string): string {
  const ext = name.includes(".") ? name.split(".").pop()!.toLowerCase() : "";
  return /^[a-z0-9]{1,5}$/.test(ext) ? ext : fallback;
}

/** Shrinks large photos to at most 1920px on the long edge (JPEG/PNG/WebP; GIFs kept as-is). */
async function shrinkImage(file: File): Promise<Blob> {
  if (file.type === "image/gif" || typeof createImageBitmap === "undefined") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 1.5 * 1024 * 1024) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.85));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file; // could not decode (e.g. HEIC): upload original
  }
}

/** Uploads one image/video to the public media bucket under `folder/`. */
export async function uploadMedia(file: File, folder: string): Promise<Uploaded> {
  const kind = mediaKindOf(file);
  const body = kind === "image" ? await shrinkImage(file) : file;
  const ext =
    body !== file && body.type === "image/webp"
      ? "webp"
      : extensionOf(file.name, kind === "video" ? "mp4" : "jpg");
  const path = `${folder}/${newId("M")}.${ext}`;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, body, {
    contentType: body.type || file.type,
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) throw new Error(`${file.name}: ${error.message}`);
  const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  return { path, url: data.publicUrl, name: file.name };
}

export async function removeMediaObjects(paths: string[]): Promise<void> {
  const list = paths.filter(Boolean);
  if (!list.length) return;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).remove(list);
  if (error) console.error("storage remove", error);
}
