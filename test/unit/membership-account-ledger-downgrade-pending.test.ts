import { describe, expect, it } from "vitest";
import {
  appendAccountRecord,
  queryAccountRecord,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

// 账号账本降档待生效真缺口: auto-tier honours the paid term
// (downgrade pending until expiry), but the account ledger
// summary read the target tier immediately — advanced->medium
// keeping the paid expiry already showed medium effective
// quotas, stripping the paid advanced term early.
function ledger(): AccountRecordEvent[] {
  let l: AccountRecordEvent[] = [];
  const add = (input: Parameters<typeof appendAccountRecord>[1]) => {
    const r = appendAccountRecord(l, input);
    if (!r.ok) throw new Error(r.reason);
    l = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-23T00:00:00Z", tier: "free" });
  add({ accountId: "u1", kind: "upgrade", at: "2026-12-23T01:00:00Z", tier: "advanced", expiresAt: "2027-06-23T00:00:00Z" });
  add({ accountId: "u1", kind: "downgrade", at: "2026-12-24T00:00:00Z", tier: "medium" });
  return l;
}
const q = (input: object) =>
  queryAccountRecord(ledger(), { accountId: "u1", viewerId: "u1", ...input });

describe("account ledger downgrade pending", () => {
  it("pending downgrade keeps paid tier effective until expiry", () => {
    const r = q({ now: "2026-12-25T00:00:00Z" });
    expect(r.ok && r.summary.tier).toBe("medium");
    expect(r.ok && r.summary.tier_change_pending).toBe(true);
    expect(r.ok && r.summary.tier_effective_now).toBe("advanced");
    expect(r.ok && r.summary.pending_tier).toBe("medium");
    expect(r.ok && r.summary.days_until_tier_effective).toBe(180);
    expect(r.ok && r.summary.paid_term.effective_tier).toBe("advanced");
    expect(r.ok && r.summary.effective_storage_quota_bytes)
      .toBeGreaterThan(r.ok ? (r.summary.storage_quota_bytes ?? 0) : 0);
    expect(r.ok && r.summary.tier_change_pending_zh).toContain("降档待生效");
  });

  it("past expiry the downgrade is effective, no pending", () => {
    const r = q({ now: "2027-06-24T00:00:00Z" });
    expect(r.ok && r.summary.tier_change_pending).toBe(false);
    expect(r.ok && r.summary.tier_effective_now).toBe("medium");
    expect(r.ok && r.summary.pending_tier).toBeNull();
    expect(r.ok && r.summary.days_until_tier_effective).toBe(0);
  });

  it("no clock: pending honestly unknown, price still null", () => {
    const r = q({});
    expect(r.ok && r.summary.tier_change_pending).toBeNull();
    expect(r.ok && r.summary.tier_effective_now).toBeNull();
    expect(r.ok && r.summary.days_until_tier_effective).toBeNull();
    expect(r.ok && r.price).toBeNull();
    expect(r.ok && r.sellable).toBe(0);
  });

  it("plain upgrade is not pending", () => {
    let l: AccountRecordEvent[] = [];
    const add = (input: Parameters<typeof appendAccountRecord>[1]) => {
      const r = appendAccountRecord(l, input);
      if (!r.ok) throw new Error(r.reason);
      l = r.ledger;
    };
    add({ accountId: "u1", kind: "register", at: "2026-12-23T00:00:00Z", tier: "free" });
    add({ accountId: "u1", kind: "upgrade", at: "2026-12-23T01:00:00Z", tier: "entry", expiresAt: "2027-01-23T00:00:00Z" });
    const r = queryAccountRecord(l, {
      accountId: "u1", viewerId: "u1", now: "2026-12-24T00:00:00Z",
    });
    expect(r.ok && r.summary.tier_change_pending).toBe(false);
    expect(r.ok && r.summary.tier_effective_now).toBe("entry");
    expect(r.ok && r.summary.pending_tier).toBeNull();
  });
});
