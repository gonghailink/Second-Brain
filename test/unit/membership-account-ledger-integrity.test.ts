import { describe, expect, it } from "vitest";
import {
  appendAccountRecord, queryAccountRecord, verifyAccountLedger,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

function seed(): AccountRecordEvent[] {
  let ledger: AccountRecordEvent[] = [];
  const rows = [
    { kind: "register", at: "2026-12-23T00:00:00Z", tier: "free" },
    { kind: "order", at: "2026-12-23T01:00:00Z", orderRef: "o1" },
    { kind: "payment", at: "2026-12-23T01:01:00Z", orderRef: "o1" },
    { kind: "upgrade", at: "2026-12-23T01:02:00Z", tier: "medium", expiresAt: "2027-01-23T00:00:00Z" },
  ];
  for (const r of rows) {
    const out = appendAccountRecord(ledger, { accountId: "u1", ...r });
    if (!out.ok) throw new Error(out.reason);
    ledger = out.ledger;
  }
  return ledger;
}

describe("membership account ledger integrity", () => {
  it("intact ledger verifies and queries with integrity stamp", () => {
    const ledger = seed();
    expect(verifyAccountLedger(ledger, "u1")).toEqual(
      { ok: true, event_count: 4, last_seq: 4 });
    const r = queryAccountRecord(ledger, { accountId: "u1", viewerId: "u1" });
    expect(r.ok && r.integrity).toEqual({ ok: true, event_count: 4, last_seq: 4 });
    expect(r.ok && r.price).toBeNull();
  });

  it("seq gap (deleted payment) is broken, query fail-closed", () => {
    const ledger = seed().filter((e) => e.kind !== "payment");
    expect(verifyAccountLedger(ledger, "u1")).toEqual(
      { ok: false, reason: "seq_gap", at_seq: 4 });
    expect(queryAccountRecord(ledger, { accountId: "u1", viewerId: "u1" }))
      .toEqual({ ok: false, reason: "ledger_broken" });
  });

  it("duplicate seq and time going backwards are broken", () => {
    const dup = [...seed(), { ...seed()[3] }];
    expect(verifyAccountLedger(dup, "u1").ok).toBe(false);
    const back = seed().map((e, i) =>
      i === 3 ? { ...e, at: "2026-12-22T00:00:00Z" } : e);
    expect(verifyAccountLedger(back, "u1")).toEqual(
      { ok: false, reason: "time_goes_backwards", at_seq: 4 });
  });

  it("forged kind/tier in stored ledger is broken, other account ignored", () => {
    const forged = seed().map((e, i) =>
      i === 1 ? { ...e, kind: "hack" as never } : e);
    expect(verifyAccountLedger(forged, "u1").ok).toBe(false);
    const other: AccountRecordEvent = {
      seq: 1, account_id: "u2", kind: "register",
      at: "2026-12-23T00:00:00Z", tier: "free", detail_zh: "",
      order_ref: null, expires_at: null,
    };
    expect(verifyAccountLedger([...seed(), other], "u1").ok).toBe(true);
    expect(verifyAccountLedger([], "u1")).toEqual(
      { ok: true, event_count: 0, last_seq: 0 });
  });
});
