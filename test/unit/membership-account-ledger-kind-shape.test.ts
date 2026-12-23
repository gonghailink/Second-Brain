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

describe("membership account ledger kind shape", () => {
  it("order/payment rows without a non-empty order_ref are broken", () => {
    const noRef = seed().map((e, i) => (i === 2 ? { ...e, order_ref: null } : e));
    expect(verifyAccountLedger(noRef, "u1")).toEqual(
      { ok: false, reason: "bad_kind_shape", at_seq: 3 });
    const blankRef = seed().map((e, i) => (i === 1 ? { ...e, order_ref: "  " } : e));
    expect(verifyAccountLedger(blankRef, "u1").ok).toBe(false);
    expect(queryAccountRecord(noRef, { accountId: "u1", viewerId: "u1" }))
      .toEqual({ ok: false, reason: "ledger_broken" });
    expect(appendAccountRecord(seed(), {
      accountId: "u1", kind: "payment", at: "2026-12-24T00:00:00Z",
    })).toEqual({ ok: false, reason: "bad_kind_shape" });
  });

  it("tier moves without a tier and data packs without a name are broken", () => {
    const noTier = seed().map((e, i) => (i === 3 ? { ...e, tier: null } : e));
    expect(verifyAccountLedger(noTier, "u1")).toEqual(
      { ok: false, reason: "bad_kind_shape", at_seq: 4 });
    expect(appendAccountRecord(seed(), {
      accountId: "u1", kind: "downgrade", at: "2026-12-24T00:00:00Z",
    })).toEqual({ ok: false, reason: "bad_kind_shape" });
    expect(appendAccountRecord(seed(), {
      accountId: "u1", kind: "data_pack", at: "2026-12-24T00:00:00Z", detailZh: " ",
    })).toEqual({ ok: false, reason: "bad_kind_shape" });
    const ok = appendAccountRecord(seed(), {
      accountId: "u1", kind: "data_pack", at: "2026-12-24T00:00:00Z",
      detailZh: "贸易数据包",
    });
    expect(ok.ok && ok.event.seq).toBe(5);
  });

  it("non-object stored rows fail closed instead of throwing", () => {
    const withNull = [...seed(), null] as never;
    expect(verifyAccountLedger(withNull, "u1").ok).toBe(false);
    expect(queryAccountRecord(withNull, { accountId: "u1", viewerId: "u1" }))
      .toEqual({ ok: false, reason: "ledger_broken" });
    expect(appendAccountRecord(withNull, {
      accountId: "u1", kind: "renew", at: "2027-01-20T00:00:00Z",
    })).toEqual({ ok: false, reason: "ledger_broken" });
    expect(verifyAccountLedger(null as never, "u1").ok).toBe(false);
  });

  it("non-string detail/order_ref on append is refused, not coerced", () => {
    expect(appendAccountRecord(seed(), {
      accountId: "u1", kind: "switch", at: "2026-12-24T00:00:00Z", detailZh: 42,
    })).toEqual({ ok: false, reason: "bad_kind_shape" });
    expect(appendAccountRecord(seed(), {
      accountId: "u1", kind: "order", at: "2026-12-24T00:00:00Z", orderRef: 42,
    })).toEqual({ ok: false, reason: "bad_kind_shape" });
  });
});
