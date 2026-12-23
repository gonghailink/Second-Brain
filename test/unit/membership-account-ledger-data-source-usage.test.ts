import { describe, expect, it } from "vitest";
import {
  appendAccountRecord,
  queryAccountRecord,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

// 账号账本数据源相邻真缺口: effective_data_source_quota 已外露,
// 但账本里实际选了几个数据源 (data_pack 行) 与配额对不对账不可见 —
// 入门档配额 1 却记了 3 个包、重复买同一包、过宽限配额落回 0 后
// 已选包超额多少, 消费方只能自己数 data_packs 数组易漂移。
function ledger(tier: string, packs: string[]): AccountRecordEvent[] {
  let l: AccountRecordEvent[] = [];
  const add = (input: Parameters<typeof appendAccountRecord>[1]) => {
    const r = appendAccountRecord(l, input);
    if (!r.ok) throw new Error(r.reason);
    l = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-23T00:00:00Z", tier: "free" });
  if (tier !== "free")
    add({ accountId: "u1", kind: "upgrade", at: "2026-12-23T01:00:00Z", tier, expiresAt: "2027-01-23T00:00:00Z" });
  packs.forEach((p, i) =>
    add({ accountId: "u1", kind: "data_pack", at: `2026-12-23T0${2 + i}:00:00Z`, detailZh: p }));
  return l;
}
const q = (tier: string, packs: string[], input: object = {}) =>
  queryAccountRecord(ledger(tier, packs), {
    accountId: "u1", viewerId: "u1", now: "2026-12-24T00:00:00Z", ...input,
  });

describe("account ledger data-source usage vs quota", () => {
  it("entry quota 1: one pack fills it, remaining 0, not over", () => {
    const r = q("entry", ["金融数据包"]);
    expect(r.ok && r.summary.data_pack_distinct_count).toBe(1);
    expect(r.ok && r.summary.data_source_quota_remaining).toBe(0);
    expect(r.ok && r.summary.data_source_over_quota).toBe(false);
    expect(r.ok && r.summary.data_source_over_by).toBe(0);
    expect(r.ok && r.summary.data_source_usage_zh).toContain("已选数据源1个");
  });

  it("over quota and duplicates are named, distinct counts once", () => {
    const r = q("entry", ["金融数据包", "金融数据包", "气象数据包"]);
    expect(r.ok && r.summary.data_pack_event_count).toBe(3);
    expect(r.ok && r.summary.data_pack_distinct_count).toBe(2);
    expect(r.ok && r.summary.data_pack_duplicate_count).toBe(1);
    expect(r.ok && r.summary.data_source_over_quota).toBe(true);
    expect(r.ok && r.summary.data_source_over_by).toBe(1);
    expect(r.ok && r.summary.data_source_quota_remaining).toBe(0);
    expect(r.ok && r.summary.data_source_usage_zh).toContain("超配额1个");
  });

  it("unlimited tier: remaining honestly null, never over", () => {
    const r = q("medium", ["a包", "b包", "c包"]);
    expect(r.ok && r.summary.data_source_quota_remaining).toBeNull();
    expect(r.ok && r.summary.data_source_over_quota).toBe(false);
    expect(r.ok && r.summary.data_source_usage_zh).toContain("不限");
  });

  it("past grace effective quota 0: chosen packs read over by all", () => {
    const r = q("entry", ["金融数据包"], { now: "2027-02-01T00:00:00Z" });
    expect(r.ok && r.summary.effective_data_source_quota).toBe(0);
    expect(r.ok && r.summary.data_source_over_quota).toBe(true);
    expect(r.ok && r.summary.data_source_over_by).toBe(1);
  });

  it("admin-set quota drives remaining (values configurable)", () => {
    const r = q("entry", ["金融数据包"], {
      quotas: { entry: { data_source_quota: 3 }, medium: { data_source_quota: 10 } },
    });
    expect(r.ok && r.summary.data_source_quota_remaining).toBe(2);
    expect(r.ok && r.summary.data_source_over_quota).toBe(false);
  });
});
