import { describe, expect, it } from "vitest";
import {
  appendAccountRecord,
  queryAccountRecord,
  type AccountRecordEvent,
} from "../../src/lib/membership-account-record-core";

// 账号账本开关/容量记录真缺口: 数据源与设备行已有摘要面
// (名单/计数/重复具名), 开关与容量行却在摘要里不可见 —
// 付费开通开关是会员核心, 最近改了哪个开关、容量最近怎样变,
// 消费方只能自己扫 events 重建名单与最新一条, 易漂移。
function ledger(rows: [string, string][]): AccountRecordEvent[] {
  let l: AccountRecordEvent[] = [];
  const add = (input: Parameters<typeof appendAccountRecord>[1]) => {
    const r = appendAccountRecord(l, input);
    if (!r.ok) throw new Error(r.reason);
    l = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-23T00:00:00Z", tier: "free" });
  rows.forEach(([kind, detailZh], i) =>
    add({ accountId: "u1", kind, at: `2026-12-23T0${1 + i}:00:00Z`, detailZh }));
  return l;
}
const q = (rows: [string, string][]) =>
  queryAccountRecord(ledger(rows), {
    accountId: "u1", viewerId: "u1", now: "2026-12-24T00:00:00Z",
  });

describe("account ledger switch/capacity record face", () => {
  it("switch rows named with distinct/duplicate counts and latest", () => {
    const r = q([
      ["switch", "矩阵群聊开通"],
      ["switch", "数据接口开通"],
      ["switch", "矩阵群聊开通"],
    ]);
    expect(r.ok && r.summary.switches).toEqual(
      ["矩阵群聊开通", "数据接口开通", "矩阵群聊开通"]);
    expect(r.ok && r.summary.switch_event_count).toBe(3);
    expect(r.ok && r.summary.switch_distinct_count).toBe(2);
    expect(r.ok && r.summary.switch_duplicate_count).toBe(1);
    expect(r.ok && r.summary.switch_latest_zh).toBe("矩阵群聊开通");
    expect(r.ok && r.summary.switch_record_zh).toContain("开关记录3条");
    expect(r.ok && r.summary.switch_record_zh).toContain("重复1条");
  });

  it("capacity rows named likewise, latest change visible", () => {
    const r = q([
      ["capacity", "容量扩至300M"],
      ["capacity", "容量扩至1G"],
    ]);
    expect(r.ok && r.summary.capacity_records).toEqual(
      ["容量扩至300M", "容量扩至1G"]);
    expect(r.ok && r.summary.capacity_event_count).toBe(2);
    expect(r.ok && r.summary.capacity_distinct_count).toBe(2);
    expect(r.ok && r.summary.capacity_duplicate_count).toBe(0);
    expect(r.ok && r.summary.capacity_latest_zh).toBe("容量扩至1G");
    expect(r.ok && r.summary.capacity_record_zh).toContain("容量记录2条");
    expect(r.ok && r.summary.capacity_record_zh).toContain("容量扩至1G");
  });

  it("no switch/capacity rows: honest empty, latest null, no invented state", () => {
    const r = q([]);
    expect(r.ok && r.summary.switches).toEqual([]);
    expect(r.ok && r.summary.switch_event_count).toBe(0);
    expect(r.ok && r.summary.switch_latest_zh).toBeNull();
    expect(r.ok && r.summary.switch_record_zh).toContain("无开关记录");
    expect(r.ok && r.summary.capacity_records).toEqual([]);
    expect(r.ok && r.summary.capacity_event_count).toBe(0);
    expect(r.ok && r.summary.capacity_latest_zh).toBeNull();
    expect(r.ok && r.summary.capacity_record_zh).toContain("无容量记录");
  });

  it("switch and capacity faces never mix each other's rows", () => {
    const r = q([
      ["switch", "万物互联开通"],
      ["capacity", "容量扩至300M"],
      ["device", "客厅灯"],
    ]);
    expect(r.ok && r.summary.switch_event_count).toBe(1);
    expect(r.ok && r.summary.capacity_event_count).toBe(1);
    expect(r.ok && r.summary.switch_latest_zh).toBe("万物互联开通");
    expect(r.ok && r.summary.capacity_latest_zh).toBe("容量扩至300M");
  });
});
