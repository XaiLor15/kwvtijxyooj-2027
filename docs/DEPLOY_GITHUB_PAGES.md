# ຄູ່ມືລະອຽດ: ເອົາເວັບຂຶ້ນ GitHub Pages + Supabase (ຟຣີ)

ເມື່ອສຳເລັດ ເວັບຈະຢູ່ທີ່ **`https://xailor15.github.io/kwvtijxyooj-2026/`**

ໃຊ້ເວລາປະມານ 20–30 ນາທີ. ເຮັດຕາມລຳດັບ: **ພາກ A (Supabase) → ພາກ B (GitHub) → ພາກ C (Deploy) → ພາກ D (admin)**.

ກຽມ: ຄອມພິວເຕີ + browser, ບັນຊີ GitHub ທີ່ເປັນເຈົ້າຂອງ repo `XaiLor15/kwvtijxyooj-2026`, ແລະ notepad ໄວ້ຈົດ 4 ຢ່າງ:

| ຈົດ                  | ໄດ້ຈາກ      | ຕົວຢ່າງ                                                                                      |
| ------------------- | ---------- | ------------------------------------------------------------------------------------------ |
| ① ລະຫັດຜ່ານຖານຂໍ້ມູນ     | ພາກ A ຂັ້ນ 3 | `Kt7xQ2mPz9wLr4Vb`                                                                         |
| ② Project URL       | ພາກ A ຂັ້ນ 5 | `https://abcdxyz.supabase.co`                                                              |
| ③ Publishable key   | ພາກ A ຂັ້ນ 5 | `sb_publishable_...` ຫຼື `eyJhbGci...`                                                       |
| ④ Connection string | ພາກ A ຂັ້ນ 6 | `postgresql://postgres.abcdxyz:...@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres` |

> ❗ ① ແລະ ④ ເປັນຄວາມລັບ — ຫ້າມສົ່ງໃນແຊັດ, ຫ້າມໃສ່ໃນໂຄດ. ② ແລະ ③ ເປັນຄ່າສາທາລະນະ.

---

## ພາກ A — Supabase (ຖານຂໍ້ມູນ)

**ຂັ້ນ 1. ສ້າງບັນຊີ**

1. ເປີດ <https://supabase.com> → ກົດ **Start your project** (ຫຼື **Sign in**).
2. ກົດ **Continue with GitHub** → ອະນຸຍາດ (Authorize). ງ່າຍທີ່ສຸດ ເພາະບໍ່ຕ້ອງສ້າງລະຫັດໃໝ່.

**ຂັ້ນ 2. ສ້າງ Organization** (ຖ້າຖາມ)

- Name: ເຊັ່ນ `Kwv Tij` · Type: **Personal** · Plan: **Free** → **Create organization**.

**ຂັ້ນ 3. ສ້າງ Project**

1. ກົດ **New project**.
2. ໃສ່:
   - **Project name:** `kwvtijxyooj`
   - **Database Password:** ກົດ **Generate a password** → ກົດ **Copy** → ວາງໃນ notepad ເປັນ **①**.
     (ຖ້າຕັ້ງເອງ: ໃຊ້ແຕ່ຕົວອັກສອນ ແລະ ຕົວເລກ — ຫຼີກ `@ # / : ? %` ເພາະຈະເຮັດໃຫ້ connection string ໃຊ້ບໍ່ໄດ້.)
   - **Region:** **Southeast Asia (Singapore)**
3. ກົດ **Create new project** → ລໍຖ້າ 1–3 ນາທີ ຈົນໜ້າ dashboard ຂຶ້ນ.

**ຂັ້ນ 4. ປິດການຢືນຢັນອີເມວ (ແນະນຳສຳລັບເລີ່ມຕົ້ນ)**

- ເມນູຊ້າຍ **Authentication** → **Sign In / Providers** (ຫຼື **Providers → Email**) →
  ປິດ **Confirm email** → **Save**.
  (ຖ້າເປີດໄວ້ ຄົນສະໝັກຕ້ອງກົດລິ້ງໃນອີເມວກ່ອນ ຈຶ່ງເຂົ້າໄດ້ — ອີເມວຟຣີຂອງ Supabase ສົ່ງໄດ້ໜ້ອຍ/ຊົ່ວໂມງ.)

