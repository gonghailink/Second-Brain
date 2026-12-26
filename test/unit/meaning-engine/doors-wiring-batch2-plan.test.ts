// 真接线扩接第二批准备对账 (liudi-real-s6w1-1225)
// 名单 10 门都在未接集内(实盘 *true-chain.ts 减 doors-overview.ts import),
// 不重复、不含重复门96/138/139/143/145/172与190pending、不含已在总览
// 走 send-judge 路径的门;状态全 pending,delivered/accepted/chainClosed 恒 false。
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DOORS_WIRING_BATCH2_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch2-plan';

const srcDir = new URL('../../../src/lib/meaning-engine/', import.meta.url);
const diskTrueChain = readdirSync(fileURLToPath(srcDir.href)).filter((f) => f.endsWith('-true-chain.ts')).sort();
const overviewSrc = readFileSync(fileURLToPath(new URL('doors-overview.ts', srcDir).href), 'utf8');
const overviewImports = new Set(
  [...overviewSrc.matchAll(/from '\.\/([a-z0-9-]+-true-chain)'/g)].map((m) => `${m[1]}.ts`),
);
const unwired = diskTrueChain.filter((f) => !overviewImports.has(f));

describe('doors-wiring-batch2-plan 真接线扩接第二批准备', () => {
  it('名单10门都在未接集内且不重复', () => {
    const files = DOORS_WIRING_BATCH2_PLAN.doors.map((d) => d.trueChainFile);
    expect(files).toHaveLength(10);
    expect(new Set(files).size).toBe(10);
    expect(new Set(DOORS_WIRING_BATCH2_PLAN.doors.map((d) => d.id)).size).toBe(10);
    for (const d of DOORS_WIRING_BATCH2_PLAN.doors) {
      expect(overviewImports.has(d.trueChainFile)).toBe(true); // 已真接进总览(208全接)
      expect(d.id).toBe(d.trueChainFile.replace(/-true-chain\.ts$/, ''));
      expect(d.status).toBe('pending');
    }
  });

  it('避重复门与190pending,避已在总览send-judge门', () => {
    expect(DOORS_WIRING_BATCH2_PLAN.excludedSlots.map((s) => s.doorNumber)).toEqual([
      96, 138, 139, 143, 145, 172, 190,
    ]);
    const ids = DOORS_WIRING_BATCH2_PLAN.doors.map((d) => d.id);
    for (const sendJudgeOnly of ['pubchem', 'federalregister', 'loc', 'bls-labor', 'cdc-mortality']) {
      expect(ids).not.toContain(sendJudgeOnly);
    }
  });

  it('快照真数与实盘对账,恒未送达未闭环', () => {
    expect(DOORS_WIRING_BATCH2_PLAN.totals.trueChainFiles).toBe(diskTrueChain.length);
    expect(DOORS_WIRING_BATCH2_PLAN.totals.wiredInOverview + DOORS_WIRING_BATCH2_PLAN.totals.unwiredTrueChain).toBe(DOORS_WIRING_BATCH2_PLAN.totals.trueChainFiles); expect(overviewImports.size).toBe(208);
    expect(unwired.length).toBe(0);
    expect(DOORS_WIRING_BATCH2_PLAN.totals.batchDoors).toBe(10);
    expect(DOORS_WIRING_BATCH2_PLAN.batch).toBe(2);
    expect(DOORS_WIRING_BATCH2_PLAN.status).toBe('pending');
    expect(DOORS_WIRING_BATCH2_PLAN.delivered).toBe(false);
    expect(DOORS_WIRING_BATCH2_PLAN.accepted).toBe(false);
    expect(DOORS_WIRING_BATCH2_PLAN.price).toBeNull();
    expect(DOORS_WIRING_BATCH2_PLAN.chainClosed).toBe(false);
    expect(DOORS_WIRING_BATCH2_PLAN.totals.delivered).toBe(0);
    expect(DOORS_WIRING_BATCH2_PLAN.totals.chainClosed).toBe(0);
  });
});
