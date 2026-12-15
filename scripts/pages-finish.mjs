#!/usr/bin/env node
// After `STATIC_SPA=1 vite build`: turn dist/client into a GitHub Pages site.
//  - index.html  = the pre-rendered app shell (opens at the site root)
//  - 404.html    = the same shell, so direct links (/members, /news?id=3) load
//                  the app and the router shows the right page
//  - .nojekyll   = serve files as-is (no Jekyll processing)
import { copyFile, writeFile, access } from "node:fs/promises";

const dir = "dist/client";
const shell = `${dir}/_shell.html`;
try {
  await access(shell);
} catch {
  console.error(`[pages] ${shell} is missing — run the build with STATIC_SPA=1 first.`);
  process.exit(1);
}
await copyFile(shell, `${dir}/index.html`);
await copyFile(shell, `${dir}/404.html`);
await writeFile(`${dir}/.nojekyll`, "");
console.log(`[pages] ready: ${dir} (index.html, 404.html, .nojekyll)`);
