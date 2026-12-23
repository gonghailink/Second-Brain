import { describe, expect, it } from "vitest";
import {
  appendAccountRecord, verifyAccountLedger,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

function seed(): AccountRecordEvent[] {
  const out = appendAccountRecord([], {
    accountId: "u1", kind: "register",
    at: "2026-12-23T00:00:00Z", tier: "free" });
  if (!out.ok) throw new Error(out.reason);
  return out.ledger;
}

describe("membership account ledger event time strict", () => {
  it("loose/impossible event times are refused, never stored", () => {
    for (const at of ["2027-02-31T00:00:00Z", "2026-12-23",
      "2026-12-23T01:00:00", "Dec 23 2026", "2026-13-01T00:00:00Z",
      "2026-12-23T25:00:00Z"]) {
      const out = appendAccountRecord(seed(), {
        accountId: "u1", kind: "order", at, orderRef: "ord-1" });
      expect(out, at).toEqual({ ok: false, reason: "bad_time" });
    }
  });
  it("loose/impossible expiry is refused as bad_expiry", () => {
    for (const expiresAt of ["2027-02-31T00:00:00Z", "2027-01-23",
      "2027-01-23T00:00:00"]) {
      const out = appendAccountRecord(seed(), {
        accountId: "u1", kind: "upgrade", at: "2026-12-23T01:00:00Z",
        tier: "entry", expiresAt });
      expect(out, expiresAt).toEqual({ ok: false, reason: "bad_expiry" });
    }
  });
  it("stored loose-time rows break verification fail-closed", () => {
    const badAt = seed().map((e) => ({ ...e, at: "2026-12-23" }));
    expect(verifyAccountLedger(badAt, "u1").ok).toBe(false);
    const badExpiry: AccountRecordEvent[] = [...seed(), {
      seq: 2, account_id: "u1", kind: "upgrade",
      at: "2026-12-23T01:00:00Z", tier: "entry", detail_zh: "",
      order_ref: null, expires_at: "2027-02-31T00:00:00Z" }];
    expect(verifyAccountLedger(badExpiry, "u1"))
      .toEqual({ ok: false, reason: "bad_expiry", at_seq: 2 });
  });
  it("strict instants with offset/fraction still append", () => {
    const out = appendAccountRecord(seed(), {
      accountId: "u1", kind: "upgrade",
      at: "2026-12-23T09:00:00.500+08:00", tier: "entry",
      expiresAt: "2027-01-23T00:00:00Z" });
    expect(out.ok).toBe(true);
  });
});
