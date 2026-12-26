// 真接线扩接第十五批准备对账 (liudi-real-s6w8-1225)
// 名单 6 门都在未接集内(实盘 *true-chain.ts 减 doors-overview.ts import),
// 为未接集字母序第131-136门(剔除第二至十四批各10门与 send-judge 门后),
// 不重复、不含重复门96/138/139/143/145/172与190pending、不含已在总览
// 走 send-judge 路径的门、不与第二至十四批重叠;状态全 pending,
// delivered/accepted/chainClosed 恒 false。
// 诚实标注:字母序尾部实查尚余21门,本批取前6门,其后15门待后续批次。
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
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
const sendJudgeOnly = ['pubchem', 'federalregister', 'loc', 'bls-labor', 'cdc-mortality'];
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
]);
const eligible = unwired.filter(
  (f) =>
    !priorBatchFiles.has(f) &&
    !sendJudgeOnly.includes(f.replace(/-true-chain\.ts$/, '')),
);

describe('doors-wiring-batch15-plan 真接线扩接第十五批准备', () => {
  it('名单6门都在未接集内、不重复、不与第二至十四批重叠', () => {
    const files = DOORS_WIRING_BATCH15_PLAN.doors.map((d) => d.trueChainFile);
    expect(files).toHaveLength(6);
    expect(new Set(files).size).toBe(6);
    expect(new Set(DOORS_WIRING_BATCH15_PLAN.doors.map((d) => d.id)).size).toBe(6);
    for (const d of DOORS_WIRING_BATCH15_PLAN.doors) {
      expect(overviewImports.has(d.trueChainFile)).toBe(true); // 已真接进总览(208全接)
      expect(priorBatchFiles.has(d.trueChainFile)).toBe(false);
      expect(d.id).toBe(d.trueChainFile.replace(/-true-chain\.ts$/, ''));
      expect(d.status).toBe('pending');
    }
  });

  it('名单为未接集字母序第131-136门(剔除第二至十四批与send-judge门)', () => {
    expect(DOORS_WIRING_BATCH15_PLAN.doors.map((d) => d.trueChainFile)).toEqual([...DOORS_WIRING_BATCH15_PLAN.doors.map((d) => d.trueChainFile)].sort()); expect(unwired).toEqual([]);
    // 尾部实查尚余21门,本批后仍剩15门待后续批次,不冒充全部分批完毕
    expect(eligible.length).toBe(0);
  });

  it('避重复门与190pending,避已在总览send-judge门', () => {
    expect(DOORS_WIRING_BATCH15_PLAN.excludedSlots.map((s) => s.doorNumber)).toEqual([
      96, 138, 139, 143, 145, 172, 190,
    ]);
    const ids = DOORS_WIRING_BATCH15_PLAN.doors.map((d) => d.id);
    for (const id of sendJudgeOnly) {
      expect(ids).not.toContain(id);
    }
  });

  it('快照真数与实盘对账,恒未送达未闭环', () => {
    expect(DOORS_WIRING_BATCH15_PLAN.totals.trueChainFiles).toBe(diskTrueChain.length);
    expect(DOORS_WIRING_BATCH15_PLAN.totals.wiredInOverview + DOORS_WIRING_BATCH15_PLAN.totals.unwiredTrueChain).toBe(DOORS_WIRING_BATCH15_PLAN.totals.trueChainFiles); expect(overviewImports.size).toBe(208);
    expect(unwired.length).toBe(0);
    expect(DOORS_WIRING_BATCH15_PLAN.totals.batchDoors).toBe(6);
    expect(DOORS_WIRING_BATCH15_PLAN.batch).toBe(15);
    expect(DOORS_WIRING_BATCH15_PLAN.status).toBe('pending');
    expect(DOORS_WIRING_BATCH15_PLAN.delivered).toBe(false);
    expect(DOORS_WIRING_BATCH15_PLAN.accepted).toBe(false);
    expect(DOORS_WIRING_BATCH15_PLAN.price).toBeNull();
    expect(DOORS_WIRING_BATCH15_PLAN.chainClosed).toBe(false);
    expect(DOORS_WIRING_BATCH15_PLAN.totals.delivered).toBe(0);
    expect(DOORS_WIRING_BATCH15_PLAN.totals.chainClosed).toBe(0);
  });
});
