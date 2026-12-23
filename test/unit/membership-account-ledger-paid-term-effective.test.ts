import { describe, expect, it } from "vitest";
import {
  appendAccountRecord,
  queryAccountRecord,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

// 账号账本付费时效相邻真缺口: past grace effective_tier=free
// but summary quotas still read the paid tier's storage/IoT/
// group quotas, so a consumer reading summary keeps paid
// capacity forever until an expire row lands. Reminder/grace
// countdowns also were not derived (callers recompute, drift).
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

describe("account ledger paid term effective quotas", () => {
  it("past grace effective quotas fall to free, ledger tier kept", () => {
    const r = q({ now: "2027-02-01T00:00:00Z" });
    expect(r.ok && r.summary.paid_term.state).toBe("expired");
    expect(r.ok && r.summary.tier).toBe("medium");
    expect(r.ok && r.summary.paid_term.effective_storage_quota_bytes)
      .toBeLessThan(r.ok ? (r.summary.storage_quota_bytes ?? 0) : 0);
    expect(r.ok && r.summary.effective_storage_quota_bytes)
      .toBe(r.ok ? r.summary.paid_term.effective_storage_quota_bytes : -1);
    expect(r.ok && r.summary.effective_iot_device_quota).toBe(0);
    expect(r.ok && r.summary.effective_group_quota).toBe(0);
  });

  it("active/grace keep paid effective quotas; countdowns derived", () => {
    const active = q({ now: "2026-12-24T00:00:00Z" });
    expect(active.ok && active.summary.effective_storage_quota_bytes)
      .toBe(active.ok ? active.summary.storage_quota_bytes : -1);
    expect(active.ok && active.summary.paid_term.days_until_reminder).toBe(23);
    expect(active.ok && active.summary.paid_term.reminder_due_now).toBe(false);
    expect(active.ok && active.summary.paid_term.grace_days_remaining).toBeNull();

    const expiring = q({ now: "2027-01-20T00:00:00Z" });
    expect(expiring.ok && expiring.summary.paid_term.days_until_reminder).toBe(0);
    expect(expiring.ok && expiring.summary.paid_term.reminder_due_now).toBe(true);

    const grace = q({ now: "2027-01-25T00:00:00Z" });
    expect(grace.ok && grace.summary.paid_term.grace_days_remaining).toBe(5);
    expect(grace.ok && grace.summary.effective_iot_device_quota)
      .toBe(grace.ok ? grace.summary.iot_device_quota : -1);
  });

  it("no now: countdowns honest null, price still null", () => {
    const r = q({});
    expect(r.ok && r.summary.paid_term.days_until_reminder).toBeNull();
    expect(r.ok && r.summary.paid_term.reminder_due_now).toBeNull();
    expect(r.ok && r.summary.paid_term.grace_days_remaining).toBeNull();
    expect(r.ok && r.price).toBeNull();
    expect(r.ok && r.sellable).toBe(0);
  });
});
