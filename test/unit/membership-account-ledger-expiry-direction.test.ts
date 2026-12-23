import { describe, expect, it } from "vitest";
import {
  appendAccountRecord, queryAccountRecord, verifyAccountLedger,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

// Expiry direction: a tier move or renewal must not move the
// paid expiry the wrong way around the direction checks —
// an upgrade landing already expired, a downgrade quietly
// extending the paid term, or a renewal shrinking it.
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

describe("membership account ledger expiry direction", () => {
  it("upgrade landing already expired is refused", () => {
    let ledger: AccountRecordEvent[] = [];
    const reg = appendAccountRecord(ledger,
      { accountId: "u1", kind: "register", at: "2026-12-23T00:00:00Z" });
    if (reg.ok) ledger = reg.ledger;
    const r = appendAccountRecord(ledger, { accountId: "u1", kind: "upgrade",
      at: "2026-12-23T01:00:00Z", tier: "medium",
      expiresAt: "2026-12-01T00:00:00Z" });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.reason).toBe("bad_kind_shape");
  });

  it("downgrade cannot extend the paid term; free landing pending within it", () => {
    const { add, get } = build();
    const extend = add({ kind: "downgrade", at: "2026-12-24T00:00:00Z",
      tier: "entry", expiresAt: "2028-01-01T00:00:00Z" });
    expect(extend.ok).toBe(false);
    const freeExtend = add({ kind: "downgrade", at: "2026-12-24T00:00:00Z",
      tier: "free", expiresAt: "2028-01-01T00:00:00Z" });
    expect(freeExtend.ok).toBe(false);
    // Landing free carrying the honoured end records pending.
    const separate = build();
    const freePending = separate.add({ kind: "downgrade",
      at: "2026-12-24T00:00:00Z", tier: "free",
      expiresAt: "2027-01-01T00:00:00Z" });
    expect(freePending.ok).toBe(true);
    // Downgrade keeping the existing expiry still works.
    const keep = add({ kind: "downgrade", at: "2026-12-24T00:00:00Z",
      tier: "entry", expiresAt: "2027-06-23T00:00:00Z" });
    expect(keep.ok).toBe(true);
    const q = queryAccountRecord(get(), { accountId: "u1", viewerId: "u1" });
    expect(q.ok && q.summary.tier).toBe("entry");
    expect(q.ok && q.summary.expires_at).toBe("2027-06-23T00:00:00Z");
    expect(q.ok && q.price).toBeNull();
  });

  it("renewal cannot shrink the paid term; extending still works", () => {
    const { add, get } = build();
    const shrink = add({ kind: "renew", at: "2026-12-24T00:00:00Z",
      expiresAt: "2027-01-23T00:00:00Z" });
    expect(shrink.ok).toBe(false);
    const extend = add({ kind: "renew", at: "2026-12-24T00:00:00Z",
      expiresAt: "2027-07-23T00:00:00Z" });
    expect(extend.ok).toBe(true);
    expect(verifyAccountLedger(get(), "u1").ok).toBe(true);
  });

  it("stored downgrade extending expiry breaks verification", () => {
    const { get } = build();
    const forged: AccountRecordEvent[] = [...get(), {
      seq: 3, account_id: "u1", kind: "downgrade",
      at: "2026-12-24T00:00:00Z", tier: "entry", detail_zh: "",
      order_ref: null, expires_at: "2028-01-01T00:00:00Z",
    }];
    const v = verifyAccountLedger(forged, "u1");
    expect(v.ok).toBe(false);
    expect(!v.ok && v.reason).toBe("bad_kind_shape");
    const q = queryAccountRecord(forged, { accountId: "u1", viewerId: "u1" });
    expect(q.ok).toBe(false);
  });
});
