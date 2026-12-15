// Plain Vite config for TanStack Start (no hosting-specific wrapper).
//   dev:   vite dev            → http://localhost:8080
//   build: vite build          → Node server in .output (Railway / Docker / `npm start`)
//          NITRO_PRESET=cloudflare-module vite build   → Cloudflare Workers instead
//          (npm run build:cloudflare; see docs/DEPLOY_FREE.md)
//          STATIC_SPA=1 BASE_PATH=/<repo>/ vite build → static files for GitHub Pages
//          (npm run build:pages; see docs/DEPLOY_GITHUB_PAGES.md)
import { defineConfig, loadEnv } from "vite";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import viteReact from "@vitejs/plugin-react";

export default defineConfig(({ command, mode }) => {
  // .env plus the host's build variables (Cloudflare / CI), host wins.
  const env = { ...loadEnv(mode, process.cwd(), ""), ...process.env };
  // Cloudflare: the generated deploy config replaces the dashboard's runtime
  // variables on every deploy, so the server-side Supabase values (public)
  // are written into it here.
  const workerVars = Object.fromEntries(
    Object.entries({
      SUPABASE_URL: env.SUPABASE_URL || env.VITE_SUPABASE_URL,
      SUPABASE_PUBLISHABLE_KEY: env.SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY,
      SITE_URL: env.SITE_URL,
    }).filter((e): e is [string, string] => Boolean(e[1])),
  );

  // GitHub Pages: no server. One pre-rendered app shell boots the app in the
  // browser; everything is served from the repo's sub-path.
  const staticSpa = env.STATIC_SPA === "1";
  const basePath = env.BASE_PATH || "/";

  return {
    base: basePath,
    // Lets components know the app shell was pre-rendered at "/" (static build).
    define: { __STATIC_SPA__: JSON.stringify(staticSpa) },
    plugins: [
      tailwindcss(),
      tsConfigPaths({ projects: ["./tsconfig.json"] }),
      tanstackStart({
        // Server-only modules must never end up in the browser bundle.
        importProtection: {
          behavior: "error",
          client: { files: ["**/server/**"], specifiers: ["server-only"] },
        },
        // Bundled server entry: src/server.ts (SSR error wrapper).
        server: { entry: "server" },
        ...(staticSpa ? { spa: { enabled: true } } : {}),
      }),
      // Server output for production builds; the preset can be overridden with NITRO_PRESET.
      // (not for the static GitHub Pages build: TanStack Start renders the shell itself)
      ...(command === "build" && !staticSpa
        ? [
            nitro({
              preset: env.NITRO_PRESET || "node-server",
              // Fixed date: a build-day date can be newer than Cloudflare's runtime.
              compatibilityDate: "2025-09-01",
              cloudflare: {
                deployConfig: true,
                wrangler: {
                  // Must match the Worker's name in the Cloudflare dashboard.
                  name: env.CLOUDFLARE_WORKER_NAME || "kwvtij-xyooj",
                  vars: workerVars,
                },
              },
            }),
          ]
        : []),
      viteReact(),
    ],
    resolve: {
      alias: { "@": `${process.cwd()}/src` },
      dedupe: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
    optimizeDeps: {
      include: [
        "react",
        "react-dom",
        "react-dom/client",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
      ],
    },
    server: { host: "::", port: 8080 },
    // The static build pre-renders through a short-lived preview server; IPv4
    // works everywhere (CI runners may lack IPv6).
    ...(staticSpa ? { preview: { host: "127.0.0.1" } } : {}),
  };
});