**ຂັ້ນ 5. ຈົດ URL ແລະ key**

1. ກົດປຸ່ມ **Connect** ດ້ານເທິງ (ຫຼື ⚙️ **Project Settings → API Keys**).
2. ຈົດ:
   - **Project URL** `https://xxxx.supabase.co` → **②** (ຢູ່ Project Settings → **Data API** ຫຼື ໃນໜ້າ Connect → App Frameworks)
   - **Publishable key** (`sb_publishable_...`) → **③**.
     ຖ້າບໍ່ມີ ໃຊ້ **anon public** (ແຖບ **Legacy API Keys**, ຂຶ້ນຕົ້ນ `eyJ...`).
   - ❌ **ບໍ່ເອົາ** `secret` / `service_role` key.

**ຂັ້ນ 6. ຈົດ Connection string (ໃຫ້ GitHub ສ້າງຕາຕະລາງໃຫ້ອັດຕະໂນມັດ)**

1. ກົດ **Connect** → ແຖບ **Connection String**.
2. ເລືອກ **Session pooler** (ບໍ່ແມ່ນ Direct connection — ອັນນັ້ນ GitHub ເຊື່ອມບໍ່ໄດ້).
3. ສຳເນົາ URI ເຊັ່ນ
   `postgresql://postgres.abcdxyz:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres`
4. ປ່ຽນ `[YOUR-PASSWORD]` (ລວມທັງວົງເລັບ `[ ]`) ເປັນລະຫັດ **①** → ຈົດເປັນ **④**.

**ຂັ້ນ 7. ຕັ້ງທີ່ຢູ່ເວັບສຳລັບ login**

1. **Authentication → URL Configuration**.
2. **Site URL:** `https://xailor15.github.io/kwvtijxyooj-2026/` → **Save**.
3. **Redirect URLs → Add URL:** `https://xailor15.github.io/kwvtijxyooj-2026/**` → **Save URLs**.

> ບໍ່ຕ້ອງສ້າງຕາຕະລາງດ້ວຍມື — GitHub ຈະເຮັດໃຫ້ໃນພາກ C ໂດຍໃຊ້ **④**.
> (ທາງເລືອກ: ຖ້າບໍ່ຢາກໃສ່ ④, ເປີດ **SQL Editor → New query** ວາງເນື້ອໃນ `supabase/setup_fresh.sql` ທັງໝົດ → **Run** ຄັ້ງດຽວ.)

---

## ພາກ B — GitHub (ການຕັ້ງຄ່າ repo)

ເປີດ <https://github.com/XaiLor15/kwvtijxyooj-2026> (login ດ້ວຍບັນຊີເຈົ້າຂອງ repo).

**ຂັ້ນ 8. ເປີດ GitHub Pages**

1. ແຖບ **Settings** (ດ້ານເທິງ, ໄອຄອນ ⚙️).
2. ເມນູຊ້າຍ ໝວດ _Code and automation_ → **Pages**.
3. **Build and deployment → Source:** ເລືອກ **GitHub Actions** (ບໍ່ແມ່ນ "Deploy from a branch").
   ບໍ່ຕ້ອງກົດຫຍັງຕື່ມ — ບັນທຶກເອງ.

**ຂັ້ນ 9. ໃສ່ຄ່າສາທາລະນະ (Variables)**

1. **Settings** → ເມນູຊ້າຍ **Secrets and variables** → **Actions**.
2. ກົດແຖບ **Variables** → **New repository variable**:
   - Name: `VITE_SUPABASE_URL` · Value: **②** → **Add variable**
3. **New repository variable** ອີກເທື່ອ:
   - Name: `VITE_SUPABASE_PUBLISHABLE_KEY` · Value: **③** → **Add variable**

   ກວດ: ຊື່ຕ້ອງຖືກທຸກຕົວອັກສອນ, ບໍ່ມີຍະຫວ່າງ, ຄ່າບໍ່ມີເຄື່ອງໝາຍ `"`.

**ຂັ້ນ 10. ໃສ່ຄ່າລັບ (Secret)**

