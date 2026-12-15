// Part of the /elders page (split out of src/routes/elders.tsx).
import { useState } from "react";
import { Elder } from "./shared";
import { useMediaLightbox } from "@/components/media-lightbox";
import { addMedia, removeMedia, useMedia } from "@/lib/media-store";
import { Image, Trash2, Upload, X } from "lucide-react";
import { toast } from "sonner";

// ── Photo Modal — upload + gallery ───────────────────────────────────────────
// Photos are stored in Supabase Storage and the media_items table (owner "elder").
export function PhotoModal({
  mode,
  elder,
  elders,
  canEdit,
  onClose,
}: {
  mode: "upload" | "view";
  elder: Elder | null;
  elders: Elder[];
  canEdit: boolean;
  onClose: () => void;
}) {
  const [selectedElderId, setSelectedElderId] = useState<number | null>(elder?.id ?? null);
  const { open: openMedia } = useMediaLightbox();
  const photos = useMedia("elder", selectedElderId, "image");
  const [uploading, setUploading] = useState(false);
  const handleFiles = async (files: FileList | null) => {
    if (!selectedElderId) {
      toast.error("ກະລຸນາເລືອກຜູ້ອາວຸໂສກ່ອນ");
      return;
    }
    if (!files?.length) return;
    setUploading(true);
    const n = await addMedia("elder", selectedElderId, Array.from(files), "image");
    setUploading(false);
    if (n > 0) toast.success(`ອັບໂຫລດ ${n} ຮູບແລ້ວ`);
  };
  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-card border border-border rounded-2xl shadow-2xl"
      >
        <div className="flex items-center justify-between p-5 border-b border-border sticky top-0 bg-card z-10">
          <div className="flex items-center gap-2">
            <Image className="w-5 h-5 text-primary" />
            <h2 className="font-bold text-foreground">
              {mode === "upload" ? "ອັບໂຫລດຮູບອະດີດ" : `ຮູບອະດີດ — ${elder?.name ?? ""}`}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-muted flex items-center justify-center"
          >
            <X className="w-4 h-4 text-muted-foreground" />
          </button>
        </div>
        <div className="p-5 space-y-4">
          {mode === "upload" && canEdit && (
            <>
              <label className="block text-sm space-y-1">
                <span className="font-medium">
                  ເລືອກຜູ້ອາວຸໂສ <span className="text-destructive">*</span>
                </span>
                <select
                  value={selectedElderId ?? ""}
                  onChange={(e) =>
                    setSelectedElderId(e.target.value ? Number(e.target.value) : null)
                  }
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm"
                >
                  <option value="">— ເລືອກ —</option>
                  {elders.map((el: Elder) => (
                    <option key={el.id} value={el.id}>
                      {el.name}
                    </option>
                  ))}
                </select>
              </label>
              <label
                className={`block border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${selectedElderId ? "border-primary/30 hover:border-primary hover:bg-primary/5" : "border-border opacity-50"}`}
              >
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  className="hidden"
                  disabled={!selectedElderId || uploading}
                  onChange={(e) => {
                    void handleFiles(e.target.files);
                    e.currentTarget.value = "";
                  }}
                />
                <Upload className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm font-medium text-foreground">
                  {uploading ? "ກຳລັງອັບໂຫລດ..." : "ກົດເພື່ອເລືອກຮູບ"}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  JPG, PNG, WebP, GIF · ບໍ່ເກີນ 10 MB
                </p>
              </label>
              {selectedElderId && (photos?.length ?? 0) === 0 && (
                <p className="text-xs text-muted-foreground text-center">
                  ຍັງບໍ່ມີຮູບ — ເລີ່ມຕົ້ນອັບໂຫລດໄດ້ເລີຍ
                </p>
              )}
            </>
          )}
          {(mode === "view" || (mode === "upload" && (photos?.length ?? 0) > 0)) && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {(photos ?? []).map((p) => (
                <div
                  key={p.id}
                  className="relative group rounded-lg overflow-hidden border border-border bg-muted aspect-square"
                >
                  <img
                    src={p.url}
                    alt={p.name ?? ""}
                    className="w-full h-full object-cover cursor-zoom-in"
                    onClick={() => openMedia({ type: "image", src: p.url, alt: p.name ?? "" })}
                  />
                  {canEdit && (
                    <button
                      onClick={() => void removeMedia(p)}
                      className="absolute top-1 right-1 w-7 h-7 rounded-md bg-rose-600 text-white opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center justify-center"
                      title="ລຶບ"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-1.5 text-[10px] text-white truncate">
                    {p.name}
                  </div>
                </div>
              ))}
            </div>
          )}
          {mode === "view" && (photos?.length ?? 0) === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8">ຍັງບໍ່ມີຮູບສຳລັບຜູ້ອາວຸໂສນີ້</p>
          )}
        </div>
      </div>
    </div>
  );
}
