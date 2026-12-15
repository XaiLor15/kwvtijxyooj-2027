# ຄູ່ມື: ຖານຂໍ້ມູນ + ເວັບ ທັງໝົດຢູ່ Railway

ຜົນທີ່ໄດ້: ໂປຣເຈັກ Railway ດຽວ ທີ່ມີ **ຖານຂໍ້ມູນ (Supabase ແບບ self-hosted)** ແລະ **ເວັບ** ຢູ່ນຳກັນ.
ທຸກຄັ້ງທີ່ deploy ເວັບ, ຖານຂໍ້ມູນຈະຖືກອັບເດດ (migration) ໃຫ້ອັດຕະໂນມັດກ່ອນ.

```
ຜູ້ໃຊ້ ─► ເວັບ (Railway, Docker)
              │ ① ກ່ອນ deploy: node scripts/db-migrate.mjs ─► PostgreSQL (Railway)
              │ ② ຕອນໃຊ້ງານ: SUPABASE_URL ─► Supabase API (Kong) ─► Auth / REST / Realtime / Storage ─► PostgreSQL
```

> **ເປັນຫຍັງຕ້ອງ Supabase ແລະ ບໍ່ແມ່ນ PostgreSQL ຢ່າງດຽວ?** ເວັບນີ້ໃຊ້ Supabase ສຳລັບການເຂົ້າລະບົບ,
> API ຂໍ້ມູນ, realtime ແລະ ເກັບຮູບ. PostgreSQL ທຳມະດາຂອງ Railway ບໍ່ມີສິ່ງເຫຼົ່ານີ້.
> Railway ມີ **template "Supabase"** ທີ່ຕິດຕັ້ງທັງຊຸດໃຫ້ (PostgreSQL ຂອງມັນເອງ ຢູ່ໃນ Railway).

---

## 1. ສ້າງຖານຂໍ້ມູນ: Supabase template

1. <https://railway.com> → **New Project** → **Deploy a Template** → ຄົ້ນຫາ **Supabase** → Deploy.
2. ລໍຖ້າທຸກ service ຂຶ້ນສີຂຽວ (Postgres, Kong, Auth, REST, Realtime, Storage, Studio…).
   ສຳຄັນ: **Storage** ຕ້ອງເລີ່ມສຳເລັດ — ມັນສ້າງຕາຕະລາງເກັບຮູບທີ່ migration ຕ້ອງໃຊ້.
3. ຈົດຄ່າເຫຼົ່ານີ້ (ຊື່ຕົວແປອາດຕ່າງໜ້ອຍໜຶ່ງຕາມ version ຂອງ template):
   - **URL ສາທາລະນະຂອງ Kong** (API gateway) → ໃຊ້ເປັນ `SUPABASE_URL`
     (ຖ້າຍັງບໍ່ມີ: service Kong → Settings → Networking → Generate Domain)
   - **`ANON_KEY`** → ໃຊ້ເປັນ publishable key (ເປີດເຜີຍໄດ້)
   - **`SERVICE_ROLE_KEY`** → ❗ ລັບ — ຫ້າມໃສ່ໃນເວັບ ຫຼື GitHub

## 2. ເພີ່ມເວັບເຂົ້າໂປຣເຈັກດຽວກັນ

1. ໃນໂປຣເຈັກ Railway ດຽວກັນ: **+ New** → **GitHub Repo** → `XaiLor15/kwvtijxyooj-2026`.
2. Railway ອ່ານ `railway.json` → build ດ້ວຍ `Dockerfile` ອັດຕະໂນມັດ.
3. **Variables** ຂອງ service ເວັບ:

| Variable                        | ຄ່າ                                                                          | ໝາຍເຫດ                                                     |
| ------------------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `VITE_SUPABASE_URL`             | URL ຂອງ Kong (ຂໍ້ 1.3)                                                        | ຝັງໃນ browser ຕອນ build                                     |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `ANON_KEY`                                                                  | ເປີດເຜີຍໄດ້                                                   |
| `SUPABASE_URL`                  | ຄືກັບ `VITE_SUPABASE_URL`                                                     | ໃຊ້ຝັ່ງ server                                                |
| `SUPABASE_PUBLISHABLE_KEY`      | ຄືກັບ `ANON_KEY`                                                              |                                                            |
| `DATABASE_URL`                  | ອ້າງອີງ `DATABASE_URL` ຂອງ service Postgres, ເຊັ່ນ `${{Postgres.DATABASE_URL}}` | ໃຊ້ **ສະເພາະ** ຂັ້ນ migration ກ່ອນ deploy; ຄ່າຢູ່ໃນ Railway ເທົ່ານັ້ນ |
| `VITE_AUTH_MODE`                | `email` (ຫຼື `supabase` ຖ້າເປີດ Google ໃນຂໍ້ 4)                                   | ຄ່າເລີ່ມຕົ້ນ `email`                                            |
| `SITE_URL`                      | `https://<ເວັບ>.up.railway.app`                                              | ລິ້ງໃນ `/sitemap.xml`                                        |

**ຫ້າມໃສ່:** `PORT` (Railway ກຳນົດເອງ), `SERVICE_ROLE_KEY`. 4. **Settings → Networking → Generate Domain** → ໄດ້ `https://<ເວັບ>.up.railway.app`. 5. **Deploy.** ໃນ log ຈະເຫັນ:

```
[db-migrate] 15 pending: …
[db-migrate] applying … ok
[db-migrate] done.
```

