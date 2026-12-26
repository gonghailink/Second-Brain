// 真接线批次覆盖对账 (liudi-real-s6w9-1225)
// 第二至十八批名单全集 × 实盘未接集对账:计划160门唯一156重门4(batch18与17重复),
// 批内已接156/批内未接0,未接未入批0、漏门清零(batch17补登);
// delivered/accepted/chainClosed 恒 false,price 恒 null。
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  DOORS_WIRING_COVERAGE_AUDIT,
  WIRING_BATCH_2_TO_18_DOOR_IDS,
  auditWiringCoverage,
} from '../../../src/lib/meaning-engine/doors-wiring-coverage-audit';

const srcDir = new URL('../../../src/lib/meaning-engine/', import.meta.url);
const trueChainIds = readdirSync(fileURLToPath(srcDir.href))
  .filter((f) => f.endsWith('-true-chain.ts'))
  .map((f) => f.replace(/-true-chain\.ts$/, ''))
  .sort();
const overviewSrc = readFileSync(fileURLToPath(new URL('doors-overview.ts', srcDir).href), 'utf8');
const wiredIds = [
  ...new Set(
    [...overviewSrc.matchAll(/from '\.\/([a-z0-9-]+)-true-chain'/g)].map((m) => m[1]),
  ),
].sort();
const sendJudgeOnlyIds = ['bls-labor', 'cdc-mortality', 'federalregister', 'loc', 'pubchem'];
const result = auditWiringCoverage({
  trueChainIds,
  wiredInOverviewIds: wiredIds,
  sendJudgeOnlyIds,
});

describe('doors-wiring-coverage-audit 真接线批次对账', () => {
  it('第二至十八批名单全集160门、唯一156、重门4', () => {
    expect(WIRING_BATCH_2_TO_18_DOOR_IDS).toHaveLength(160);
    expect(result.plannedDoors).toBe(160);
    expect(result.uniquePlannedDoors).toBe(156);
    expect(result.duplicateDoorIds).toEqual(['thecocktaildb-search','themealdb-search','tvmaze-shows-search','ucsc-genomes']);
    expect(result.plannedNotInTrueChainIds).toEqual([]);
    expect(DOORS_WIRING_COVERAGE_AUDIT.batchDoorCounts).toEqual([
      { batch: 2, doorCount: 10 },
      { batch: 3, doorCount: 10 },
      { batch: 4, doorCount: 10 },
      { batch: 5, doorCount: 10 },
      { batch: 6, doorCount: 10 },
      { batch: 7, doorCount: 10 },
      { batch: 8, doorCount: 10 },
      { batch: 9, doorCount: 10 },
      { batch: 10, doorCount: 10 },
      { batch: 11, doorCount: 10 },
      { batch: 12, doorCount: 10 },
      { batch: 13, doorCount: 10 },
      { batch: 14, doorCount: 10 },
      { batch: 15, doorCount: 6 },
      { batch: 16, doorCount: 11 },
      { batch: 17, doorCount: 9 },
      { batch: 18, doorCount: 4 },
    ]);
  });

  it('与实盘对账:真链208/已接208/未接0,批内已接156/批内未接0', () => {
    expect(trueChainIds).toHaveLength(208);
    expect(wiredIds).toHaveLength(208);
    expect(trueChainIds.length - wiredIds.length).toBe(0);
    expect(result.plannedWiredIds).toHaveLength(156);
    expect(result.plannedUnwiredIds).toHaveLength(0);
    expect(result.wiredNotPlannedIds).toHaveLength(52);
    // 对账等式:已接208=批外52+批内156;未接0=批内0+未入批0
    expect(result.wiredNotPlannedIds.length + result.plannedWiredIds.length).toBe(208);
    expect(result.plannedUnwiredIds.length + result.unwiredNotPlannedIds.length).toBe(0);
  });

  it('漏门清零:未接未入批0,batch17补登漏门4+send-judge5', () => {
    expect(result.unwiredNotPlannedIds).toEqual([]);
    expect(result.missingDoorIds).toEqual([]);
    expect(DOORS_WIRING_COVERAGE_AUDIT.missingDoorIds).toEqual([]);
    expect(DOORS_WIRING_COVERAGE_AUDIT.duplicateDoorIds).toEqual(result.duplicateDoorIds);
    expect(DOORS_WIRING_COVERAGE_AUDIT.sendJudgeOnlyIds).toEqual(sendJudgeOnlyIds);
  });

  it('快照真数与恒定标记对版,避重复门与190pending', () => {
    expect(DOORS_WIRING_COVERAGE_AUDIT.totals).toEqual({
      trueChainFiles: 208,
      wiredInOverview: 208,
      unwiredTrueChain: 0,
      plannedDoors: 160,
      uniquePlannedDoors: 156,
      duplicateDoors: 4,
      plannedWired: 156,
      plannedUnwired: 0,
      unwiredNotPlanned: 0,
      sendJudgeOnly: 5,
      missingDoors: 0,
      wiredNotPlanned: 52,
      delivered: 0,
      chainClosed: 0,
    });
    expect(DOORS_WIRING_COVERAGE_AUDIT.excludedSlots.map((s) => s.doorNumber)).toEqual([
      96, 138, 139, 143, 145, 172, 190,
    ]);
    expect(DOORS_WIRING_COVERAGE_AUDIT.delivered).toBe(false);
    expect(DOORS_WIRING_COVERAGE_AUDIT.accepted).toBe(false);
    expect(DOORS_WIRING_COVERAGE_AUDIT.price).toBeNull();
    expect(DOORS_WIRING_COVERAGE_AUDIT.chainClosed).toBe(false);
  });
});
