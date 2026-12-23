import { describe, expect, it } from "vitest";
import {
  appendAccountRecord,
  queryAccountRecord,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

// 账号账本有效配额相邻真缺口: effective quotas derive from
// PACKAGE_FOUR_TIER_QUOTAS defaults only — an admin changing
// tier values (数值全可设置不写死) never reaches the account
// record, so summary/effective quotas stay at defaults.
function ledger(): AccountRecordEvent[] {
  let l: AccountRecordEvent[] = [];
  const add = (input: Parameters<typeof appendAccountRecord>[1]) => {
    const r = appendAccountRecord(l, input);
    if (!r.ok) throw new Error(r.reason);
    l = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-23T00:00:00Z", tier: "free" });
  add({ accountId: "u1", kind: "upgrade", at: "2026-12-23T01:00:00Z", tier: "medium", expiresAt: "2027-01-23T00:00:00Z" });
  return l;
}
const q = (input: object) =>
  queryAccountRecord(ledger(), { accountId: "u1", viewerId: "u1", ...input });
const GiB = 1024 * 1024 * 1024;

describe("account ledger effective quota follows configured values", () => {
  it("admin-set quotas reach summary and effective quotas", () => {
    const quotas = {
      free: { storage_quota_bytes: 8 * 1024 * 1024 },
      medium: { storage_quota_bytes: 2 * GiB, iot_device_quota: 8, group_quota: 3 },
      advanced: { storage_quota_bytes: 20 * GiB, iot_device_quota: 200, group_quota: 20 },
    };
    const active = q({ now: "2026-12-24T00:00:00Z", quotas });
    expect(active.ok && active.summary.storage_quota_bytes).toBe(2 * GiB);
    expect(active.ok && active.summary.effective_iot_device_quota).toBe(8);
    expect(active.ok && active.summary.effective_group_quota).toBe(3);
    expect(active.ok && active.summary.quota_source).toBe("configured");
    // Past grace effective falls to the configured free quota.
    const expired = q({ now: "2027-02-01T00:00:00Z", quotas });
    expect(expired.ok && expired.summary.effective_storage_quota_bytes)
      .toBe(8 * 1024 * 1024);
    expect(expired.ok && expired.summary.paid_term.effective_storage_quota_bytes)
      .toBe(8 * 1024 * 1024);
  });

  it("no quotas input: defaults, source named default", () => {
    const r = q({ now: "2026-12-24T00:00:00Z" });
    expect(r.ok && r.summary.quota_source).toBe("default");
    expect(r.ok && r.summary.effective_iot_device_quota).toBe(5);
  });

  it("bad quota config fail-closed, never silent defaults", () => {
    for (const quotas of [
      { medium: { iot_device_quota: -1 } },
      { medium: { iot_device_quota: 2.5 } },
      { medium: { storage_quota_bytes: "2G" } },
      { medium: { unknown_field: 1 } },
      { bogus: { group_quota: 1 } },
      // Superset broken: medium above advanced.
      { medium: { group_quota: 99 } },
      "nope",
      null,
    ]) {
      const r = q({ now: "2026-12-24T00:00:00Z", quotas });
      expect(r.ok).toBe(false);
      expect(!r.ok && r.reason).toBe("invalid_quota_config");
    }
  });
});
