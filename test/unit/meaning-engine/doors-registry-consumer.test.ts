// doors-registry-consumer 真接线消费方测试 (liudi-real-s2w2-1225)
// 对账注册表快照真数:208 true-chain / 208 已接 / 0 未接 / sendJudgeOnly0 /
// duplicate6(96/138/139/143/145/172) / pending190;delivered/chainClosed 恒 false。
import { describe, expect, it } from 'vitest';
import { DOORS_REGISTRY } from '../../../src/lib/meaning-engine/doors-registry';
import {
  listSendJudgeOnlyDoors,
  listUnwiredDoors,
  listWiredDoors,
  queryUnwiredBatch,
  queryUnwiredBatches,
  summarizeRegistryConsumer,
  validateExclusions,
} from '../../../src/lib/meaning-engine/doors-registry-consumer';

describe('doors-registry-consumer', () => {
  it('已接清单 208、未接 0,合计 208 与注册表 totals 对账', () => {
    const wired = listWiredDoors();
    const unwired = listUnwiredDoors();
    expect(wired).toHaveLength(208);
    expect(unwired).toHaveLength(0);
    expect(wired.length + unwired.length).toBe(208);
    expect(wired.length).toBe(DOORS_REGISTRY.totals.wiredInOverview);
    expect(unwired.length).toBe(DOORS_REGISTRY.totals.unwiredTrueChain);
    expect(wired.every((e) => e.wiredInOverview && e.trueChainFile !== null)).toBe(true);
    expect(unwired.every((e) => !e.wiredInOverview && e.trueChainFile !== null)).toBe(true);
    const ids = new Set([...wired, ...unwired].map((e) => e.id));
    expect(ids.size).toBe(208);
  });

  it('unwired 分批查询:未接 0 得 0 批,逐批不重不漏', () => {
    const batches = queryUnwiredBatches(30);
    expect(batches).toHaveLength(0);
    expect(batches.map((b) => b.entries.length)).toEqual([]);
    const all = batches.flatMap((b) => b.entries.map((e) => e.id));
    expect(new Set(all).size).toBe(0);
    expect(all).toEqual(listUnwiredDoors().map((e) => e.id));
    for (const b of batches) {
      expect(b.delivered).toBe(false);
      expect(b.accepted).toBe(false);
      expect(b.price).toBeNull();
      expect(b.chainClosed).toBe(false);
    }
    expect(() => queryUnwiredBatch(0, 30)).toThrow();
    expect(() => queryUnwiredBatch(1, 30)).toThrow();
    expect(() => queryUnwiredBatches(0)).toThrow();
    expect(() => queryUnwiredBatches(2.5)).toThrow();
  });

  it('sendJudgeOnly 单列 0 门,已接 208 全真链 import', () => {
    const only = listSendJudgeOnlyDoors();
    expect(only).toHaveLength(0);
    expect(only.map((e) => e.id).sort()).toEqual([]);
    expect(only.every((e) => !e.wiredInOverview)).toBe(true);
    expect(208 + only.length).toBe(DOORS_REGISTRY.totals.overviewDoorList);
  });

  it('duplicate6/pending190 排除校验通过,不双计', () => {
    const v = validateExclusions();
    expect(v.ok).toBe(true);
    expect(v.problems).toEqual([]);
    expect(v.duplicateDoorNumbers).toEqual([96, 138, 139, 143, 145, 172]);
    expect(v.pendingDoorNumbers).toEqual([190]);
    expect(v.delivered).toBe(false);
    expect(v.chainClosed).toBe(false);
  });

  it('汇总实算与注册表 totals 一致,诚实标记恒定', () => {
    const s = summarizeRegistryConsumer();
    expect(s.trueChainFiles).toBe(208);
    expect(s.wiredCount).toBe(208);
    expect(s.unwiredCount).toBe(0);
    expect(s.sendJudgeOnlyCount).toBe(0);
    expect(s.duplicateExcludedCount).toBe(6);
    expect(s.pendingExcludedCount).toBe(1);
    expect(s.delivered).toBe(false);
    expect(s.accepted).toBe(false);
    expect(s.price).toBeNull();
    expect(s.chainClosed).toBe(false);
  });
});
