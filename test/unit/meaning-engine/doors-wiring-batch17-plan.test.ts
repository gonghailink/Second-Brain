// 真接线余门批次(第十七批)准备对账 (liudi-real-s2w8-1225)
// 名单 9 门为未接集未入批余门全集(实盘 *true-chain.ts 减 doors-overview.ts
// import,剔除第二至十六批 plan 已登记门后全集):5 门已在总览走 send-judge
// 路径但真链未 import,4 门为第十五批字母序尾部未登门;不重复、不与第二至
// 十六批重叠、不含重复门96/138/139/143/145/172与190pending;状态全 pending,
// delivered/accepted/chainClosed 恒 false。
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DOORS_WIRING_BATCH17_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch17-plan';
import { DOORS_WIRING_BATCH16_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch16-plan';
import { DOORS_WIRING_BATCH15_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch15-plan';
import { DOORS_WIRING_BATCH14_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch14-plan';
import { DOORS_WIRING_BATCH13_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch13-plan';
import { DOORS_WIRING_BATCH12_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch12-plan';
import { DOORS_WIRING_BATCH11_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch11-plan';
import { DOORS_WIRING_BATCH10_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch10-plan';
import { DOORS_WIRING_BATCH9_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch9-plan';
import { DOORS_WIRING_BATCH8_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch8-plan';
import { DOORS_WIRING_BATCH7_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch7-plan';
import { DOORS_WIRING_BATCH6_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch6-plan';
import { DOORS_WIRING_BATCH5_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch5-plan';
import { DOORS_WIRING_BATCH4_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch4-plan';
import { DOORS_WIRING_BATCH3_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch3-plan';
import { DOORS_WIRING_BATCH2_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch2-plan';

const srcDir = new URL('../../../src/lib/meaning-engine/', import.meta.url);
const diskTrueChain = readdirSync(fileURLToPath(srcDir.href)).filter((f) => f.endsWith('-true-chain.ts')).sort();
const overviewSrc = readFileSync(fileURLToPath(new URL('doors-overview.ts', srcDir).href), 'utf8');
const overviewImports = new Set(
  [...overviewSrc.matchAll(/from '\.\/([a-z0-9-]+-true-chain)'/g)].map((m) => `${m[1]}.ts`),
);
const unwired = diskTrueChain.filter((f) => !overviewImports.has(f));
const priorBatchFiles = new Set([
  ...DOORS_WIRING_BATCH2_PLAN.doors.map((d) => d.trueChainFile),
  ...DOORS_WIRING_BATCH3_PLAN.doors.map((d) => d.trueChainFile),
  ...DOORS_WIRING_BATCH4_PLAN.doors.map((d) => d.trueChainFile),
  ...DOORS_WIRING_BATCH5_PLAN.doors.map((d) => d.trueChainFile),
  ...DOORS_WIRING_BATCH6_PLAN.doors.map((d) => d.trueChainFile),
  ...DOORS_WIRING_BATCH7_PLAN.doors.map((d) => d.trueChainFile),
  ...DOORS_WIRING_BATCH8_PLAN.doors.map((d) => d.trueChainFile),
  ...DOORS_WIRING_BATCH9_PLAN.doors.map((d) => d.trueChainFile),
  ...DOORS_WIRING_BATCH10_PLAN.doors.map((d) => d.trueChainFile),
  ...DOORS_WIRING_BATCH11_PLAN.doors.map((d) => d.trueChainFile),
  ...DOORS_WIRING_BATCH12_PLAN.doors.map((d) => d.trueChainFile),
  ...DOORS_WIRING_BATCH13_PLAN.doors.map((d) => d.trueChainFile),
  ...DOORS_WIRING_BATCH14_PLAN.doors.map((d) => d.trueChainFile),
  ...DOORS_WIRING_BATCH15_PLAN.doors.map((d) => d.trueChainFile),
  ...DOORS_WIRING_BATCH16_PLAN.doors.map((d) => d.trueChainFile),
]);
const eligible = unwired.filter((f) => !priorBatchFiles.has(f));

describe('doors-wiring-batch17-plan 真接线余门9门批次准备', () => {
  it('名单9门都在未接集内、不重复、不与第二至十六批重叠', () => {
    const files = DOORS_WIRING_BATCH17_PLAN.doors.map((d) => d.trueChainFile);
    expect(files).toHaveLength(9);
    expect(new Set(files).size).toBe(9);
    expect(new Set(DOORS_WIRING_BATCH17_PLAN.doors.map((d) => d.id)).size).toBe(9);
    for (const d of DOORS_WIRING_BATCH17_PLAN.doors) {
      expect(unwired).toContain(d.trueChainFile);
      expect(priorBatchFiles.has(d.trueChainFile)).toBe(false);
      expect(d.id).toBe(d.trueChainFile.replace(/-true-chain\.ts$/, ''));
      expect(d.status).toBe('pending');
    }
  });

  it('名单为未接集未入批余门全集(剔除第二至十六批后全集)', () => {
    expect(DOORS_WIRING_BATCH17_PLAN.doors.map((d) => d.trueChainFile)).toEqual(eligible);
    expect(eligible).toHaveLength(9);
    expect(priorBatchFiles.size).toBe(147);
  });

  it('5门send-judge-only与4门第十五批尾部未登门分列标注', () => {
    const byNote = (note: string) =>
      DOORS_WIRING_BATCH17_PLAN.doors.filter((d) => d.note === note).map((d) => d.id);
    expect(byNote('send-judge-only-in-overview')).toEqual([
      'bls-labor',
      'cdc-mortality',
      'federalregister',
      'loc',
      'pubchem',
    ]);
    expect(byNote('batch15-tail-unregistered')).toEqual([
      'thecocktaildb-search',
      'themealdb-search',
      'tvmaze-shows-search',
      'ucsc-genomes',
    ]);
  });

  it('避重复门与190pending,快照真数自洽,恒未送达未闭环', () => {
    expect(DOORS_WIRING_BATCH17_PLAN.excludedSlots.map((s) => s.doorNumber)).toEqual([
      96, 138, 139, 143, 145, 172, 190,
    ]);
    // 快照数:并行扩接推进后 wired/unwired 会漂移,只钉实盘总数与自洽关系
    expect(DOORS_WIRING_BATCH17_PLAN.totals.trueChainFiles).toBe(diskTrueChain.length);
    expect(
      DOORS_WIRING_BATCH17_PLAN.totals.wiredInOverview +
        DOORS_WIRING_BATCH17_PLAN.totals.unwiredTrueChain,
    ).toBe(DOORS_WIRING_BATCH17_PLAN.totals.trueChainFiles);
    expect(DOORS_WIRING_BATCH17_PLAN.totals.priorBatchDoors).toBe(147);
    expect(DOORS_WIRING_BATCH17_PLAN.totals.batchDoors).toBe(9);
    expect(DOORS_WIRING_BATCH17_PLAN.batch).toBe(17);
    expect(DOORS_WIRING_BATCH17_PLAN.status).toBe('pending');
    expect(DOORS_WIRING_BATCH17_PLAN.delivered).toBe(false);
    expect(DOORS_WIRING_BATCH17_PLAN.accepted).toBe(false);
    expect(DOORS_WIRING_BATCH17_PLAN.price).toBeNull();
    expect(DOORS_WIRING_BATCH17_PLAN.chainClosed).toBe(false);
    expect(DOORS_WIRING_BATCH17_PLAN.totals.delivered).toBe(0);
    expect(DOORS_WIRING_BATCH17_PLAN.totals.chainClosed).toBe(0);
  });
});
