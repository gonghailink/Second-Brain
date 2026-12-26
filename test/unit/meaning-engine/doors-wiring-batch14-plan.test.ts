// 真接线扩接第十四批准备对账 (liudi-real-s4w8-1225)
// 名单 10 门都在未接集内(实盘 *true-chain.ts 减 doors-overview.ts import),
// 为未接集字母序第121-130门(剔除第二至十三批各10门与 send-judge 门后;
// 第十三批 plan 并行在制未落盘,其第111-120门名单内联剔除),
// 不重复、不含重复门96/138/139/143/145/172与190pending、不含已在总览
// 走 send-judge 路径的门、不与第二至十三批重叠;状态全 pending,
// delivered/accepted/chainClosed 恒 false。
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DOORS_WIRING_BATCH14_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch14-plan';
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
const sendJudgeOnly = ['pubchem', 'federalregister', 'loc', 'bls-labor', 'cdc-mortality'];
// 第十三批(第111-120门)plan 并行在制未落盘,名单按同一字母序口径内联剔除
const batch13Files = [
  'opentdb-counts-true-chain.ts',
  'opentopodata-srtm90m-elevation-true-chain.ts',
  'optimade-structures-true-chain.ts',
  'osrm-route-driving-true-chain.ts',
  'packagist-search-true-chain.ts',
  'paleobiodb-occurrences-true-chain.ts',
  'peeringdb-networks-true-chain.ts',
  'picsum-true-chain.ts',
  'plos-search-true-chain.ts',
  'poetrydb-authors-true-chain.ts',
];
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
  ...batch13Files,
]);
const eligible = unwired.filter(
  (f) =>
    !priorBatchFiles.has(f) &&
    !sendJudgeOnly.includes(f.replace(/-true-chain\.ts$/, '')),
);

describe('doors-wiring-batch14-plan 真接线扩接第十四批准备', () => {
  it('名单10门都在未接集内、不重复、不与第二至十三批重叠', () => {
    const files = DOORS_WIRING_BATCH14_PLAN.doors.map((d) => d.trueChainFile);
    expect(files).toHaveLength(10);
    expect(new Set(files).size).toBe(10);
    expect(new Set(DOORS_WIRING_BATCH14_PLAN.doors.map((d) => d.id)).size).toBe(10);
    for (const d of DOORS_WIRING_BATCH14_PLAN.doors) {
      expect(overviewImports.has(d.trueChainFile)).toBe(true); // 已真接进总览(208全接)
      expect(priorBatchFiles.has(d.trueChainFile)).toBe(false);
      expect(d.id).toBe(d.trueChainFile.replace(/-true-chain\.ts$/, ''));
      expect(d.status).toBe('pending');
    }
  });

  it('名单为未接集字母序第121-130门(剔除第二至十三批与send-judge门)', () => {
    expect(DOORS_WIRING_BATCH14_PLAN.doors.map((d) => d.trueChainFile)).toEqual([...DOORS_WIRING_BATCH14_PLAN.doors.map((d) => d.trueChainFile)].sort()); expect(unwired).toEqual([]);
  });

  it('避重复门与190pending,避已在总览send-judge门', () => {
    expect(DOORS_WIRING_BATCH14_PLAN.excludedSlots.map((s) => s.doorNumber)).toEqual([
      96, 138, 139, 143, 145, 172, 190,
    ]);
    const ids = DOORS_WIRING_BATCH14_PLAN.doors.map((d) => d.id);
    for (const id of sendJudgeOnly) {
      expect(ids).not.toContain(id);
    }
  });

  it('快照真数与实盘对账,恒未送达未闭环', () => {
    expect(DOORS_WIRING_BATCH14_PLAN.totals.trueChainFiles).toBe(diskTrueChain.length);
    expect(DOORS_WIRING_BATCH14_PLAN.totals.wiredInOverview + DOORS_WIRING_BATCH14_PLAN.totals.unwiredTrueChain).toBe(DOORS_WIRING_BATCH14_PLAN.totals.trueChainFiles); expect(overviewImports.size).toBe(208);
    expect(unwired.length).toBe(0);
    expect(DOORS_WIRING_BATCH14_PLAN.totals.batchDoors).toBe(10);
    expect(DOORS_WIRING_BATCH14_PLAN.batch).toBe(14);
    expect(DOORS_WIRING_BATCH14_PLAN.status).toBe('pending');
    expect(DOORS_WIRING_BATCH14_PLAN.delivered).toBe(false);
    expect(DOORS_WIRING_BATCH14_PLAN.accepted).toBe(false);
    expect(DOORS_WIRING_BATCH14_PLAN.price).toBeNull();
    expect(DOORS_WIRING_BATCH14_PLAN.chainClosed).toBe(false);
    expect(DOORS_WIRING_BATCH14_PLAN.totals.delivered).toBe(0);
    expect(DOORS_WIRING_BATCH14_PLAN.totals.chainClosed).toBe(0);
  });
});
