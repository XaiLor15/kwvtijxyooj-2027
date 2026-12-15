-- Removes the demo rows inserted by the first migration, but ONLY rows that
-- still have their original demo values (a row someone edited is kept).
-- Run it in the Supabase SQL editor. Review the counts printed by the
-- RAISE NOTICE lines, then COMMIT (or ROLLBACK if anything looks wrong).

BEGIN;

-- Transactions (id + date + amount unchanged)
WITH gone AS (DELETE FROM public.transactions t USING (VALUES
  ('TXN-100001', '2026-01-10', 2000000),
  ('TXN-100002', '2026-02-05', 1500000),
  ('TXN-100003', '2026-03-12', 3000000),
  ('TXN-100004', '2026-04-20', 800000),
  ('TXN-100005', '2026-05-15', 5000000),
  ('TXN-100006', '2026-06-01', 4500000),
  ('TXN-100007', '2026-07-20', 2800000),
  ('TXN-100008', '2026-08-10', 2500000),
  ('TXN-100009', '2026-09-15', 1200000),
  ('TXN-100010', '2026-10-01', 4000000),
  ('TXN-100011', '2026-03-08', 1200000),
  ('TXN-100012', '2026-05-22', 800000),
  ('TXN-100013', '2026-07-30', 1800000),
  ('TXN-100014', '2026-09-02', 600000),
  ('TXN-100015', '2026-11-18', 3500000)
) AS demo(id, date, amount) WHERE t.id = demo.id AND t.date = demo.date AND t.amount = demo.amount RETURNING 1)
SELECT count(*) AS demo_transactions_deleted FROM gone;

-- News (id + title unchanged); comments and attached media go with them
WITH gone AS (DELETE FROM public.news n USING (VALUES
  (1, 'ເຊີນເຂົ້າຮ່ວມບຸນປີໃໝ່ຕະກູນ 2026'),
  (2, 'ສຳເລັດການມອບທຶນການສຶກສາ'),
  (3, 'ປະຊຸມຄະນະນຳໄຕມາດ 3')
) AS demo(id, title) WHERE n.id = demo.id AND n.title = demo.title RETURNING 1)
SELECT count(*) AS demo_news_deleted FROM gone;

-- Events (id + title unchanged); their gallery rows and participants go with them
WITH gone AS (DELETE FROM public.events e USING (VALUES
  (1, 'ບຸນປີໃໝ່ຕະກູນ 2026'),
  (2, 'ປະຊຸມຄະນະນຳ'),
  (3, 'ບຸນເຂົ້າພັນສາ'),
  (4, 'ງານສຶກສາລູກຫຼານ'),
  (5, 'ກິລາສາມັກຄີຕະກູນ')
) AS demo(id, title) WHERE e.id = demo.id AND e.title = demo.title RETURNING 1)
SELECT count(*) AS demo_events_deleted FROM gone;

-- Members (id + name + birthdate unchanged); their relations go with them
WITH gone AS (DELETE FROM public.members m USING (VALUES
  (1, 'ທ້າວ ບຸນມີ ແສງສະຫວັນ', '1947-03-12'),
  (2, 'ນາງ ບົວວັນ ແສງສະຫວັນ', '1950-07-04'),
  (3, 'ທ້າວ ສົມພອນ ແສງສະຫວັນ', '1973-01-22'),
  (4, 'ນາງ ສຸພາພອນ ແສງສະຫວັນ', '1976-05-30'),
  (5, 'ທ້າວ ຄຳເພັງ ແສງສະຫວັນ', '1978-09-15'),
  (6, 'ທ້າວ ນັນທະວົງ ແສງສະຫວັນ', '2001-06-10'),
  (7, 'ນາງ ມະນີຈັນ ແສງສະຫວັນ', '2004-02-18'),
  (8, 'ທ້າວ ສຸລິຍະ ແສງສະຫວັນ', '2007-11-02'),
  (9, 'ທ້າວ ສີວິໄລ ສຸວັນນະວົງ', '1943-04-08'),
  (10, 'ທ້າວ ວິໄລ ສຸວັນນະວົງ', '1970-08-19'),
  (11, 'ນາງ ບົວແກ້ວ ສຸວັນນະວົງ', '1975-12-12'),
  (12, 'ນາງ ດາວເງິນ ສຸວັນນະວົງ', '1997-03-25'),
  (13, 'ທ້າວ ໄກສອນ ສຸວັນນະວົງ', '2000-10-09'),
  (14, 'ນາງ ສະຫວັນ ສຸວັນນະວົງ', '2003-05-14'),
  (15, 'ທ້າວ ອານົງ ສຸວັນນະວົງ', '2020-01-30')
) AS demo(id, name, birthdate) WHERE m.id = demo.id AND m.name = demo.name AND m.birthdate = demo.birthdate RETURNING 1)
SELECT count(*) AS demo_members_deleted FROM gone;

-- Check the counts above, then run ONE of:
-- COMMIT;
-- ROLLBACK;
