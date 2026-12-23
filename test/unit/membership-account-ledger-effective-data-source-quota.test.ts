import { describe, expect, it } from "vitest";
import {
  appendAccountRecord,
  queryAccountRecord,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

// 账号账本有效配额相邻真缺口: summary/paid_term expose
// storage/IoT/group effective quotas but not data_source_quota
// — a configurable tier value (free 0 / entry 1 / medium+
// advanced null=unlimited). An admin setting entry to 3
// sources never reaches the account record, and past grace
// the effective source quota cannot fall back to free's 0.
function ledger(tier: string): AccountRecordEvent[] {
  let l: AccountRecordEvent[] = [];
  const add = (input: Parameters<typeof appendAccountRecord>[1]) => {
    const r = appendAccountRecord(l, input);
    if (!r.ok) throw new Error(r.reason);
    l = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-23T00:00:00Z", tier: "free" });
  add({ accountId: "u1", kind: "upgrade", at: "2026-12-23T01:00:00Z", tier, expiresAt: "2027-01-23T00:00:00Z" });
  return l;
}
const q = (tier: string, input: object) =>
  queryAccountRecord(ledger(tier), { accountId: "u1", viewerId: "u1", ...input });

describe("account ledger effective data-source quota", () => {
  it("defaults: entry 1, medium unlimited (null), past grace free 0", () => {
    const entry = q("entry", { now: "2026-12-24T00:00:00Z" });
    expect(entry.ok && entry.summary.data_source_quota).toBe(1);
    expect(entry.ok && entry.summary.effective_data_source_quota).toBe(1);
    const medium = q("medium", { now: "2026-12-24T00:00:00Z" });
    expect(medium.ok && medium.summary.effective_data_source_quota).toBeNull();
    const expired = q("medium", { now: "2027-02-01T00:00:00Z" });
    expect(expired.ok && expired.summary.effective_data_source_quota).toBe(0);
    expect(expired.ok && expired.summary.paid_term.effective_data_source_quota).toBe(0);
  });

  it("admin-set source quotas reach summary and effective quota", () => {
    const quotas = {
      entry: { data_source_quota: 3 },
      medium: { data_source_quota: 10 },
      advanced: { data_source_quota: null },
    };
    const r = q("entry", { now: "2026-12-24T00:00:00Z", quotas });
    expect(r.ok && r.summary.data_source_quota).toBe(3);
    expect(r.ok && r.summary.effective_data_source_quota).toBe(3);
    expect(r.ok && r.summary.quota_source).toBe("configured");
  });

  it("bad source quota config fail-closed, never silent defaults", () => {
    for (const quotas of [
      { entry: { data_source_quota: -1 } },
      { entry: { data_source_quota: 1.5 } },
      { entry: { data_source_quota: "3" } },
      // Superset broken: entry finite above medium finite.
      { entry: { data_source_quota: 99 }, medium: { data_source_quota: 10 } },
      // Unlimited free above finite entry is an inversion.
      { free: { data_source_quota: null } },
    ]) {
      const r = q("entry", { now: "2026-12-24T00:00:00Z", quotas });
      expect(r.ok).toBe(false);
      expect(!r.ok && r.reason).toBe("invalid_quota_config");
    }
  });
});
