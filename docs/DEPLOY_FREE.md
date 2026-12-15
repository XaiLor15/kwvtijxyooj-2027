# ຄູ່ມື: Deploy ຟຣີ — Supabase Cloud + Cloudflare Workers

ບໍ່ມີຄ່າໃຊ້ຈ່າຍ (ແຜນຟຣີທັງສອງ). ບໍ່ຕ້ອງໃສ່ບັດເຄຣດິດ.

```
ຜູ້ໃຊ້ ─► Cloudflare Workers (ເວັບ, ຟຣີ) ─► Supabase Cloud (ຖານຂໍ້ມູນ + login + ຮູບ, ຟຣີ)
GitHub (push) ─► Cloudflare build + deploy ອັດຕະໂນມັດ
```

> ແຜນຟຣີມີຂີດຈຳກັດ (ກວດລາຍລະອຽດລ່າສຸດໃນເວັບຂອງແຕ່ລະບ່ອນ):
>
> - **Supabase:** ໂປຣເຈັກຟຣີທີ່ບໍ່ມີຄົນໃຊ້ປະມານ 1 ອາທິດ ຈະຖືກຢຸດຊົ່ວຄາວ (pause) — ເຂົ້າ dashboard ກົດ
>   **Restore** ກໍໃຊ້ໄດ້ຄືເກົ່າ, ຂໍ້ມູນບໍ່ເສຍ. ພື້ນທີ່ຖານຂໍ້ມູນ ແລະ ໄຟລ໌ຈຳກັດ — ພຽງພໍສຳລັບຕະກູນ.
> - **Cloudflare Workers:** ຈຳກັດຈຳນວນການເຂົ້າເວັບຕໍ່ມື້ — ເກີນພໍສຳລັບເວັບຕະກູນ.

---

## 1. ຖານຂໍ້ມູນ: Supabase Cloud

1. <https://supabase.com> → Sign up (ໃຊ້ GitHub ກໍໄດ້) → **New project**
   - Region: **Southeast Asia (Singapore)**
   - ຕັ້ງ Database password ແລ້ວເກັບໄວ້
2. **SQL Editor** → **New query** → ວາງເນື້ອໃນໄຟລ໌ **`supabase/setup_fresh.sql`** ທັງໝົດ → **Run**
   → ໄດ້ຕາຕະລາງ, ສິດ (RLS), realtime ແລະ ບ່ອນເກັບຮູບ — ບໍ່ມີຂໍ້ມູນ.
3. **Project Settings → API** (ຫຼື **Connect**) ຈົດ:
   - **Project URL** → `https://<ref>.supabase.co`
   - **Publishable key** (ຫຼື `anon` key) — ເປີດເຜີຍໄດ້
   - ❗ `service_role` / secret key — **ຫ້າມ** ໃສ່ໃນ Cloudflare ຫຼື GitHub
4. **Authentication → Sign In / Providers** → Email ເປີດໄວ້ (ຄ່າເລີ່ມຕົ້ນ).

## 2. ເວັບ: Cloudflare Workers (ເຊື່ອມ GitHub)

1. <https://dash.cloudflare.com> → Sign up → **Workers & Pages** → **Create** →
   **Import a repository** → ເຊື່ອມ GitHub → ເລືອກ `XaiLor15/kwvtijxyooj-2026`.
2. ຕັ້ງຄ່າ (ຊື່ປຸ່ມອາດຕ່າງໜ້ອຍໜຶ່ງ):

| ຊ່ອງ                   | ຄ່າ                                                                                             |
| --------------------- | ---------------------------------------------------------------------------------------------- |
| Project / Worker name | **`kwvtij-xyooj`** (ຕ້ອງກົງກັນ — ຖ້າຢາກໃຊ້ຊື່ອື່ນ ໃສ່ build variable `CLOUDFLARE_WORKER_NAME` ເປັນຊື່ດຽວກັນ) |
| Build command         | `npm run build:cloudflare`                                                                     |
| Deploy command        | `npx wrangler deploy`                                                                          |
| Root directory        | `/` (ຄ່າເລີ່ມຕົ້ນ)                                                                                  |

3. **Build variables** (ໃນ Settings → Build → Variables) — ⚠ ຕ້ອງໃສ່ເປັນ **build variables**,
   ບໍ່ແມ່ນ runtime variables: ການ deploy ແຕ່ລະຄັ້ງຈະຂຽນທັບຄ່າ runtime ໃນ dashboard.

