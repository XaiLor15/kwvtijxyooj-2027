// Browser smoke test (visitor, no login): every page renders without a JS
// error, and visitors are not offered actions they are not allowed to do.
//   BASE_URL=http://127.0.0.1:8080 node tests/e2e/smoke.mjs   (against `npm run dev`;
//   `vite preview` does not serve this project's Cloudflare build)
// Needs the `playwright` package and a Chromium (CI installs both).
import { chromium } from "playwright";

const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:8080";
const PAGES = [
  "/dashboard",
  "/members",
  "/leadership",
  "/elders",
  "/activities",
  "/news",
  "/finance",
  "/fund-contributors",
  "/donation-tracking",
  "/admin",
  "/login",
];
// Network failures to the backend are not app errors (CI has no Supabase project).
const IGNORED = /Failed to load resource|ERR_|WebSocket|supabase\.co|net::/;
// Action labels a visitor must never see.
const FORBIDDEN = ["ເພີ່ມສະມາຊິກ", "ສ້າງກິດຈະກຳ", "ສ້າງຂ່າວ", "ເພີ່ມຜູ້ອາວຸໂສ", "ເພີ່ມຄະນະນຳ", "ບັນທຶກລາຍຮັບ"];

const browser = await chromium.launch();
const page = await browser.newPage();
const problems = [];
page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
page.on("console", (m) => {
  if (m.type() === "error" && !IGNORED.test(m.text())) problems.push(`console: ${m.text()}`);
});

// Warm-up: the dev server compiles each route (and may reload once while it
// optimizes dependencies) on first visit. Visit everything once before checking.
for (const path of PAGES) {
  await page.goto(BASE_URL + path, { waitUntil: "domcontentloaded" }).catch(() => {});
  await page.waitForTimeout(2000);
}
problems.length = 0;

for (const path of PAGES) {
  const res = await page.goto(BASE_URL + path, { waitUntil: "domcontentloaded" });
  if (!res || res.status() >= 400) problems.push(`${path}: HTTP ${res?.status()}`);
  // Wait until the page has really rendered (the dev server compiles routes on first visit),
  // otherwise the checks below could pass on an empty page.
  try {
    await page.waitForFunction(
      () => (document.querySelector("#main-content")?.textContent ?? "").trim().length > 20,
      null,
      {
        timeout: 30_000,
      },
    );
  } catch {
    problems.push(`${path}: page did not render`);
    continue;
  }
  await page.waitForTimeout(1000); // let hydration finish
  for (const label of FORBIDDEN) {
    if (await page.getByRole("button", { name: label, exact: true }).count()) {
      problems.push(`${path}: visitor can see "${label}"`);
    }
  }
}
await browser.close();

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`smoke OK (${PAGES.length} pages)`);
