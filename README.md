# ລະບົບຄຸ້ມຄອງຕະກູນ — Kwv Tij Hmoob Xyooj

## ເລີ່ມໂປຣເຈັກໃໝ່ (ຖານຂໍ້ມູນຫວ່າງ, ບໍ່ມີຂໍ້ມູນເກົ່າ)

Repo ນີ້ມີແຕ່ໂຄດ. ບໍ່ມີຂໍ້ມູນ ແລະ ບໍ່ເຊື່ອມກັບຖານຂໍ້ມູນໃດ — ສ້າງຖານຂໍ້ມູນໃໝ່ຕາມຂັ້ນຕອນນີ້:

1. **ສ້າງໂປຣເຈັກ Supabase ໃໝ່** ທີ່ [supabase.com](https://supabase.com) (ຟຣີ).
2. **ສ້າງຕາຕະລາງ ແລະ ສິດ:** ເປີດ Supabase → **SQL Editor** → ວາງເນື້ອໃນ `supabase/setup_fresh.sql` ທັງໝົດ → **Run** (ແລ່ນຄັ້ງດຽວ).
   - ຫຼື ໃຊ້ Supabase CLI: `supabase link --project-ref <project-id>` ແລ້ວ `supabase db push`.
   - ໄດ້ຖານຂໍ້ມູນ**ຫວ່າງ**: ຕາຕະລາງ, ສິດ (RLS), realtime ແລະ storage — ບໍ່ມີຂໍ້ມູນຈັກແຖວ.
3. **ຕັ້ງຄ່າເວັບ:** `cp .env.example .env` ແລ້ວໃສ່ຄ່າຈາກ Supabase → **Project Settings → API**
   (Project URL ແລະ publishable/anon key). ຫ້າມໃສ່ service-role key.
4. **ເປີດການເຂົ້າລະບົບ:** Supabase → **Authentication → Providers** → ເປີດ Email.
   (ຢາກໃຫ້ມີປຸ່ມ "ເຂົ້າລະບົບດ້ວຍ Google": ເປີດ Google ໃນ Supabase Auth ແລ້ວຕັ້ງ `VITE_AUTH_MODE=supabase`.)
5. **ແລ່ນເວັບ:** `npm install` ແລ້ວ `npm run dev`.
6. **ຕັ້ງ admin ຄົນທຳອິດ:** ສະໝັກບັນຊີທີ່ໜ້າ `/login` ແລ້ວແລ່ນ SQL ໃນຫົວຂໍ້ "ຕັ້ງ admin ຄົນທຳອິດ" ຂ້າງລຸ່ມ.
   ຈາກນັ້ນ ເພີ່ມສະມາຊິກ, ກິດຈະກຳ, ຂ່າວ ແລະ ອື່ນໆ ຜ່ານໜ້າເວັບໄດ້ເລີຍ.
7. **ຟຣີທີ່ສຸດ: GitHub Pages + Supabase** → **[docs/DEPLOY_GITHUB_PAGES.md](docs/DEPLOY_GITHUB_PAGES.md)**
   (push ຂຶ້ນ `main` → GitHub Actions build + deploy ໃຫ້ເອງ). ທາງອື່ນ:
   - **ຟຣີ:** Supabase Cloud + Cloudflare Workers → **[docs/DEPLOY_FREE.md](docs/DEPLOY_FREE.md)**
   - ຫຼື ຖານຂໍ້ມູນ + ເວັບ ຢູ່ Railway ທັງໝົດ (ມີຄ່າໃຊ້ຈ່າຍ) → **[docs/DEPLOY_RAILWAY.md](docs/DEPLOY_RAILWAY.md)**
     (Dockerfile ແລະ `railway.json` ພ້ອມແລ້ວ; migration ແລ່ນອັດຕະໂນມັດທຸກຄັ້ງທີ່ deploy).
     ຫຼື host ອື່ນ: `npm run build` ແລ້ວ `npm start` (Node server), ຫຼື `npm run build:cloudflare` (Cloudflare Workers).
     ຢ່າລືມໃສ່ຄ່າ `.env` ໃນບ່ອນ host ດ້ວຍ.

ຢາກທົດລອງດ້ວຍຂໍ້ມູນຕົວຢ່າງ (ຄອບຄົວສົມມຸດ)? ແລ່ນ `supabase/seed.sql` — **ສະເພາະໂປຣເຈັກທົດລອງ**, ບໍ່ແມ່ນຖານຂໍ້ມູນແທ້.

## ໂຄງສ້າງໂຟນເດີ

- `src/routes/` — ໜ້າຕ່າງໆ (1 ໄຟລ໌ = 1 URL)
- `src/components/<ໜ້າ>/` — ສ່ວນປະກອບຂອງແຕ່ລະໜ້າ (members, leadership, elders, activities)
- `src/lib/` — ການເກັບ/ໂຫຼດຂໍ້ມູນ (`*-store.ts`), ສິດ (`access.ts`), ກົດເກນການເງິນ (`fund-finance.ts`), types (`models.ts`)
- `supabase/migrations/` — ຄຳສັ່ງສ້າງຕາຕະລາງ, RLS (ສິດ) ແລະ Realtime (ລຽງຕາມວັນທີ)
- `supabase/tests/` — test ກວດສິດໃນຖານຂໍ້ມູນ; `supabase/snippets/` — SQL ບຳລຸງຮັກສາ
- `tests/` — unit test ແລະ browser smoke test
- `scripts/` — script ບຳລຸງຮັກສາ (ເຊັ່ນ ຍ້າຍຮູບເກົ່າໄປ Storage)
- `public/` — ຮູບ/ໄຟລ໌ສາທາລະນະ
- `.env` — URL ແລະ publishable key ຂອງໂປຣເຈັກ Supabase ຂອງທ່ານ (ບໍ່ໄດ້ຢູ່ໃນ git; ສ້າງຈາກ `.env.example`). ຫ້າມໃສ່ service-role key ໃນ `.env`
- `supabase/setup_fresh.sql` — migration ທັງໝົດລວມເປັນໄຟລ໌ດຽວ (ສ້າງໃໝ່ດ້ວຍ `bash scripts/build-setup-sql.sh`); `supabase/seed.sql` — ຂໍ້ມູນຕົວຢ່າງ (ທາງເລືອກ)

## ວິທີເປີດໃຊ້

ຕ້ອງການ Node.js 22+ ແລະ npm.

```bash
# ໂປຣເຈັກໃໝ່ເທົ່ານັ້ນ: cp .env.example .env ແລ້ວໃສ່ຄ່າຂອງໂປຣເຈັກ Supabase
npm ci
npm run dev            # ເປີດໃນເຄື່ອງ (ປົກກະຕິ http://localhost:8080)
npm run build          # build ສຳລັບ production
npm run lint
npm run typecheck
```

## ສິດຂອງຜູ້ໃຊ້

| ບົດບາດ                | ເບິ່ງ                                 | ແກ້ໄຂຂໍ້ມູນຕະກູນ | ລຶບສະມາຊິກ | ການເງິນ / ກອງທຶນ | ຈັດການຜູ້ໃຊ້        |
| -------------------- | ----------------------------------- | ----------- | -------- | -------------- | --------------- |
| ຜູ້ຢ້ຽມຊົມ (ບໍ່ login)     | ຂໍ້ມູນສາທາລະນະ ແລະ ການເງິນ (ບໍ່ມີເບີໂທ, ທີ່ຢູ່) | ✗           | ✗        | ເບິ່ງໄດ້ຢ່າງດຽວ    | ✗               |
| ລໍຖ້າອະນຸມັດ (login ແລ້ວ) | ຄືກັບຜູ້ຢ້ຽມຊົມ                           | ✗           | ✗        | ເບິ່ງໄດ້ຢ່າງດຽວ    | ✗               |
| ສະມາຊິກ               | ທັງໝົດ                                | ✓           | ✗        | ເບິ່ງໄດ້ຢ່າງດຽວ    | ✗               |
| ຜູ້ດູແລລະບົບ (admin)     | ທັງໝົດ                                | ✓           | ✓        | ✓              | ✓ (ໜ້າ `/admin`) |

ບັນຊີທີ່ສະໝັກໃໝ່ທຸກບັນຊີ ເລີ່ມເປັນ "ລໍຖ້າອະນຸມັດ". Admin ອະນຸມັດໄດ້ທີ່ໜ້າ `/admin`.
ສິດເຫຼົ່ານີ້ຖືກບັງຄັບໃຊ້ໃນຖານຂໍ້ມູນ (RLS) — ການຊ່ອນປຸ່ມໃນໜ້າເວັບເປັນພຽງຄວາມສະດວກ.

## ຖານຂໍ້ມູນ

1. ຕັ້ງຄ່າ `SUPABASE_*` ແລະ `VITE_SUPABASE_*` ໃນ `.env` ໃຫ້ກົງກັບໂປຣເຈັກ.
2. ແລ່ນ `supabase/migrations/*.sql` ຕາມລຳດັບຊື່ໄຟລ໌ (ເກົ່າ → ໃໝ່) — ຫຼື `supabase/setup_fresh.sql` ໄຟລ໌ດຽວ ສຳລັບໂປຣເຈັກໃໝ່.
   Migration ບໍ່ໃສ່ຂໍ້ມູນໃດໆ; ຂໍ້ມູນຕົວຢ່າງຢູ່ `supabase/seed.sql` (ທາງເລືອກ).
3. ເປີດ Auth (email, Google) ໃນ dashboard.

### ຕັ້ງ admin ຄົນທຳອິດ

ສະໝັກບັນຊີຜ່ານໜ້າ `/login` ກ່ອນ, ແລ້ວແລ່ນໃນ SQL editor (ປ່ຽນອີເມວ):

```sql
DELETE FROM public.user_roles
WHERE user_id = (SELECT id FROM auth.users WHERE email = 'admin@example.com');
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin' FROM auth.users WHERE email = 'admin@example.com';
```

ຫຼັງຈາກນັ້ນ ເຂົ້າໜ້າ `/admin` ເພື່ອອະນຸມັດຄົນອື່ນ.

> **ສຳຄັນ (ຫຼັງອັບເດດ migration `20261109120000`):** ບັນຊີທີ່ສະໝັກໄວ້ກ່ອນໜ້ານີ້ ຍັງເປັນ "ສະມາຊິກ" ຢູ່.
> ໃຫ້ admin ກວດລາຍຊື່ໃນ `/admin` ແລະ ປ່ຽນບັນຊີທີ່ບໍ່ຮູ້ຈັກ ເປັນ "ລໍຖ້າອະນຸມັດ".

### ຮູບ, ວິດີໂອ ແລະ ເອກະສານ (Supabase Storage)

Migration `20261110090000` ສ້າງ bucket ໃຫ້ອັດຕະໂນມັດ:

| Bucket                     | ໃຊ້ສຳລັບ                                     | ໃຜເບິ່ງໄດ້                        | ໃຜອັບໂຫຼດ/ລຶບໄດ້  |
| -------------------------- | ------------------------------------------ | ------------------------------ | ------------- |
| `clan-media` (public)      | ຮູບກິດຈະກຳ, ຮູບ/ວິດີໂອຂ່າວ, ຮູບຜູ້ອາວຸໂສ             | ທຸກຄົນ                           | ສະມາຊິກ, admin |
| `clan-documents` (private) | ເອກະສານ (ສຳຮອງໄວ້ສຳລັບໜ້າເອກະສານ — ຍັງບໍ່ມີໜ້າ UI) | ສະມາຊິກ, admin (ລິ້ງໝົດອາຍຸ 10 ນາທີ) | ສະມາຊິກ, admin |

ຂີດຈຳກັດ: ຮູບ 10 MB (ຫຍໍ້ເປັນ 1920px ອັດຕະໂນມັດ), ວິດີໂອ 50 MB, ເອກະສານ 25 MB.

ຮູບກິດຈະກຳເກົ່າທີ່ເກັບເປັນ base64 ໃນຖານຂໍ້ມູນ ຍັງສະແດງໄດ້ຢູ່. ເພື່ອຍ້າຍໄປ Storage (ແນະນຳ):

```bash
SUPABASE_URL=https://xxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=... node scripts/migrate-gallery-to-storage.mjs          # ກວດເບິ່ງກ່ອນ
SUPABASE_URL=https://xxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=... node scripts/migrate-gallery-to-storage.mjs --apply  # ຍ້າຍແທ້
```

(service-role key ໃຊ້ໃນເຄື່ອງຕົນເອງເທົ່ານັ້ນ — ຫ້າມໃສ່ໃນ `.env` ຂອງໜ້າເວັບ)

### ຄວາມສຳພັນຄອບຄົວ

- `members.parent_id` = ພໍ່ (ສາຍຕະກູນ / Phaj). ຖານຂໍ້ມູນສ້າງ/ລຶບແຖວ `member_relations` ທີ່ກົງກັນໃຫ້ເອງ.
- ແມ່ ແລະ ຄູ່ສົມລົດ ເກັບໃນ `member_relations`; ຄູ່ສົມລົດຖືກບັນທຶກທັງສອງທິດອັດຕະໂນມັດ.

## ການທົດສອບ

| ຄຳສັ່ງ                                 | ກວດຫຍັງ                                              | ຕ້ອງການ                              |
| ------------------------------------ | --------------------------------------------------- | ----------------------------------- |
| `npm test`                           | logic ການເງິນ, ສິດ, ການບັນທຶກຂອງ store (Supabase ຈຳລອງ) | Node 22.6+                          |
| `npm run test:db`                    | migration ທັງໝົດ + ສິດ RLS (70 ກໍລະນີ)                   | PostgreSQL 16, `DATABASE_URL`       |
| `npm run test:e2e`                   | ທຸກໜ້າເປີດໄດ້ ແລະ ຜູ້ຢ້ຽມຊົມບໍ່ເຫັນປຸ່ມແກ້ໄຂ                      | `npm run dev` ກຳລັງແລ່ນ, `playwright` |
| `npm run lint` / `npm run typecheck` | ຄຸນນະພາບໂຄດ / type                                   | —                                   |

```bash
DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres npm run test:db
BASE_URL=http://127.0.0.1:8080 npm run test:e2e
```

`test:db` ສ້າງຖານຂໍ້ມູນຊົ່ວຄາວຊື່ `rls_test` ໃນ server ນັ້ນ (ລຶບ/ສ້າງໃໝ່ທຸກຄັ້ງ) — ຫ້າມຊີ້ໄປຫາຖານຂໍ້ມູນຈິງ.
GitHub Actions (`.github/workflows/ci.yml`) ແລ່ນທັງໝົດນີ້ທຸກຄັ້ງທີ່ push / ເປີດ PR.

## ບຳລຸງຮັກສາ

### ລຶບຂໍ້ມູນຕົວຢ່າງ (demo)

ຖານຂໍ້ມູນໃໝ່ບໍ່ມີຂໍ້ມູນຕົວຢ່າງ (ມັນຢູ່ `supabase/seed.sql` ແຍກຕ່າງຫາກ). ຖ້າເຄີຍແລ່ນ seed ຫຼື ໃຊ້ຖານຂໍ້ມູນເກົ່າທີ່ມີມັນ, ແລ່ນ
`supabase/snippets/remove-demo-data.sql` ໃນ SQL editor: ມັນລຶບ **ສະເພາະແຖວທີ່ຍັງເປັນຄ່າຕົວຢ່າງເດີມ**
(ແຖວທີ່ມີຄົນແກ້ໄຂແລ້ວຈະຖືກເກັບໄວ້), ສະແດງຈຳນວນ, ແລ້ວໃຫ້ເລືອກ `COMMIT` ຫຼື `ROLLBACK`.

### Dependency

ໃຊ້ npm (`package-lock.json`):

```bash
# ລຶບ package ທີ່ບໍ່ມີໂຄດໃຊ້ແລ້ວ
npm uninstall @radix-ui/react-accordion @radix-ui/react-aspect-ratio @radix-ui/react-collapsible @radix-ui/react-context-menu @radix-ui/react-hover-card @radix-ui/react-menubar @radix-ui/react-navigation-menu @radix-ui/react-radio-group @radix-ui/react-scroll-area @radix-ui/react-slider @radix-ui/react-switch @radix-ui/react-toggle @radix-ui/react-toggle-group embla-carousel-react input-otp react-day-picker react-hook-form react-resizable-panels recharts vaul
# ອັບເດດເຄື່ອງມື build ທີ່ມີຊ່ອງໂຫວ່ (vite, postcss, …) — ບໍ່ກະທົບໂຄດທີ່ຜູ້ໃຊ້ດາວໂຫຼດ
npm update vite
```

### ທົດສອບສິດ (RLS) ໃນ staging

ຖ້າຢາກກວດໃນໂປຣເຈັກ Supabase ທີ່ migration ແລ່ນແລ້ວ (ທຸກຢ່າງ rollback, ບໍ່ປ່ຽນຂໍ້ມູນ — ແນະນຳ staging ເທົ່ານັ້ນ):

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_phase1.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_phase2.sql
```
