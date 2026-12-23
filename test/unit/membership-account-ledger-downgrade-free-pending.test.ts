import { describe, expect, it } from "vitest";
import {
  appendAccountRecord,
  queryAccountRecord,
  verifyAccountLedger,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

// 账号账本降免费待生效真缺口: auto-tier honours the paid
// term on a downgrade to free (pending until expiry, paid
// tier effective now), but the ledger refused a free landing
// carrying the honoured expiry at all — the only recordable
// shape landed free immediately, stripping the paid term in
// the account record while auto-tier still honoured it.
function ledger(): AccountRecordEvent[] {
  let l: AccountRecordEvent[] = [];
  const add = (input: Parameters<typeof appendAccountRecord>[1]) => {
    const r = appendAccountRecord(l, input);
    if (!r.ok) throw new Error(r.reason);
    l = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-23T00:00:00Z", tier: "free" });
  add({ accountId: "u1", kind: "upgrade", at: "2026-12-23T01:00:00Z", tier: "advanced", expiresAt: "2027-06-23T00:00:00Z" });
  add({ accountId: "u1", kind: "downgrade", at: "2026-12-24T00:00:00Z", tier: "free", expiresAt: "2027-06-23T00:00:00Z" });
  return l;
}
const q = (l: AccountRecordEvent[], input: object) =>
  queryAccountRecord(l, { accountId: "u1", viewerId: "u1", ...input });

describe("account ledger downgrade-to-free pending", () => {
  it("pending free landing keeps paid tier effective until expiry", () => {
    const l = ledger();
    expect(verifyAccountLedger(l, "u1").ok).toBe(true);
    const r = q(l, { now: "2026-12-25T00:00:00Z" });
    expect(r.ok && r.summary.tier).toBe("free");
    expect(r.ok && r.summary.tier_change_pending).toBe(true);
    expect(r.ok && r.summary.tier_effective_now).toBe("advanced");
    expect(r.ok && r.summary.pending_tier).toBe("free");
    expect(r.ok && r.summary.days_until_tier_effective).toBe(180);
    expect(r.ok && r.summary.expires_at).toBe("2027-06-23T00:00:00Z");
    expect(r.ok && r.summary.paid_term.state).toBe("active");
    expect(r.ok && r.summary.paid_term.effective_tier).toBe("advanced");
    expect(r.ok && r.summary.effective_storage_quota_bytes)
      .toBeGreaterThan(r.ok ? (r.summary.storage_quota_bytes ?? 0) : 0);
    expect(r.ok && r.summary.tier_change_pending_zh).toContain("降档待生效");
  });

  it("past the honoured expiry the free landing is effective", () => {
    const r = q(ledger(), { now: "2027-07-15T00:00:00Z" });
    expect(r.ok && r.summary.tier_change_pending).toBe(false);
    expect(r.ok && r.summary.tier_effective_now).toBe("free");
    expect(r.ok && r.summary.pending_tier).toBeNull();
    expect(r.ok && r.summary.paid_term.effective_tier).toBe("free");
    expect(r.ok && r.price).toBeNull();
    expect(r.ok && r.sellable).toBe(0);
  });

  it("free landing cannot extend the honoured term or invent one", () => {
    let l: AccountRecordEvent[] = [];
    const add = (input: Parameters<typeof appendAccountRecord>[1]) => {
      const r = appendAccountRecord(l, input);
      if (r.ok) l = r.ledger;
      return r;
    };
    add({ accountId: "u1", kind: "register", at: "2026-12-23T00:00:00Z", tier: "free" });
    add({ accountId: "u1", kind: "upgrade", at: "2026-12-23T01:00:00Z", tier: "medium", expiresAt: "2027-06-23T00:00:00Z" });
    const extend = add({ accountId: "u1", kind: "downgrade", at: "2026-12-24T00:00:00Z", tier: "free", expiresAt: "2028-01-01T00:00:00Z" });
    expect(extend.ok).toBe(false);
    // Shortening the honoured end still records as pending.
    const shorten = add({ accountId: "u1", kind: "downgrade", at: "2026-12-24T00:00:00Z", tier: "free", expiresAt: "2027-01-23T00:00:00Z" });
    expect(shorten.ok).toBe(true);
    const r = q(l, { now: "2026-12-25T00:00:00Z" });
    expect(r.ok && r.summary.tier_effective_now).toBe("medium");
    expect(r.ok && r.summary.expires_at).toBe("2027-01-23T00:00:00Z");
  });

  it("renewal during the pending window renews the honoured tier", () => {
    const l = ledger();
    const r = appendAccountRecord(l, {
      accountId: "u1", kind: "renew", at: "2027-01-01T00:00:00Z",
      expiresAt: "2027-12-23T00:00:00Z",
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(verifyAccountLedger(r.ledger, "u1").ok).toBe(true);
    const after = q(r.ledger, { now: "2027-01-02T00:00:00Z" });
    expect(after.ok && after.summary.tier).toBe("advanced");
    expect(after.ok && after.summary.tier_change_pending).toBe(false);
    expect(after.ok && after.summary.expires_at).toBe("2027-12-23T00:00:00Z");
  });
});