| Variable                        | ຄ່າ                                                                |
| ------------------------------- | ----------------------------------------------------------------- |
| `VITE_SUPABASE_URL`             | Project URL ຈາກຂໍ້ 1.3                                              |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Publishable / anon key                                            |
| `VITE_AUTH_MODE`                | `email`                                                           |
| `SITE_URL`                      | `https://kwvtij-xyooj.<ຊື່ບັນຊີ>.workers.dev` (ໃສ່ຫຼັງຈາກ deploy ຄັ້ງທຳອິດ) |

4. **Deploy** → ໄດ້ URL `https://kwvtij-xyooj.<ຊື່ບັນຊີ>.workers.dev`.
5. ກວດ: `…/healthz` ຕ້ອງໄດ້ `{"ok":true,"supabaseConfigured":true}`.

## 3. ເຊື່ອມ login ກັບ URL ຂອງເວັບ (Supabase)

**Authentication → URL Configuration**

- **Site URL:** `https://kwvtij-xyooj.<ຊື່ບັນຊີ>.workers.dev`
- **Redirect URLs:** `https://kwvtij-xyooj.<ຊື່ບັນຊີ>.workers.dev/**`

(ຖ້າປ່ຽນ `SITE_URL` ໃນ Cloudflare → ກົດ **Retry deployment / Redeploy**.)

## 4. ຕັ້ງ admin ຄົນທຳອິດ

1. ສະໝັກບັນຊີທີ່ `…/login` (ຢືນຢັນອີເມວທີ່ Supabase ສົ່ງໄປ).
2. Supabase → **SQL Editor** → ແລ່ນ (ປ່ຽນອີເມວ):

```sql
DELETE FROM public.user_roles
WHERE user_id = (SELECT id FROM auth.users WHERE email = 'you@example.com');
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin' FROM auth.users WHERE email = 'you@example.com';
```

3. ອອກ ແລ້ວເຂົ້າລະບົບໃໝ່ → ເປັນ admin. ອະນຸມັດຄົນອື່ນທີ່ `/admin`.

## 5. ຫຼັງຈາກນີ້

- **ອັບເດດເວັບ:** push ຂຶ້ນ `main` → Cloudflare build ແລະ deploy ໃຫ້ເອງ.
- **Migration ໃໝ່** (ໄຟລ໌ໃໝ່ໃນ `supabase/migrations/`): ຖານຂໍ້ມູນບໍ່ອັບເດດເອງໃນແບບຟຣີນີ້. ເລືອກ:
  - ວາງເນື້ອໃນໄຟລ໌ໃໝ່ໃນ **SQL Editor** → Run, ຫຼື
  - ຈາກຄອມຂອງທ່ານ: Supabase → **Connect** → ສຳເນົາ connection string (Session pooler), ແລ້ວ
    `DATABASE_URL="<connection string>" npm run db:migrate`.
    ຄັ້ງທຳອິດ (ຖ້າຕັ້ງດ້ວຍ `setup_fresh.sql`): ແລ່ນ `npm run db:migrate -- --baseline` ກ່ອນ ເພື່ອບັນທຶກວ່າ migration ເກົ່າແລ່ນແລ້ວ.
- **Google login (ທາງເລືອກ):** ເປີດ Google ໃນ Supabase → Authentication → Providers,
  ແລ້ວຕັ້ງ build variable `VITE_AUTH_MODE=supabase` → Redeploy.

## ທົດສອບແລ້ວ

- `npm run build:cloudflare` ແລ້ວແລ່ນໃນ runtime ຂອງ Cloudflare (`wrangler dev`): `/healthz` ໄດ້
  `supabaseConfigured: true` ໂດຍຄ່າມາຈາກ build ເທົ່ານັ້ນ; ໜ້າເວັບທັງໝົດ 200, ບໍ່ມີ error.
- `supabase/setup_fresh.sql`: ສ້າງຖານຂໍ້ມູນຫວ່າງຄົບ; test ສິດ (RLS) 70/70 ຜ່ານ.
- ຍັງບໍ່ໄດ້ deploy ຂຶ້ນ Cloudflare / Supabase ຈິງ (ຕ້ອງໃຊ້ບັນຊີຂອງທ່ານ).
