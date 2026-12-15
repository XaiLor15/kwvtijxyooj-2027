// Photo when there is one, otherwise initials. Used by Leadership and Elders.
import { useState } from "react";

export function PersonAvatar({
  name,
  photo,
  initials,
  className = "h-14 w-14 text-lg",
  muted = false,
  onPrimary = false,
}: {
  name: string;
  photo?: string | null;
  initials?: string;
  className?: string;
  muted?: boolean;
  /** On a primary-coloured background (hero card). */
  onPrimary?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const text =
    initials ||
    name
      .replace(/^(ທ່ານ\s+ນາງ|ທ່ານ|ນາງ|ທ້າວ)\s+/, "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase();
  const src = photo && /^(https?:|data:|\/)/.test(photo) && !broken ? photo : null;
  return (
    <div
      className={`relative flex shrink-0 select-none items-center justify-center overflow-hidden rounded-2xl font-bold ${onPrimary ? "bg-primary-foreground/15 text-primary-foreground ring-1 ring-primary-foreground/25" : "bg-primary/10 text-primary"} ${muted ? "grayscale opacity-80" : ""} ${className}`}
      aria-hidden
    >
      {src ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          onError={() => setBroken(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        text || "?"
      )}
    </div>
  );
}
