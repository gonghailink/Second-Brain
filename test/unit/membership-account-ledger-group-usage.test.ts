import { describe, expect, it } from "vitest";
import {
  appendAccountRecord,
  queryAccountRecord,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

// 账号账本群用量真缺口: effective_group_quota 已外露 (矩阵群聊
// 付费开关, 中级默认1群/高级10群), 但账本根本没有群记录种类 —
// 实际建了几个群、重复记同一群、过宽限有效配额落回0后超额多少
// 全不可见, 消费方只能自己扫 events 易漂移。数值全可设置不写死。
function ledger(tier: string, groups: string[]): AccountRecordEvent[] {
  let l: AccountRecordEvent[] = [];
  const add = (input: Parameters<typeof appendAccountRecord>[1]) => {
    const r = appendAccountRecord(l, input);
    if (!r.ok) throw new Error(r.reason);
    l = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-23T00:00:00Z", tier: "free" });
  if (tier !== "free")
    add({ accountId: "u1", kind: "upgrade", at: "2026-12-23T01:00:00Z", tier, expiresAt: "2027-01-23T00:00:00Z" });
  groups.forEach((g, i) =>
    add({ accountId: "u1", kind: "group", at: `2026-12-23T0${2 + i}:00:00Z`, detailZh: g }));
  return l;
}
const q = (tier: string, groups: string[], input: object = {}) =>
  queryAccountRecord(ledger(tier, groups), {
    accountId: "u1", viewerId: "u1", now: "2026-12-24T00:00:00Z", ...input,
  });

describe("account ledger group usage vs group quota", () => {
  it("medium quota 1: one group fills it, remaining 0, not over", () => {
    const r = q("medium", ["矩阵开发群"]);
    expect(r.ok && r.summary.group_distinct_count).toBe(1);
    expect(r.ok && r.summary.group_quota_remaining).toBe(0);
    expect(r.ok && r.summary.group_over_quota).toBe(false);
    expect(r.ok && r.summary.group_over_by).toBe(0);
    expect(r.ok && r.summary.group_usage_zh).toContain("已建群1个");
  });

  it("over quota and duplicates are named, distinct counts once", () => {
    const r = q("medium", ["矩阵开发群", "矩阵开发群", "厂商对接群"]);
    expect(r.ok && r.summary.group_event_count).toBe(3);
    expect(r.ok && r.summary.group_distinct_count).toBe(2);
    expect(r.ok && r.summary.group_duplicate_count).toBe(1);
    expect(r.ok && r.summary.group_over_quota).toBe(true);
    expect(r.ok && r.summary.group_over_by).toBe(1);
    expect(r.ok && r.summary.group_quota_remaining).toBe(0);
    expect(r.ok && r.summary.group_usage_zh).toContain("超配额1个");
  });

  it("past grace effective quota 0: built groups read over by all", () => {
    const r = q("advanced", ["甲群", "乙群"], { now: "2027-02-01T00:00:00Z" });
    expect(r.ok && r.summary.effective_group_quota).toBe(0);
    expect(r.ok && r.summary.group_over_quota).toBe(true);
    expect(r.ok && r.summary.group_over_by).toBe(2);
  });

  it("admin-set group quota drives remaining (values configurable)", () => {
    const r = q("medium", ["甲群", "乙群"], {
      quotas: { medium: { group_quota: 5 }, advanced: { group_quota: 20 } },
    });
    expect(r.ok && r.summary.group_quota_remaining).toBe(3);
    expect(r.ok && r.summary.group_over_quota).toBe(false);
    expect(r.ok && r.summary.group_usage_zh).toContain("剩余3个");
  });

  it("group row shape fails closed: no detail / stray tier refused", () => {
    const l = ledger("medium", []);
    expect(appendAccountRecord(l, {
      accountId: "u1", kind: "group", at: "2026-12-23T05:00:00Z",
    }).ok).toBe(false);
    expect(appendAccountRecord(l, {
      accountId: "u1", kind: "group", at: "2026-12-23T05:00:00Z",
      detailZh: "甲群", tier: "free",
    }).ok).toBe(false);
  });
});
