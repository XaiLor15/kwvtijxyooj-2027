// Part of the /activities page (split out of src/routes/activities.tsx).
import { useRef, useState } from "react";
import { useMediaLightbox } from "@/components/media-lightbox";
import { addImages, removeImage } from "@/lib/gallery-store";
import { type GalleryItem } from "@/lib/models";
import { usePermissions } from "@/lib/permissions";
import { Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";

// ── Tab: Gallery (upload / manage) ───────────────────────────────────────────
export function GalleryTab({ eventId, gallery }: { eventId: number; gallery: GalleryItem[] }) {
  const { open: openMedia } = useMediaLightbox();
  const inputRef = useRef<HTMLInputElement>(null);
  const canEdit = usePermissions().canEdit("activities");
  const [uploading, setUploading] = useState(false);

  async function handleFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!files.length) return;
    setUploading(true);
    const saved = await addImages(eventId, files);
    setUploading(false);
    if (saved > 0) toast.success(`ອັບໂຫຼດ ${saved} ຮູບແລ້ວ`);
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center gap-2">
        <h4 className="font-bold text-foreground">ອັລບ້ຳຮູບ ({gallery.length})</h4>
        {canEdit && (
          <button
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-800 text-white text-xs font-semibold hover:bg-emerald-700 transition"
          >
            <Upload className="w-3 h-3" /> {uploading ? "ກຳລັງອັບໂຫຼດ..." : "ອັບໂຫຼດ"}
          </button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple
          className="hidden"
          onChange={handleFiles}
        />
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {gallery.map((img) => (
          <div
            key={img.id}
            className="group relative aspect-square rounded-xl overflow-hidden border border-border"
          >
            <img
              src={img.url}
              alt={img.name}
              className="w-full h-full object-cover cursor-zoom-in"
              onClick={() => openMedia({ type: "image", src: img.url, alt: img.name })}
            />
            {canEdit && (
              <button
                onClick={async () => {
                  if (await removeImage(eventId, img.id)) toast.success("ລຶບຮູບແລ້ວ");
                }}
                className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition hover:bg-rose-600"
                aria-label="ລຶບຮູບ"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ))}
        {canEdit && (
          <button
            onClick={() => inputRef.current?.click()}
            className="aspect-square border-2 border-dashed border-border rounded-xl flex flex-col items-center justify-center gap-1 cursor-pointer hover:border-emerald-400 hover:bg-emerald-50 transition text-muted-foreground"
          >
            <Plus className="w-6 h-6" />
            <span className="text-[10px]">ເພີ່ມ</span>
          </button>
        )}
      </div>
      {gallery.length === 0 && (
        <p className="text-center text-xs text-muted-foreground pt-1">
          {canEdit ? "ກົດ “ອັບໂຫຼດ” ເພື່ອເພີ່ມຮູບກິດຈະກຳ" : "ຍັງບໍ່ມີຮູບ"}
        </p>
      )}
    </div>
  );
}
