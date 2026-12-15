// Member edits must never overwrite private columns that were not changed.
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { calls, db, failNext, reset } from "../mocks/supabase.ts";
import { setCurrentRole } from "@/lib/auth-state";
import {
  MEMBERS,
  __setMembersForTest,
  deleteMember,
  getMotherId,
  updateMember,
} from "@/lib/members-data";
import type { Member } from "@/lib/models";

const base = (over: Partial<Member>): Member => ({
  id: 1,
  name: "A",
  nickname: "",
  gender: "M",
  age: 0,
  gen: 1,
  role: "ສະມາຊິກ",
  branch: "ກຸ່ມ 1",
  village: "-",
  district: "-",
  province: "-",
  address: "",
  status: "alive",
  phone: "-",
  photo: null,
  children: [],
  spouse: [],
  parents: [],
  ...over,
});
const updates = (t: string) =>
  calls.filter((c) => c.table === t && c.op === "update").map((c) => c.row);

describe("members store", () => {
  beforeEach(() => {
    reset();
    db.members = [
      {
        id: 1,
        name: "A",
        phone: "020 1111",
        address: "x",
        birthdate: "1950-01-01",
        gender: "M",
        gen: 1,
      },
    ];
    db.member_relations = [
      { member_id: 1, related_id: 4, relation_type: "child" },
      { member_id: 1, related_id: 2, relation_type: "spouse" },
    ];
  });

  it("visitors cannot edit (no request is sent)", async () => {
    setCurrentRole("guest");
    __setMembersForTest([base({})], false);
    assert.equal(await updateMember(1, { name: "X" }), null);
    assert.equal(calls.length, 0);
  });

  it("after login, reloads full rows and sends only the changed column", async () => {
    setCurrentRole("member");
    __setMembersForTest([base({})], false); // rows loaded as a visitor: phone unknown ("-")
    // The edit form sends everything back, incl. empty birthdate and "-" phone.
    const saved = await updateMember(1, {
      name: "B",
      phone: "020 1111",
      birthdate: "1950-01-01",
      address: "x",
    });
    assert.ok(saved);
    assert.deepEqual(updates("members").at(-1), { name: "B" });
    assert.equal(MEMBERS[0].phone, "020 1111");
  });

  it("rolls back when the database refuses", async () => {
    setCurrentRole("member");
    __setMembersForTest([base({ name: "B", phone: "020 1111" })], true);
    failNext("update");
    assert.equal(await updateMember(1, { name: "C" }), null);
    assert.equal(MEMBERS[0].name, "B");
  });

  it("mother and spouses are written to member_relations", async () => {
    setCurrentRole("member");
    __setMembersForTest([base({ spouse: [2] })], true);
    await updateMember(1, { mother: 3, spouses: [] });
    const upserts = calls.filter((c) => c.op === "upsert").map((c) => c.row);
    assert.deepEqual(upserts, [{ member_id: 3, related_id: 1, relation_type: "child" }]);
    assert.equal(
      calls.filter((c) => c.table === "member_relations" && c.op === "delete").length,
      1,
    );
    assert.equal(getMotherId({ parent: 1, parents: [1, 3] }), 3);
  });

  it("only admins can delete members", async () => {
    setCurrentRole("member");
    __setMembersForTest([base({})], true);
    assert.equal(await deleteMember(1), false);
    setCurrentRole("admin");
    assert.ok(await deleteMember(1));
    assert.equal(MEMBERS.length, 0);
  });
});
