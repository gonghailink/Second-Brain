import { describe, expect, it } from "vitest";
import {
  appendAccountRecord, verifyAccountLedger,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

function seed(): AccountRecordEvent[] {
  let ledger: AccountRecordEvent[] = [];
  const rows = [
    { kind: "register", at: "2026-12-23T00:00:00Z", tier: "free" },
    { kind: "upgrade", at: "2026-12-23T01:00:00Z", tier: "medium", expiresAt: "2027-01-23T00:00:00Z" },
  ];
  for (const r of rows) {
    const out = appendAccountRecord(ledger, { accountId: "u1", ...r });
    if (!out.ok) throw new Error(out.reason);
    ledger = out.ledger;
  }
  return ledger;
}

describe("membership account ledger kind shape rest", () => {
  it("renew without a future expires_at is broken", () => {
    expect(appendAccountRecord(seed(), {
      accountId: "u1", kind: "renew", at: "2027-01-20T00:00:00Z",
    })).toEqual({ ok: false, reason: "bad_kind_shape" });
    expect(appendAccountRecord(seed(), {
      accountId: "u1", kind: "renew", at: "2027-01-20T00:00:00Z",
      expiresAt: "2027-01-20T00:00:00Z",
    })).toEqual({ ok: false, reason: "bad_kind_shape" });
    const stored = [...seed(), {
      seq: 3, account_id: "u1", kind: "renew", at: "2027-01-20T00:00:00Z",
      tier: null, detail_zh: "", order_ref: null, expires_at: null,
    }] as AccountRecordEvent[];
    expect(verifyAccountLedger(stored, "u1")).toEqual(
      { ok: false, reason: "bad_kind_shape", at_seq: 3 });
    const ok = appendAccountRecord(seed(), {
      accountId: "u1", kind: "renew", at: "2027-01-20T00:00:00Z",
      expiresAt: "2027-02-23T00:00:00Z",
    });
    expect(ok.ok && ok.event.seq).toBe(3);
  });

  it("switch/capacity/device rows must name what changed", () => {
    for (const kind of ["switch", "capacity", "device"]) {
      expect(appendAccountRecord(seed(), {
        accountId: "u1", kind, at: "2026-12-24T00:00:00Z", detailZh: " ",
      })).toEqual({ ok: false, reason: "bad_kind_shape" });
    }
    const ok = appendAccountRecord(seed(), {
      accountId: "u1", kind: "device", at: "2026-12-24T00:00:00Z",
      detailZh: "绑定设备一台",
    });
    expect(ok.ok && ok.event.seq).toBe(3);
  });

  it("register and expire rows cannot carry a paid tier", () => {
    expect(appendAccountRecord([], {
      accountId: "u9", kind: "register", at: "2026-12-23T00:00:00Z", tier: "advanced",
    })).toEqual({ ok: false, reason: "bad_kind_shape" });
    expect(appendAccountRecord(seed(), {
      accountId: "u1", kind: "expire", at: "2027-01-24T00:00:00Z", tier: "medium",
    })).toEqual({ ok: false, reason: "bad_kind_shape" });
    const stored = seed().map((e, i) => (i === 0 ? { ...e, tier: "advanced" as const } : e));
    expect(verifyAccountLedger(stored, "u1")).toEqual(
      { ok: false, reason: "bad_kind_shape", at_seq: 1 });
  });
});