1. ໜ້າດຽວກັນ → ແຖບ **Secrets** → **New repository secret**:
   - Name: `DATABASE_URL` · Secret: **④** → **Add secret**
2. ຫຼັງບັນທຶກ GitHub ຈະບໍ່ສະແດງຄ່າອີກ (ປົກກະຕິ).

---

## ພາກ C — Deploy

**ຂັ້ນ 11. ແລ່ນ**

1. ແຖບ **Actions** (ດ້ານເທິງ).
   ຖ້າມີຂໍ້ຄວາມ "Workflows aren't being run…" → ກົດ **I understand my workflows, go ahead and enable them**.
2. ເມນູຊ້າຍ → **Deploy to GitHub Pages**.
3. ຂວາມື → **Run workflow** → Branch: `main` → ກົດປຸ່ມຂຽວ **Run workflow**.
4. ໂຫຼດໜ້າໃໝ່ → ຈະເຫັນລາຍການໃໝ່ (ວົງສີເຫຼືອງ = ກຳລັງແລ່ນ). ລໍຖ້າ 2–4 ນາທີ.

**ຂັ້ນ 12. ກວດຜົນ**

- ✅ ເຄື່ອງໝາຍສີຂຽວ → ກົດເຂົ້າ → ກ່ອງ **deploy** ຈະມີລິ້ງ `https://xailor15.github.io/kwvtijxyooj-2026/` → ເປີດເວັບໄດ້.
- ❌ ສີແດງ → ກົດເຂົ້າ → ກົດ **build** → ເບິ່ງຂັ້ນທີ່ມີ ❌ (ຕາຕະລາງແກ້ໄຂ ລຸ່ມສຸດ).

> ໃນ log ຂັ້ນ **Update database** ຄັ້ງທຳອິດ ຈະເຫັນ `[db-migrate] 15 pending … done.` = ສ້າງຕາຕະລາງແລ້ວ.
> ຄັ້ງຕໍ່ໄປ = `up to date`.

---

## ພາກ D — ຕັ້ງ admin ຄົນທຳອິດ

**ຂັ້ນ 13. ສະໝັກບັນຊີ**

1. ເປີດເວັບ → ກົດ **ເຂົ້າລະບົບສະມາຊິກ** (ມຸມຂວາເທິງ) → **ຍັງບໍ່ມີບັນຊີ? ສະໝັກໃໝ່**.
2. ໃສ່ອີເມວ + ລະຫັດຜ່ານ (ຢ່າງໜ້ອຍ 6 ຕົວ) → ສະໝັກ.
   (ຖ້າເປີດ Confirm email ໄວ້ໃນຂັ້ນ 4 → ກົດລິ້ງໃນອີເມວກ່ອນ.)

**ຂັ້ນ 14. ໃຫ້ສິດ admin**

1. Supabase → ເມນູຊ້າຍ **SQL Editor** → **New query**.
2. ວາງ SQL ນີ້ — ປ່ຽນ `you@example.com` ເປັນອີເມວທີ່ສະໝັກໃນຂັ້ນ 13 (2 ບ່ອນ):

```sql
DELETE FROM public.user_roles
WHERE user_id = (SELECT id FROM auth.users WHERE email = 'you@example.com');
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin' FROM auth.users WHERE email = 'you@example.com';
```

3. ກົດ **Run** (ຫຼື Ctrl+Enter) → ຂຶ້ນ `Success` = ສຳເລັດ.
   ຖ້າ Supabase ຖາມ "destructive operation" → ກົດ **Run this query** (ລຶບແຕ່ສິດເກົ່າຂອງບັນຊີນີ້).
4. ກັບໄປເວັບ → **ອອກຈາກລະບົບ** → ເຂົ້າລະບົບໃໝ່ → ຕອນນີ້ເປັນ **admin**:
   ເພີ່ມສະມາຊິກ, ກິດຈະກຳ, ຂ່າວ, ການເງິນ ແລະ ອະນຸມັດຄົນອື່ນທີ່ໜ້າ **ຈັດການຜູ້ໃຊ້** (`/admin`) ໄດ້.

