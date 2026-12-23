import { describe, expect, it } from "vitest";
import {
  appendAccountRecord, queryAccountRecord,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

// 账号账本查询时钟真缺口: paid-term state derives from the
// caller's now against the whole ledger, so a now earlier
// than the last stored row (clock skew / stale caller) read
// future rows as already in effect — an upgrade recorded
// tomorrow showed active paid today, days_remaining counted
// from before registration. A clock before the ledger's
// last row must fail closed, never derive state from rows
// that have not happened yet at that instant.
function ledger(): AccountRecordEvent[] {
  let l: AccountRecordEvent[] = [];
  const add = (input: Parameters<typeof appendAccountRecord>[1]) => {
    const r = appendAccountRecord(l, input);
    if (!r.ok) throw new Error(r.reason);
    l = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-23T00:00:00Z", tier: "free" });
  add({ accountId: "u1", kind: "upgrade", at: "2026-12-23T01:00:00Z",
    tier: "medium", expiresAt: "2027-01-23T00:00:00Z" });
  return l;
}
const q = (input: object) =>
  queryAccountRecord(ledger(), { accountId: "u1", viewerId: "u1", ...input });

describe("account ledger query clock", () => {
  it("now before the last ledger row fails closed", () => {
    // Before registration, and between register and upgrade:
    // neither instant may read the upgrade as in effect.
    expect(q({ now: "2026-12-01T00:00:00Z" }))
      .toEqual({ ok: false, reason: "now_before_ledger" });
    expect(q({ now: "2026-12-23T00:30:00Z" }))
      .toEqual({ ok: false, reason: "now_before_ledger" });
  });
  it("now at or after the last row still derives state", () => {
    const at = q({ now: "2026-12-23T01:00:00Z" });
    expect(at.ok && at.summary.paid_term.state).toBe("active");
    const after = q({ now: "2026-12-24T00:00:00Z" });
    expect(after.ok && after.summary.paid_term.state).toBe("active");
    expect(after.ok && after.summary.paid_term.days_remaining).toBe(30);
  });
  it("no now stays honest unknown, price still null", () => {
    const r = q({});
    expect(r.ok && r.summary.paid_term.state).toBe("unknown");
    expect(r.ok && r.price).toBeNull();
    expect(r.ok && r.sellable).toBe(0);
  });
});
