// The site's own address, including the sub-path when the app is served from
// one (GitHub Pages: https://<user>.github.io/<repo>/). Vite sets BASE_URL from
// the build's `base` option; it is "/" everywhere else.
export const BASE_PATH: string = import.meta.env.BASE_URL || "/";

/** Absolute URL of a page inside the app, e.g. siteUrl("news?id=3"). */
export function siteUrl(path = ""): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}${BASE_PATH}${path.replace(/^\/+/, "")}`;
}
