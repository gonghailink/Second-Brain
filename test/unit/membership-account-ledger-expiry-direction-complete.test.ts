import { describe, expect, it } from "vitest";
import {
  appendAccountRecord, queryAccountRecord, verifyAccountLedger,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

// Expiry direction, remaining legs: moving up must not shrink
// the term already paid for, and an expire row must not fire
// before that term ends (or rewrite the expiry it closes).
const build = () => {
  let ledger: AccountRecordEvent[] = [];
  const add = (input: Record<string, unknown>) => {
    const r = appendAccountRecord(ledger, { accountId: "u1", kind: input.kind, at: input.at, tier: input.tier, expiresAt: input.expiresAt, detailZh: input.detailZh, orderRef: input.orderRef });
    if (r.ok) ledger = r.ledger;
    return r;
  };
  add({ kind: "register", at: "2026-12-23T00:00:00Z" });
  add({ kind: "upgrade", at: "2026-12-23T01:00:00Z", tier: "medium",
    expiresAt: "2027-06-23T00:00:00Z" });
  return { add, get: () => ledger };
};

describe("membership account ledger expiry direction complete", () => {
  it("upgrade/tier_change up cannot shrink the paid term", () => {
    const { add, get } = build();
    const shrink = add({ kind: "upgrade", at: "2026-12-24T00:00:00Z",
      tier: "advanced", expiresAt: "2027-01-23T00:00:00Z" });
    expect(shrink.ok).toBe(false);
    expect(!shrink.ok && shrink.reason).toBe("bad_kind_shape");
    const shrinkTc = add({ kind: "tier_change", at: "2026-12-24T00:00:00Z",
      tier: "advanced", expiresAt: "2027-06-22T00:00:00Z" });
    expect(shrinkTc.ok).toBe(false);
    // Keeping or extending the existing expiry still works.
    const keep = add({ kind: "upgrade", at: "2026-12-24T00:00:00Z",
      tier: "advanced", expiresAt: "2027-06-23T00:00:00Z" });
    expect(keep.ok).toBe(true);
    const q = queryAccountRecord(get(), { accountId: "u1", viewerId: "u1" });
    expect(q.ok && q.summary.tier).toBe("advanced");
    expect(q.ok && q.summary.expires_at).toBe("2027-06-23T00:00:00Z");
    expect(q.ok && q.price).toBeNull();
  });

  it("expire cannot fire before the paid term ends or rewrite it", () => {
    const { add, get } = build();
    const early = add({ kind: "expire", at: "2027-01-01T00:00:00Z" });
    expect(early.ok).toBe(false);
    const rewrite = add({ kind: "expire", at: "2027-07-01T00:00:00Z",
      expiresAt: "2027-06-30T00:00:00Z" });
    expect(rewrite.ok).toBe(false);
    // At/after the term, naming the expiry it closes, works.
    const due = add({ kind: "expire", at: "2027-06-24T00:00:00Z",
      expiresAt: "2027-06-23T00:00:00Z" });
    expect(due.ok).toBe(true);
    const q = queryAccountRecord(get(), { accountId: "u1", viewerId: "u1" });
    expect(q.ok && q.summary.tier).toBe("free");
    expect(q.ok && q.summary.expires_at).toBeNull();
    // A second expire on the now-free account is refused.
    const again = add({ kind: "expire", at: "2027-06-25T00:00:00Z" });
    expect(again.ok).toBe(false);
  });

  it("stored premature expire / up-shrink breaks verification", () => {
    const { get } = build();
    const early: AccountRecordEvent[] = [...get(), {
      seq: 3, account_id: "u1", kind: "expire",
      at: "2027-01-01T00:00:00Z", tier: null, detail_zh: "",
      order_ref: null, expires_at: null,
    }];
    const v1 = verifyAccountLedger(early, "u1");
    expect(v1.ok).toBe(false);
    expect(!v1.ok && v1.reason).toBe("bad_kind_shape");
    const shrink: AccountRecordEvent[] = [...get(), {
      seq: 3, account_id: "u1", kind: "upgrade",
      at: "2026-12-24T00:00:00Z", tier: "advanced", detail_zh: "",
      order_ref: null, expires_at: "2027-01-23T00:00:00Z",
    }];
    expect(verifyAccountLedger(shrink, "u1").ok).toBe(false);
    expect(queryAccountRecord(shrink, { accountId: "u1", viewerId: "u1" }).ok)
      .toBe(false);
  });
});
