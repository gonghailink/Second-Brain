// 真接线总览扩接批次表对账 (准备片 · liudi-real-s4w1-1225)
// 批次条目+已接 = 实盘 *true-chain.ts 总数;重复门96/138/139/143/145/172 与 190pending
// 单列不入批、无 true-chain 文件不双计,批次+已接+单列 = 编号位总数。
// 状态全 pending,delivered/accepted/chainClosed 恒 false,price 恒 null。
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DOORS_WIRING_BATCHES } from '../../../src/lib/meaning-engine/doors-wiring-batches';

const srcDir = new URL('../../../src/lib/meaning-engine/', import.meta.url);
const diskTrueChain = readdirSync(fileURLToPath(srcDir.href)).filter((f) => f.endsWith('-true-chain.ts')).sort();
const overviewSrc = readFileSync(fileURLToPath(new URL('doors-overview.ts', srcDir).href), 'utf8');
const overviewImports = [...new Set([...overviewSrc.matchAll(/from '\.\/([a-z0-9-]+-true-chain)'/g)].map((m) => `${m[1]}.ts`))].sort();

describe('doors-wiring-batches 真接线扩接准备片', () => {
  it('批次数+已接=实盘true-chain总数,文件一一对账无漏无多无重', () => {
    const batchFiles = DOORS_WIRING_BATCHES.batches.flatMap((b) => b.doors.map((d) => d.trueChainFile));
    const wiredFiles = DOORS_WIRING_BATCHES.wiredInOverview.map((d) => d.trueChainFile);
    expect(batchFiles.length + wiredFiles.length).toBe(diskTrueChain.length);
    expect([...batchFiles, ...wiredFiles].sort()).toEqual(diskTrueChain);
    expect(new Set([...batchFiles, ...wiredFiles]).size).toBe(diskTrueChain.length);
    expect(DOORS_WIRING_BATCHES.totals.trueChainFiles).toBe(diskTrueChain.length);
    expect(DOORS_WIRING_BATCHES.totals.batchEntries).toBe(batchFiles.length);
    expect(DOORS_WIRING_BATCHES.totals.wiredInOverview).toBe(wiredFiles.length);
  });

  it('已接清单与 doors-overview.ts true-chain import 实盘一致', () => {
    for (const f of DOORS_WIRING_BATCHES.wiredInOverview.map((d) => d.trueChainFile)) expect(overviewImports).toContain(f); expect(overviewImports).toHaveLength(208);
    for (const d of DOORS_WIRING_BATCHES.wiredInOverview) {
      expect(d.status).toBe('wired');
      expect(d.id).toBe(d.trueChainFile.replace(/-true-chain\.ts$/, ''));
    }
  });

  it('批次每批约30、状态全pending、批内字母序', () => {
    expect(DOORS_WIRING_BATCHES.totals.batchCount).toBe(DOORS_WIRING_BATCHES.batches.length);
    DOORS_WIRING_BATCHES.batches.forEach((b, i) => {
      expect(b.batch).toBe(i + 1);
      expect(b.status).toBe('pending');
      expect(b.count).toBe(b.doors.length);
      expect(b.count).toBeLessThanOrEqual(30);
      const ids = b.doors.map((d) => d.id);
      expect(ids).toEqual([...ids].sort());
      expect(b.range).toBe(`${ids[0]}..${ids[ids.length - 1]}`);
      for (const d of b.doors) {
        expect(d.status).toBe('pending');
        expect(d.trueChainFile).toBe(`${d.id}-true-chain.ts`);
      }
    });
  });

  it('重复门与190pending单列不入批,批次+已接+单列=编号位', () => {
    expect(DOORS_WIRING_BATCHES.excludedSlots.map((s) => s.doorNumber)).toEqual([96, 138, 139, 143, 145, 172, 190]);
    expect(DOORS_WIRING_BATCHES.excludedSlots.filter((s) => s.kind === 'duplicate')).toHaveLength(6);
    expect(DOORS_WIRING_BATCHES.excludedSlots.filter((s) => s.kind === 'pending').map((s) => s.id)).toEqual(['stackexchange-sites']);
    const batchIds = new Set(DOORS_WIRING_BATCHES.batches.flatMap((b) => b.doors.map((d) => d.id)));
    for (const s of DOORS_WIRING_BATCHES.excludedSlots) expect(batchIds.has(s.id)).toBe(false);
    const t = DOORS_WIRING_BATCHES.totals;
    expect(t.batchEntries + t.wiredInOverview + t.excludedSlots).toBe(t.accountedSlots);
    expect(t.accountedSlots).toBe(t.trueChainFiles + t.excludedSlots);
  });

  it('诚实标注恒定:未送达未验收未闭环', () => {
    expect(DOORS_WIRING_BATCHES.delivered).toBe(false);
    expect(DOORS_WIRING_BATCHES.accepted).toBe(false);
    expect(DOORS_WIRING_BATCHES.price).toBeNull();
    expect(DOORS_WIRING_BATCHES.chainClosed).toBe(false);
    expect(DOORS_WIRING_BATCHES.totals.delivered).toBe(0);
    expect(DOORS_WIRING_BATCHES.totals.chainClosed).toBe(0);
  });
});
