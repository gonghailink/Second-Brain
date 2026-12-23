import { describe, expect, it } from "vitest";
import {
  appendAccountRecord,
  queryAccountRecord,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

// 账号账本设备用量真缺口: effective_iot_device_quota 已外露,
// 但账本里实际连了几台设备 (device 行) 与配额对不对账不可见 —
// 中档默认5台却记了6台、重复记同一台、过宽限有效配额落回0后
// 已连设备超额多少, 消费方只能自己数 events 易漂移。
function ledger(tier: string, devices: string[]): AccountRecordEvent[] {
  let l: AccountRecordEvent[] = [];
  const add = (input: Parameters<typeof appendAccountRecord>[1]) => {
    const r = appendAccountRecord(l, input);
    if (!r.ok) throw new Error(r.reason);
    l = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-23T00:00:00Z", tier: "free" });
  if (tier !== "free")
    add({ accountId: "u1", kind: "upgrade", at: "2026-12-23T01:00:00Z", tier, expiresAt: "2027-01-23T00:00:00Z" });
  devices.forEach((d, i) =>
    add({ accountId: "u1", kind: "device", at: `2026-12-23T0${2 + i}:00:00Z`, detailZh: d }));
  return l;
}
const q = (tier: string, devices: string[], input: object = {}) =>
  queryAccountRecord(ledger(tier, devices), {
    accountId: "u1", viewerId: "u1", now: "2026-12-24T00:00:00Z", ...input,
  });

describe("account ledger device usage vs IoT quota", () => {
  it("entry quota 2: two devices fill it, remaining 0, not over", () => {
    const r = q("entry", ["客厅灯", "卧室空调"]);
    expect(r.ok && r.summary.device_distinct_count).toBe(2);
    expect(r.ok && r.summary.device_quota_remaining).toBe(0);
    expect(r.ok && r.summary.device_over_quota).toBe(false);
    expect(r.ok && r.summary.device_over_by).toBe(0);
    expect(r.ok && r.summary.device_usage_zh).toContain("已连设备2台");
  });

  it("over quota and duplicates are named, distinct counts once", () => {
    const r = q("entry", ["客厅灯", "客厅灯", "卧室空调", "门锁"]);
    expect(r.ok && r.summary.device_event_count).toBe(4);
    expect(r.ok && r.summary.device_distinct_count).toBe(3);
    expect(r.ok && r.summary.device_duplicate_count).toBe(1);
    expect(r.ok && r.summary.device_over_quota).toBe(true);
    expect(r.ok && r.summary.device_over_by).toBe(1);
    expect(r.ok && r.summary.device_quota_remaining).toBe(0);
    expect(r.ok && r.summary.device_usage_zh).toContain("超配额1台");
  });

  it("past grace effective quota 0: connected devices read over by all", () => {
    const r = q("medium", ["a机", "b机"], { now: "2027-02-01T00:00:00Z" });
    expect(r.ok && r.summary.effective_iot_device_quota).toBe(0);
    expect(r.ok && r.summary.device_over_quota).toBe(true);
    expect(r.ok && r.summary.device_over_by).toBe(2);
  });

  it("admin-set device quota drives remaining (values configurable)", () => {
    const r = q("medium", ["a机", "b机"], {
      quotas: { medium: { iot_device_quota: 8 }, advanced: { iot_device_quota: 100 } },
    });
    expect(r.ok && r.summary.device_quota_remaining).toBe(6);
    expect(r.ok && r.summary.device_over_quota).toBe(false);
    expect(r.ok && r.summary.device_usage_zh).toContain("剩余6台");
  });
});
