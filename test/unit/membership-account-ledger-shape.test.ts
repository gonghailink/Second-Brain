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

describe("membership account ledger shape integrity", () => {
  it("ghost key or non-string detail/order_ref in stored row is broken", () => {
    const ghost = seed().map((e, i) =>
      i === 2 ? ({ ...e, hacked: true } as never) : e);
    expect(verifyAccountLedger(ghost, "u1")).toEqual(
      { ok: false, reason: "bad_shape", at_seq: 3 });
    const badDetail = seed().map((e, i) =>
      i === 1 ? { ...e, detail_zh: 42 as never } : e);
    expect(verifyAccountLedger(badDetail, "u1").ok).toBe(false);
    const badRef = seed().map((e, i) =>
      i === 1 ? { ...e, order_ref: 42 as never } : e);
    expect(verifyAccountLedger(badRef, "u1").ok).toBe(false);
    expect(queryAccountRecord(ghost, { accountId: "u1", viewerId: "u1" }))
      .toEqual({ ok: false, reason: "ledger_broken" });
  });

  it("stored rows out of seq order are broken, interleaved accounts fine", () => {
    const s = seed();
    const reordered = [s[0], s[2], s[1], s[3]];
    expect(verifyAccountLedger(reordered, "u1").ok).toBe(false);
    const other: AccountRecordEvent = {
      seq: 1, account_id: "u2", kind: "register",
      at: "2026-12-23T00:30:00Z", tier: "free", detail_zh: "",
      order_ref: null, expires_at: null,
    };
    const interleaved = [s[0], other, s[1], s[2], s[3]];
    expect(verifyAccountLedger(interleaved, "u1")).toEqual(
      { ok: true, event_count: 4, last_seq: 4 });
  });

  it("register must be first and only once", () => {
    const noRegister = seed().slice(1).map((e, i) => ({ ...e, seq: i + 1 }));
    expect(verifyAccountLedger(noRegister, "u1")).toEqual(
      { ok: false, reason: "register_not_first", at_seq: 1 });
    const twice = [...seed(), { ...seed()[0], seq: 5, at: "2026-12-24T00:00:00Z" }];
    expect(verifyAccountLedger(twice, "u1")).toEqual(
      { ok: false, reason: "duplicate_register", at_seq: 5 });
  });

  it("append onto a broken ledger is refused, intact append still works", () => {
    const broken = seed().filter((e) => e.kind !== "payment");
    expect(appendAccountRecord(broken, {
      accountId: "u1", kind: "renew", at: "2027-01-20T00:00:00Z",
    })).toEqual({ ok: false, reason: "ledger_broken" });
    const ok = appendAccountRecord(seed(), {
      accountId: "u1", kind: "renew", at: "2027-01-20T00:00:00Z",
      expiresAt: "2027-02-23T00:00:00Z",
    });
    expect(ok.ok && ok.event.seq).toBe(5);
    expect(ok.ok && ok.ledger.length).toBe(5);
  });
});
