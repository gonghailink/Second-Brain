import { describe, expect, it } from "vitest";
import {
  appendAccountRecord, queryAccountRecord, verifyAccountLedger,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

function seed(): AccountRecordEvent[] {
  const out = appendAccountRecord([], {
    accountId: "u1", kind: "register",
    at: "2026-12-23T00:00:00Z", tier: "free" });
  if (!out.ok) throw new Error(out.reason);
  return out.ledger;
}

describe("membership account ledger time window", () => {
  it("implausible years are refused, never stored", () => {
    for (const at of ["1999-12-31T00:00:00Z", "2101-01-01T00:00:00Z",
      "9999-12-31T00:00:00Z"]) {
      const out = appendAccountRecord(seed(), {
        accountId: "u1", kind: "order", at, orderRef: "ord-1" });
      expect(out, at).toEqual({ ok: false, reason: "bad_time" });
    }
    const badExpiry = appendAccountRecord(seed(), {
      accountId: "u1", kind: "upgrade", at: "2026-12-23T01:00:00Z",
      tier: "entry", expiresAt: "9999-01-01T00:00:00Z" });
    expect(badExpiry).toEqual({ ok: false, reason: "bad_expiry" });
  });
  it("impossible timezone offsets are refused", () => {
    for (const at of ["2026-12-23T01:00:00+23:59",
      "2026-12-23T01:00:00+14:01", "2026-12-23T01:00:00+15:00",
      "2026-12-23T01:00:00-14:01", "2026-12-23T01:00:00+08:60"]) {
      const out = appendAccountRecord(seed(), {
        accountId: "u1", kind: "order", at, orderRef: "ord-1" });
      expect(out, at).toEqual({ ok: false, reason: "bad_time" });
    }
  });
  it("stored out-of-window rows break verification fail-closed", () => {
    const badAt = seed().map((e) => ({ ...e, at: "9999-12-23T00:00:00Z" }));
    expect(verifyAccountLedger(badAt, "u1"))
      .toEqual({ ok: false, reason: "bad_time", at_seq: 1 });
    const badExpiry: AccountRecordEvent[] = [...seed(), {
      seq: 2, account_id: "u1", kind: "upgrade",
      at: "2026-12-23T01:00:00Z", tier: "entry", detail_zh: "",
      order_ref: null, expires_at: "2027-01-23T00:00:00+23:59" }];
    expect(verifyAccountLedger(badExpiry, "u1"))
      .toEqual({ ok: false, reason: "bad_expiry", at_seq: 2 });
  });
  it("query clock outside the window is refused", () => {
    for (const now of ["9999-01-01T00:00:00Z",
      "2026-12-23T01:00:00+23:59"]) {
      const out = queryAccountRecord(seed(), {
        accountId: "u1", viewerId: "u1", now });
      expect(out, now).toEqual({ ok: false, reason: "bad_time" });
    }
  });
  it("window boundaries and real offsets still append", () => {
    const reg = appendAccountRecord([], {
      accountId: "u2", kind: "register",
      at: "2000-01-01T00:00:00+14:00", tier: "free" });
    expect(reg.ok).toBe(true);
    const out = appendAccountRecord(seed(), {
      accountId: "u1", kind: "upgrade",
      at: "2026-12-23T01:00:00-12:00", tier: "entry",
      expiresAt: "2100-12-31T00:00:00Z" });
    expect(out.ok).toBe(true);
  });
});
