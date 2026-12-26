// 真接线漏门补批(第十八批4门)对账 (liudi-real-s6w10-1225)
// 4门为第十五批字母序尾部未登门,已于第十七批补登,本批复核登记不双计;
// 名单都在未接集、不重复、状态全 pending,delivered/accepted/chainClosed 恒 false。
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DOORS_WIRING_BATCH18_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch18-plan';
import { DOORS_WIRING_BATCH17_PLAN } from '../../../src/lib/meaning-engine/doors-wiring-batch17-plan';

const srcDir = new URL('../../../src/lib/meaning-engine/', import.meta.url);
const diskTrueChain = readdirSync(fileURLToPath(srcDir.href)).filter((f) => f.endsWith('-true-chain.ts')).sort();
const overviewSrc = readFileSync(fileURLToPath(new URL('doors-overview.ts', srcDir).href), 'utf8');
const overviewImports = new Set(
  [...overviewSrc.matchAll(/from '\.\/([a-z0-9-]+-true-chain)'/g)].map((m) => `${m[1]}.ts`),
);
const unwired = diskTrueChain.filter((f) => !overviewImports.has(f));

describe('doors-wiring-batch18-plan 真接线漏门补批4门', () => {
  it('名单4门都在未接集内、不重复、pending', () => {
    const files = DOORS_WIRING_BATCH18_PLAN.doors.map((d) => d.trueChainFile);
    expect(files).toEqual([
      'thecocktaildb-search-true-chain.ts',
      'themealdb-search-true-chain.ts',
      'tvmaze-shows-search-true-chain.ts',
      'ucsc-genomes-true-chain.ts',
    ]);
    expect(new Set(files).size).toBe(4);
    for (const d of DOORS_WIRING_BATCH18_PLAN.doors) {
      expect(overviewImports.has(d.trueChainFile)).toBe(true); // 已真接进总览(208全接)
      expect(d.id).toBe(d.trueChainFile.replace(/-true-chain\.ts$/, ''));
      expect(d.status).toBe('pending');
      expect(d.note).toBe('batch15-tail-unregistered');
    }
  });

  it('与第十七批重叠明标不双计', () => {
    const batch17Ids = new Set(DOORS_WIRING_BATCH17_PLAN.doors.map((d) => d.id));
    for (const d of DOORS_WIRING_BATCH18_PLAN.doors) {
      expect(batch17Ids.has(d.id)).toBe(true);
      expect(d.alsoRegisteredInBatch17).toBe(true);
    }
  });

  it('避重复门与190pending,快照自洽,恒未送达未闭环', () => {
    expect(DOORS_WIRING_BATCH18_PLAN.excludedSlots.map((s) => s.doorNumber)).toEqual([
      96, 138, 139, 143, 145, 172, 190,
    ]);
    expect(DOORS_WIRING_BATCH18_PLAN.totals.trueChainFiles).toBe(diskTrueChain.length);
    expect(
      DOORS_WIRING_BATCH18_PLAN.totals.wiredInOverview +
        DOORS_WIRING_BATCH18_PLAN.totals.unwiredTrueChain,
    ).toBe(DOORS_WIRING_BATCH18_PLAN.totals.trueChainFiles);
    expect(DOORS_WIRING_BATCH18_PLAN.totals.batchDoors).toBe(4);
    expect(DOORS_WIRING_BATCH18_PLAN.batch).toBe(18);
    expect(DOORS_WIRING_BATCH18_PLAN.status).toBe('pending');
    expect(DOORS_WIRING_BATCH18_PLAN.delivered).toBe(false);
    expect(DOORS_WIRING_BATCH18_PLAN.accepted).toBe(false);
    expect(DOORS_WIRING_BATCH18_PLAN.price).toBeNull();
    expect(DOORS_WIRING_BATCH18_PLAN.chainClosed).toBe(false);
    expect(DOORS_WIRING_BATCH18_PLAN.totals.delivered).toBe(0);
    expect(DOORS_WIRING_BATCH18_PLAN.totals.chainClosed).toBe(0);
  });
});
