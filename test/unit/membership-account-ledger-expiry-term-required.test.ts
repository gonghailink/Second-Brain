import { describe, expect, it } from "vitest";
import {
  appendAccountRecord, queryAccountRecord, verifyAccountLedger,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

// Expiry direction, remaining leg: a paid tier must always
// carry a term. Landing on a paid tier with no expiry at all
// (and no term already running) is a membership that never
// expires — the expire row then has no term to close.
const build = () => {
  let ledger: AccountRecordEvent[] = [];
  const add = (input: Record<string, unknown>) => {
    const r = appendAccountRecord(ledger, { accountId: "u1", kind: input.kind, at: input.at, tier: input.tier, expiresAt: input.expiresAt, detailZh: input.detailZh, orderRef: input.orderRef });
    if (r.ok) ledger = r.ledger;
    return r;
  };
  add({ kind: "register", at: "2026-12-23T00:00:00Z" });
  return { add, get: () => ledger };
};

describe("membership account ledger paid tier requires a term", () => {
  it("upgrade/tier_change from free without expiry is refused", () => {
    const { add } = build();
    for (const kind of ["upgrade", "tier_change"]) {
      const r = add({ kind, at: "2026-12-23T01:00:00Z", tier: "medium" });
      expect(r.ok).toBe(false);
      expect(!r.ok && r.reason).toBe("bad_kind_shape");
    }
    // With a future expiry it lands, and the term is derived.
    const ok = add({ kind: "upgrade", at: "2026-12-23T01:00:00Z",
      tier: "medium", expiresAt: "2027-01-23T00:00:00Z" });
    expect(ok.ok).toBe(true);
  });

  it("moving within a running term may omit expiry and keeps it", () => {
    const { add, get } = build();
    add({ kind: "upgrade", at: "2026-12-23T01:00:00Z", tier: "medium",
      expiresAt: "2027-06-23T00:00:00Z" });
    expect(add({ kind: "upgrade", at: "2026-12-24T00:00:00Z",
      tier: "advanced" }).ok).toBe(true);
    expect(add({ kind: "downgrade", at: "2026-12-25T00:00:00Z",
      tier: "entry" }).ok).toBe(true);
    const q = queryAccountRecord(get(), { accountId: "u1", viewerId: "u1" });
    expect(q.ok && q.summary.tier).toBe("entry");
    expect(q.ok && q.summary.expires_at).toBe("2027-06-23T00:00:00Z");
    expect(q.ok && q.price).toBeNull();
  });

  it("stored termless paid landing breaks verification", () => {
    const { get } = build();
    const stored: AccountRecordEvent[] = [...get(), {
      seq: 2, account_id: "u1", kind: "upgrade",
      at: "2026-12-23T01:00:00Z", tier: "advanced", detail_zh: "",
      order_ref: null, expires_at: null,
    }];
    const v = verifyAccountLedger(stored, "u1");
    expect(v.ok).toBe(false);
    expect(!v.ok && v.reason).toBe("bad_kind_shape");
    expect(queryAccountRecord(stored, { accountId: "u1", viewerId: "u1" }).ok)
      .toBe(false);
  });
});
