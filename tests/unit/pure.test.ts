// Pure helpers: no database, no React.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canCreate, canDelete, canEdit } from "@/lib/access";
import { toCsv } from "@/lib/csv";
import { changedFields } from "@/lib/diff";
import { getEventStatus } from "@/lib/events-data";
import {
  activityParticipantStats,
  memberDonationForEvent,
  paymentStatus,
} from "@/lib/fund-finance";
import { newId } from "@/lib/ids";
import { buildNotifications, daysUntilBirthday } from "@/lib/notifications";
import { readSource } from "@/lib/public-read";
import { matchesSearchTokens, searchList, searchScore } from "@/lib/search";
import { ageFromBirthdate } from "@/lib/utils";

describe("permissions (must match RLS)", () => {
  it("visitors and pending users cannot write", () => {
    for (const role of ["guest", "pending"] as const) {
      assert.equal(canCreate(role, "members"), false);
      assert.equal(canEdit(role, "news"), false);
    }
  });
  it("members write clan content but not finance; cannot delete members", () => {
    assert.equal(canCreate("member", "members"), true);
    assert.equal(canDelete("member", "members"), false);
    assert.equal(canCreate("member", "finance"), false);
    assert.equal(canEdit("member", "fund"), false);
  });
  it("admins can do everything", () => {
    assert.equal(canDelete("admin", "members"), true);
    assert.equal(canCreate("admin", "finance"), true);
  });
});

describe("readSource", () => {
  it("never selects private columns for visitors or pending users", () => {
    assert.deepEqual(readSource("members", "member"), {
      from: "members",
      columns: "*",
      full: true,
    });
    assert.equal(readSource("members", "guest").columns.includes("phone"), false);
    assert.equal(readSource("members", "pending").from, "members_public");
  });
});

describe("changedFields", () => {
  it("treats null / undefined / empty string as equal", () => {
    const before = { id: 1, name: "A", phone: "-", birthdate: undefined, parent: 3 };
    const after = { ...before, name: "B", birthdate: "" };
    assert.deepEqual(changedFields(before, after, ["id"]), { name: "B" });
  });
  it("detects cleared values and array changes", () => {
    assert.deepEqual(changedFields({ parent: 3 }, { parent: undefined }), { parent: undefined });
    assert.deepEqual(changedFields({ tags: ["a"] }, { tags: ["b"] }), { tags: ["b"] });
  });
});

describe("newId", () => {
  it("is unique and well formed", () => {
    const ids = new Set(Array.from({ length: 50_000 }, () => newId("TXN")));
    assert.equal(ids.size, 50_000);
    assert.match([...ids][0], /^TXN-\d{8}-[0-9A-Z]{10}$/);
  });
});

describe("toCsv", () => {
  it("quotes cells and neutralises spreadsheet formulas", () => {
    const csv = toCsv([{ a: '=HYPERLINK("x")', b: 'say "hi"', c: -5 }]);
    assert.equal(csv, '"a","b","c"\r\n"\'=HYPERLINK(""x"")","say ""hi""","-5"');
  });
});

describe("fund rules", () => {
  const member = { id: 1, name: "A" };
  const ev = { id: 9, date: "2026-11-01", expectedPerMember: 100_000 };
  const tx = [
    {
      id: "a",
      eventId: 9,
      memberId: 1,
      direction: "income" as const,
      amount: 40_000,
      date: "2026-10-01",
      contributor: "",
    },
    {
      id: "b",
      eventId: 9,
      memberId: 1,
      direction: "income" as const,
      amount: 30_000,
      date: "2026-10-05",
      contributor: "",
    },
    {
      id: "c",
      eventId: 9,
      memberId: 1,
      direction: "expense" as const,
      amount: 99_999,
      date: "2026-10-06",
      contributor: "",
    },
  ];
  it("sums installments", () => {
    const d = memberDonationForEvent(tx, member, 9);
    assert.equal(d?.amount, 70_000);
    assert.equal(d?.count, 2);
  });
  it("partial / paid / pending / overdue / none", () => {
    const today = Date.parse("2026-11-09T12:00:00Z");
    assert.equal(paymentStatus({ event: ev, donation: { amount: 70_000 }, today }), "partial");
    assert.equal(paymentStatus({ event: ev, donation: { amount: 100_000 }, today }), "paid");
    assert.equal(paymentStatus({ event: ev, donation: null, today }), "overdue");
    assert.equal(
      paymentStatus({ event: ev, donation: null, today: Date.parse("2026-11-01T12:00:00Z") }),
      "pending",
    );
    assert.equal(paymentStatus({ event: ev, donation: null, joinedAt: "2026-11-05" }), "none");
  });
  it("activity stats", () => {
    const s = activityParticipantStats({
      event: ev,
      activeFundMembers: [{ memberId: 1, joinedAt: "" }],
      membersById: new Map([[1, member]]),
      transactions: tx,
    });
    assert.equal(s.collected, 70_000);
    assert.equal(s.partial, 1);
  });
});