🎉 ສຳເລັດ.

---

## ແກ້ໄຂບັນຫາ

| ອາການ                                                                          | ສາເຫດ / ວິທີແກ້                                                           |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| Actions ຂັ້ນ **Check settings** ❌ "Set VITE_SUPABASE_URL…"                      | ຍັງບໍ່ໄດ້ໃສ່ Variables (ຂັ້ນ 9) ຫຼື ສະກົດຊື່ຜິດ. ແກ້ແລ້ວ **Re-run jobs**              |
| **Update database** ❌ `password authentication failed`                        | ລະຫັດໃນ ④ ຜິດ, ຫຼື ລືມລຶບ `[ ]` → ແກ້ Secret `DATABASE_URL` (ຂັ້ນ 10)           |
| **Update database** ❌ `ENETUNREACH` / `connect` timeout                       | ໃຊ້ Direct connection → ປ່ຽນເປັນ **Session pooler** (ຂັ້ນ 6)                |
| **Update database** ❌ `already has the app's tables but no migration history` | ເຄີຍສ້າງຕາຕະລາງດ້ວຍວິທີອື່ນ. ໃຊ້ `setup_fresh.sql` ລຸ້ນໃໝ່, ຫຼື ຖາມຜູ້ພັດທະນາ          |
| **deploy** ❌ "Pages not enabled" / 404                                        | ຂັ້ນ 8 ຍັງບໍ່ໄດ້ເລືອກ **GitHub Actions**                                      |
| ເວັບຂຶ້ນ "ບໍ່ສາມາດໂຫຼດໜ້ານີ້ໄດ້"                                                         | ② ຫຼື ③ ຜິດ → ແກ້ Variables → Actions → **Run workflow** ໃໝ່                |
| ເວັບເປີດໄດ້ ແຕ່ຂໍ້ມູນບໍ່ຂຶ້ນ / ບໍ່ມີຕາຕະລາງ                                                  | ບໍ່ໄດ້ໃສ່ ④ ແລະ ບໍ່ໄດ້ແລ່ນ `setup_fresh.sql` → ເຮັດອັນໃດອັນໜຶ່ງ                     |
| ສະໝັກແລ້ວເຂົ້າບໍ່ໄດ້ "Email not confirmed"                                            | ກົດລິ້ງໃນອີເມວ ຫຼື ປິດ Confirm email (ຂັ້ນ 4)                                   |
| ລິ້ງໃນອີເມວພາໄປ `localhost`                                                       | Site URL (ຂັ້ນ 7) ຍັງບໍ່ໄດ້ຕັ້ງ                                                |
| ໜ້າ admin ຍັງບໍ່ເຫັນ                                                                | ຂັ້ນ 14: ອີເມວໃນ SQL ບໍ່ກົງ, ຫຼື ຍັງບໍ່ໄດ້ອອກ-ເຂົ້າລະບົບໃໝ່                            |
| ຫຼາຍມື້ຕໍ່ມາ ເວັບບໍ່ມີຂໍ້ມູນ                                                               | Supabase ຟຣີຢຸດຊົ່ວຄາວ (ບໍ່ມີຄົນໃຊ້ ~1 ອາທິດ) → dashboard ກົດ **Restore project** |

## ຫຼັງຈາກນີ້

- **ອັບເດດເວັບ:** push ຂຶ້ນ `main` → ເວັບໃໝ່ພາຍໃນ ~3 ນາທີ (ບໍ່ຕ້ອງເຮັດຫຍັງເພີ່ມ).
- **ປ່ຽນຖານຂໍ້ມູນ:** ເພີ່ມໄຟລ໌ໃນ `supabase/migrations/` → push → ແລ່ນໃຫ້ເອງ.
- **Google login (ທາງເລືອກ):** ເປີດ Google ໃນ Supabase → Authentication → Providers, ແລ້ວເພີ່ມ Variable
  `VITE_AUTH_MODE` = `supabase` → Run workflow ໃໝ່.
- **ທົດລອງໃນເຄື່ອງ:** `BASE_PATH=/kwvtijxyooj-2026/ npm run build:pages` → ໄຟລ໌ຢູ່ `dist/client`.