ຖ້າເຫັນ `waiting for Supabase Storage…` = Storage ຍັງບໍ່ພ້ອມ; ມັນຈະລໍຖ້າ 3 ນາທີ ກ່ອນຢຸດ.
ຖ້າຢຸດ: ກວດ service Storage ແລ້ວກົດ **Redeploy** — ບໍ່ມີຫຍັງເສຍຫາຍ (ແຕ່ລະ migration ເປັນ transaction). 6. ເປີດ `https://<ເວັບ>.up.railway.app/healthz` → ຕ້ອງໄດ້ `{"ok":true,"supabaseConfigured":true}`.

## 3. ການເຂົ້າລະບົບ (service Auth ຂອງ template)

ຕັ້ງໃນ Variables ຂອງ service **Auth** (GoTrue):

- `GOTRUE_SITE_URL` = `https://<ເວັບ>.up.railway.app`
- `GOTRUE_URI_ALLOW_LIST` = `https://<ເວັບ>.up.railway.app/**`
- **ອີເມວຢືນຢັນ:** ຖ້າຍັງບໍ່ມີ SMTP (ເຊັ່ນ Resend, Brevo) ຕັ້ງ `GOTRUE_MAILER_AUTOCONFIRM=true`
  ເພື່ອໃຫ້ສະໝັກແລ້ວເຂົ້າໄດ້ເລີຍ. ມີ SMTP ແລ້ວ ຄ່ອຍປ່ຽນເປັນ `false` ແລະ ໃສ່ `GOTRUE_SMTP_*`.

## 4. (ທາງເລືອກ) Google sign-in

1. Google Cloud Console → OAuth Client (Web) → Authorized redirect URI:
   `https://<Kong URL>/auth/v1/callback`
2. Variables ຂອງ service Auth: `GOTRUE_EXTERNAL_GOOGLE_ENABLED=true`,
   `GOTRUE_EXTERNAL_GOOGLE_CLIENT_ID`, `GOTRUE_EXTERNAL_GOOGLE_SECRET`,
   `GOTRUE_EXTERNAL_GOOGLE_REDIRECT_URI=https://<Kong URL>/auth/v1/callback`
3. Variables ຂອງເວັບ: `VITE_AUTH_MODE=supabase` → Redeploy ເວັບ.

## 5. ຕັ້ງ admin ຄົນທຳອິດ

1. ສະໝັກບັນຊີທີ່ `https://<ເວັບ>.up.railway.app/login`.
2. ເປີດ service **Postgres** → **Data** (ຫຼື Supabase Studio ຂອງ template) → ແລ່ນ SQL (ປ່ຽນອີເມວ):

```sql
DELETE FROM public.user_roles
WHERE user_id = (SELECT id FROM auth.users WHERE email = 'you@example.com');
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin' FROM auth.users WHERE email = 'you@example.com';
```

3. ອອກ ແລ້ວເຂົ້າລະບົບໃໝ່ → ເປັນ admin. ອະນຸມັດຄົນອື່ນທີ່ໜ້າ `/admin`.

## 6. ຫຼັງຈາກນີ້

- **ອັບເດດເວັບ:** push ຂຶ້ນ `main` → Railway build + migrate + deploy ໃຫ້ເອງ.
- **ເພີ່ມ migration:** ໃສ່ໄຟລ໌ໃໝ່ໃນ `supabase/migrations/` (ຊື່ຂຶ້ນຕົ້ນດ້ວຍວັນທີ) → push.
  ແລ່ນໄດ້ເທື່ອດຽວຕໍ່ຖານຂໍ້ມູນ; ບັນທຶກໄວ້ໃນ `supabase_migrations.schema_migrations`.
- **ກວດກ່ອນ:** `DATABASE_URL=… npm run db:migrate -- --dry-run` (ສະແດງລາຍການທີ່ຍັງບໍ່ແລ່ນ).
- **ຖານຂໍ້ມູນທີ່ຕັ້ງໄວ້ດ້ວຍວິທີອື່ນ** (ມີຕາຕະລາງແລ້ວ ແຕ່ບໍ່ມີປະຫວັດ migration): script ຈະປະຕິເສດ
  ເພື່ອບໍ່ໃຫ້ເສຍຫາຍ. ຖ້າແນ່ໃຈວ່າທັນສະໄໝແລ້ວ: `npm run db:migrate -- --baseline` ເທື່ອດຽວ.
- **ສຳຮອງຂໍ້ມູນ:** service Postgres → Backups (ຫຼື `pg_dump` ດ້ວຍ URL ສາທາລະນະ).

## ທົດສອບແລ້ວ (ກ່ອນ push)

- Image `supabase/postgres:15.8.1.060` (ຖານຂໍ້ມູນດຽວກັບ template): migration 15 ໄຟລ໌ ຜ່ານ,
  ທັງ 17 ຕາຕະລາງ 0 ແຖວ, ກົດສິດ 87 ອັນ, test ສິດ (RLS) 70/70 ຜ່ານ.
- Docker image ຂອງເວັບ: pre-deploy migrate ຜ່ານ, ແລ່ນຊ້ຳ = "up to date",
  ບໍ່ມີ `DATABASE_URL` = ຂ້າມ (ບໍ່ບລັອກ deploy), ຖານຂໍ້ມູນບໍ່ມີປະຫວັດ = ປະຕິເສດ; `/healthz` ແລະ ທຸກໜ້າຕອບ 200.
- ຂໍ້ຈຳກັດ: service Storage ຂອງ Supabase ດາວໂຫຼດບໍ່ໄດ້ໃນເຄື່ອງທົດສອບ, ຈຶ່ງຈຳລອງຖັນທີ່ມັນສ້າງ;
  ການເຊື່ອມຕໍ່ກັບ template ຈິງ ຈະເຫັນໃນ log ຂອງ deploy ທຳອິດ.