describe("dates", () => {
  const today = new Date(2026, 10, 9);
  it("age counts a birthday only once it has passed", () => {
    assert.equal(ageFromBirthdate("1950-11-10", today), 75);
    assert.equal(ageFromBirthdate("1950-11-09", today), 76);
    assert.equal(ageFromBirthdate("", today), null);
  });
  it("event status uses the end time", () => {
    const ev = { date: "2026-11-09", time: "08:00 – 16:00" };
    assert.equal(getEventStatus(ev, new Date(2026, 10, 9, 15, 59)), "upcoming");
    assert.equal(getEventStatus(ev, new Date(2026, 10, 9, 16, 1)), "past");
  });
  it("notifications: birthdays, events, finance only for members", () => {
    assert.equal(daysUntilBirthday("2000-02-29", new Date(2027, 1, 27)), 1);
    const notes = buildNotifications(
      {
        members: [
          { id: 1, name: "Soon", birthdate: "1990-11-12" },
          { id: 2, name: "Dead", birthdate: "1990-11-10", status: "deceased" },
        ],
        events: [{ id: 5, title: "Party", date: "2026-11-11" }],
        transactions: [{ id: "t", date: "2026-11-08", direction: "income", amount: 1 }],
        canSeeFinance: false,
      },
      today,
    );
    assert.deepEqual(
      notes.map((n) => n.key),
      ["bd-1", "ev-5"],
    );
  });
});

describe("birth order (added first = elder)", () => {
  // Father 1: children added as ids 3, 5, 9 (lower id = added earlier = elder).
  const all = [
    { id: 1, parent: undefined, gender: "M" as const },
    { id: 3, parent: 1, gender: "M" as const },
    { id: 5, parent: 1, gender: "F" as const },
    { id: 9, parent: 1, gender: "M" as const },
    { id: 7, parent: 2, gender: "M" as const },
  ];
  it("numbers children by the order they were added", async () => {
    const { childrenInOrder, birthOrder } = await import("@/lib/birth-order");
    assert.deepEqual(
      childrenInOrder(1, all).map((m) => m.id),
      [3, 5, 9],
    );
    assert.deepEqual(birthOrder(all[2], all), { position: 2, total: 3 });
    assert.equal(birthOrder(all[0], all), null);
  });
  it("splits older and younger siblings with their numbers", async () => {
    const { splitSiblings, siblingWord } = await import("@/lib/birth-order");
    const { older, younger } = splitSiblings(all[2], all); // id 5, the 2nd child
    assert.deepEqual(
      older.map((s) => [s.member.id, s.birth, s.rank]),
      [[3, 1, 1]],
    );
    assert.deepEqual(
      younger.map((s) => [s.member.id, s.birth, s.rank]),
      [[9, 3, 1]],
    );
    assert.equal(siblingWord(all[1], true), "ອ້າຍ");
    assert.equal(siblingWord(all[2], true), "ເອື້ອຍ");
    assert.equal(siblingWord(all[3], false), "ນ້ອງຊາຍ");
  });
  it("a newly added child becomes the youngest", async () => {
    const { birthOrder } = await import("@/lib/birth-order");
    const added = { id: 12, parent: 1, gender: "F" as const };
    assert.deepEqual(birthOrder(added, [...all, added]), { position: 4, total: 4 });
  });
});

describe("DATABASE_URL parsing (passwords copied as-is)", () => {
  it("accepts special characters in the password without URL-encoding", async () => {
    const { parseDbUrl } = await import("../../scripts/lib/db-url.mjs");
    const c = parseDbUrl(
      "postgresql://postgres.abcdxyz:p%ss@w/rd#?x@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres",
    );
    assert.equal(c.username, "postgres.abcdxyz");
    assert.equal(c.password, "p%ss@w/rd#?x");
    assert.equal(c.host, "aws-0-ap-southeast-1.pooler.supabase.com");
    assert.equal(c.port, 5432);
    assert.equal(c.database, "postgres");
  });
  it("decodes an already URL-encoded password", async () => {
    const { parseDbUrl } = await import("../../scripts/lib/db-url.mjs");
    assert.equal(parseDbUrl("postgres://u:a%40b@h:6543/db?sslmode=require").password, "a@b");
  });
  it("explains a leftover [YOUR-PASSWORD] placeholder", async () => {
    const { parseDbUrl } = await import("../../scripts/lib/db-url.mjs");
    assert.throws(
      () =>
        parseDbUrl("postgresql://postgres.x:[YOUR-PASSWORD]@h.pooler.supabase.com:5432/postgres"),
      /placeholder/,
    );
    assert.throws(() => parseDbUrl("https://example.com"), /not a postgres connection string/);
  });
});

describe("search", () => {
  it("ignores case, spaces, punctuation and word order", () => {
    assert.ok(matchesSearchTokens("  zeb   NKAJ ", "Nkaj Zeb"));
    assert.ok(matchesSearchTokens("nkaj-zeb", "Nkaj Zeb"));
    assert.ok(!matchesSearchTokens("nkaj vam", "Nkaj Zeb"));
  });
  it("forgives Hmong tone letters and Lao marks", () => {
    assert.ok(matchesSearchTokens("nkag", "Nkaj Zeb"));
    assert.ok(matchesSearchTokens("txoo kua", "Txoos Kuam"));
    assert.ok(matchesSearchTokens("ສມ", "ສົມ"));
  });
  it("matches member codes with or without zeros, and Lao digits", () => {
    assert.ok(matchesSearchTokens("m12", "x", "m0012"));
    assert.ok(matchesSearchTokens("M0012", "x", "m0012"));
    assert.ok(matchesSearchTokens("໑໒", "x", "12"));
  });
  it("ranks name matches first", () => {
    const rows = [
      { name: "Vam Yob", village: "Nkaj" },
      { name: "Tsav Nkaj" },
      { name: "Nkaj Zeb" },
      { name: "Nkaj" },
    ];
    const out = searchList(rows, "nkaj", (r) => [r.name, r.village]).map((r) => r.name);
    assert.deepEqual(out, ["Nkaj", "Nkaj Zeb", "Tsav Nkaj", "Vam Yob"]);
    assert.ok(searchScore("nkaj", "Nkaj") > searchScore("nkag", "Nkaj"));
  });
});
