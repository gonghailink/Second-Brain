import { describe, expect, it } from "vitest";
import {
  appendAccountRecord, queryAccountRecord,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

// 账号账本查看者身份真缺口: owner access pins viewerId to
// the account, but admin audit only checked the boolean —
// a missing/malformed viewerId with viewerIsAdmin=true read
// the full record anonymously, and the result never named
// who looked. An audit face must name an identifiable
// viewer (same id shape as accounts) or fail closed.
function ledger(): AccountRecordEvent[] {
  let l: AccountRecordEvent[] = [];
  const add = (input: Parameters<typeof appendAccountRecord>[1]) => {
    const r = appendAccountRecord(l, input);
    if (!r.ok) throw new Error(r.reason);
    l = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-23T00:00:00Z", tier: "free" });
  return l;
}

describe("account ledger viewer identity", () => {
  it("anonymous or malformed admin viewer fails closed", () => {
    for (const viewerId of [undefined, null, "", " boss", "boss ",
        "bo ss", "boss\n", 42, {}, "a".repeat(65)])
      expect(queryAccountRecord(ledger(),
        { accountId: "u1", viewerId, viewerIsAdmin: true }))
        .toEqual({ ok: false, reason: "unknown_viewer" });
  });
  it("named admin audit passes and names the viewer", () => {
    const r = queryAccountRecord(ledger(),
      { accountId: "u1", viewerId: "boss", viewerIsAdmin: true });
    expect(r.ok && r.viewer_role).toBe("admin_audit");
    expect(r.ok && r.viewer_id).toBe("boss");
    expect(r.ok && r.price).toBeNull();
    expect(r.ok && r.sellable).toBe(0);
  });
  it("owner still reads own record, named as viewer", () => {
    const r = queryAccountRecord(ledger(),
      { accountId: "u1", viewerId: "u1" });
    expect(r.ok && r.viewer_role).toBe("owner");
    expect(r.ok && r.viewer_id).toBe("u1");
    // A well-shaped stranger without admin stays forbidden.
    expect(queryAccountRecord(ledger(),
      { accountId: "u1", viewerId: "u2" }))
      .toEqual({ ok: false, reason: "forbidden" });
  });
});
