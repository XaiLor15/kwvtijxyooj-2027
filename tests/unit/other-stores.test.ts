// Leaders/elders partial updates, finance permissions, gallery uploads, news views.
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { calls, db, failNext, reset, rpcCalls, storageCalls } from "../mocks/supabase.ts";
import { setCurrentRole } from "@/lib/auth-state";
import { addElder, updateElder } from "@/lib/elders-store";
import { addImages } from "@/lib/gallery-store";
import { incrementNewsViews } from "@/lib/news-store";
import { addTransaction, updateTransaction } from "@/lib/treasury-store";

const file = (name: string, type: string, size = 1000) => ({ name, type, size }) as unknown as File;

describe("elders (person-store)", () => {
  beforeEach(() => reset());

  it("toggling active sends only that column, never phone/note/data", async () => {
    setCurrentRole("member");
    db.elders = [
      {
        id: 7,
        name: "E",
        phone: "020 2222",
        note: "secret",
        data: { email: "e@x" },
        display_order: 1,
        active: true,
      },
    ];
    assert.equal(await updateElder(7, { active: false }), true);
    assert.deepEqual(calls.filter((c) => c.op === "update").at(-1)?.row, { active: false });
  });

  it("changing an extra field rewrites `data` from the full record", async () => {
    setCurrentRole("member");
    db.elders = [
      { id: 7, name: "E", data: { email: "e@x", honors: "a" }, display_order: 1, active: true },
    ];
    assert.equal(await updateElder(7, { honors: "b" }), true);
    assert.deepEqual(calls.filter((c) => c.op === "update").at(-1)?.row, {
      data: { email: "e@x", honors: "b" },
    });
  });

  it("insert keeps position over the legacy `role` field", async () => {
    setCurrentRole("member");
    await addElder({ name: "N", position: "ປະທານ", role: "old" } as never);
    const row = calls.find((c) => c.op === "insert")?.row as Record<string, unknown>;
    assert.equal(row.position, "ປະທານ");
    assert.equal(row.person_type, "senior");
  });
});

describe("finance", () => {
  beforeEach(() => reset());
  it("members cannot add or edit transactions; admins can", async () => {
    setCurrentRole("member");
    assert.equal(await addTransaction({ direction: "income", amount: 1 }), null);
    assert.equal(await updateTransaction("x", { amount: 2 }), false);
    setCurrentRole("admin");
    assert.match((await addTransaction({ direction: "income", amount: 1 })) ?? "", /^TXN-/);
  });
});

describe("gallery uploads", () => {
  beforeEach(() => reset());
  it("uploads then records; removes the file if the row cannot be saved", async () => {
    setCurrentRole("member");
    assert.equal(await addImages(5, [file("a.jpg", "image/jpeg")]), 1);
    assert.match(storageCalls.at(-1)?.path ?? "", /^gallery\/5\//);
    failNext("insert");
    assert.equal(await addImages(5, [file("b.png", "image/png")]), 0);
    assert.equal(storageCalls.at(-1)?.op, "remove");
  });
  it("rejects wrong types / too-large files before uploading", async () => {
    setCurrentRole("member");
    assert.equal(
      await addImages(5, [file("c.pdf", "application/pdf"), file("d.jpg", "image/jpeg", 50e6)]),
      0,
    );
    assert.equal(storageCalls.length, 0);
  });
  it("visitors cannot upload", async () => {
    setCurrentRole("guest");
    assert.equal(await addImages(5, [file("e.jpg", "image/jpeg")]), 0);
  });
});

describe("news views", () => {
  it("counted once per session through the RPC", async () => {
    reset();
    await incrementNewsViews(2);
    await incrementNewsViews(2);
    assert.deepEqual(rpcCalls, [{ fn: "increment_news_views", args: { _news_id: 2 } }]);
  });
});
