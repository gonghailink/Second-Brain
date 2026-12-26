// 真接线批次总表对账 (liudi-real-s4w41-1225)
// 第二至十八批 plan 已落盘(唯一156门;第十八批4门与第十七批重登不双计,毛登记160门);
// 第二至十六批已真接进总览(实盘 import 对账),第十七至十八批 pending。
// 并行 churn:总览继续扩接/新 plan 落盘后须刷新总表,本 test 只钉
// 快照内部对账与已接两批在总览内,不钉未接批永不接。
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DOORS_WIRING_BATCHES_SUMMARY } from '../../../src/lib/meaning-engine/doors-wiring-batches-summary';
import { DOORS_WIRING_BATCH2_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch2-plan';
import { DOORS_WIRING_BATCH9_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch9-plan';
import { DOORS_WIRING_BATCH11_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch11-plan';
import { DOORS_WIRING_BATCH14_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch14-plan';
import { DOORS_WIRING_BATCH15_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch15-plan';
import { DOORS_WIRING_BATCH16_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch16-plan';
import { DOORS_WIRING_BATCH17_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch17-plan';
import { DOORS_WIRING_BATCH18_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch18-plan';

const srcDir = new URL('../../../src/lib/meaning-engine/', import.meta.url);
const overviewSrc = readFileSync(fileURLToPath(new URL('doors-overview.ts', srcDir).href), 'utf8');
const overviewIds = new Set(
  [...overviewSrc.matchAll(/from '\.\/([a-z0-9-]+)-true-chain'/g)].map((m) => m[1]),
);
const s = DOORS_WIRING_BATCHES_SUMMARY;

describe('doors-wiring-batches-summary 真接线批次总表', () => {
  it('第二至十八批齐全,已落盘17批唯一156门(batch18重登4门不双计)', () => {
    expect(s.batches.map((b) => b.batch)).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
    const landed = s.batches.filter((b) => b.planLanded);
    expect(landed).toHaveLength(17);
    for (const b of landed) {
      expect(b.doorCount).toBe(b.batch === 15 ? 6 : b.batch === 16 ? 11 : b.batch === 17 ? 9 : b.batch === 18 ? 4 : 10);
      expect(existsSync(fileURLToPath(new URL(b.planFile, srcDir).href))).toBe(true);
    }
    const ids = landed.flatMap((b) => b.doorIds);
    expect(ids).toHaveLength(160);
    expect(new Set(ids).size).toBe(156);
    // batch18 4门全部已在 batch17 登记,复核不双计
    expect(s.batches[16].duplicateOfBatch).toBe(17);
    expect(s.batches[16].expectedDoors).toBe(0);
    for (const id of s.batches[16].doorIds) expect(s.batches[15].doorIds).toContain(id);
    expect(s.batches[0].doorIds).toEqual(DOORS_WIRING_BATCH2_PLAN.doors.map((d) => d.id));
    expect(s.batches[7].doorIds).toEqual(DOORS_WIRING_BATCH9_PLAN.doors.map((d) => d.id));
    expect(s.batches[9].doorIds).toEqual(DOORS_WIRING_BATCH11_PLAN.doors.map((d) => d.id));
    expect(s.batches[12].doorIds).toEqual(DOORS_WIRING_BATCH14_PLAN.doors.map((d) => d.id));
    expect(s.batches[13].doorIds).toEqual(DOORS_WIRING_BATCH15_PLAN.doors.map((d) => d.id));
    expect(s.batches[14].doorIds).toEqual(DOORS_WIRING_BATCH16_PLAN.doors.map((d) => d.id));
    expect(s.batches[15].doorIds).toEqual(DOORS_WIRING_BATCH17_PLAN.doors.map((d) => d.id));
    expect(s.batches[16].doorIds).toEqual(DOORS_WIRING_BATCH18_PLAN.doors.map((d) => d.id));
  });

  it('第二至十六批已真接进总览,第十七至十八批pending', () => {
    for (const b of s.batches.slice(0, 15)) {
      expect(b.status).toBe('wired-into-overview');
      expect(b.wiredInOverview).toBe(b.doorCount);
      for (const id of b.doorIds) expect(overviewIds.has(id)).toBe(true);
    }
    for (const b of s.batches.slice(15)) {
      expect(b.status).toBe('pending-unwired');
      expect(b.planLanded).toBe(true);
      expect(b.wiredInOverview).toBe(0);
    }
  });

  it('总表对账平:唯一156已计划/毛160/重登4/156预期/147已接/9待接,排除槽7件一致', () => {
    expect(s.totals.planLandedBatches).toBe(17);
    expect(s.totals.planNotLandedBatches).toBe(0);
    expect(s.totals.plannedDoors).toBe(156);
    expect(s.totals.expectedDoors).toBe(156);
    expect(s.totals.uniquePlannedDoors).toBe(156);
    expect(s.totals.grossPlannedDoors).toBe(160);
    expect(s.totals.duplicateRegisteredDoors).toBe(4);
    expect(s.totals.wiredFromPlans).toBe(147);
    expect(s.totals.pendingUnwiredDoors).toBe(9);
    expect(s.totals.trueChainFiles).toBe(208);
    expect(s.totals.overviewTrueChainWired).toBe(199);
    expect(s.totals.unwiredTrueChain).toBe(9);
    expect(s.totals.trueChainFiles - s.totals.overviewTrueChainWired).toBe(
      s.totals.unwiredTrueChain,
    );
    expect(s.totals.remainingAfterExpected).toBe(
      s.totals.unwiredTrueChain - s.totals.pendingUnwiredDoors,
    );
    expect(s.excludedSlots.map((x) => x.doorNumber)).toEqual([
      96, 138, 139, 143, 145, 172, 190,
    ]);
    expect(overviewIds.size).toBeGreaterThanOrEqual(199);
  });

  it('恒未送达未验收未闭环', () => {
    expect(s.delivered).toBe(false);
    expect(s.accepted).toBe(false);
    expect(s.price).toBeNull();
    expect(s.chainClosed).toBe(false);
    expect(s.totals.delivered).toBe(0);
    expect(s.totals.chainClosed).toBe(0);
  });
});
