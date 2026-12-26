// 小门注册表索引对账 (真接线第一片 · liudi-real-s2w1-1225)
// 注册表计数必须与实盘 *true-chain.ts 目录、doors-overview.ts 的 true-chain import 一致;
// 未接数如实,重复门/190pending 单列不双计,delivered/accepted/chainClosed 恒 false。
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DOORS_REGISTRY } from '../../../src/lib/meaning-engine/doors-registry';

const srcDir = new URL('../../../src/lib/meaning-engine/', import.meta.url);
const diskTrueChain = readdirSync(fileURLToPath(srcDir.href)).filter((f) => f.endsWith('-true-chain.ts')).sort();
const overviewSrc = readFileSync(fileURLToPath(new URL('doors-overview.ts', srcDir).href), 'utf8');
const overviewImports = [...new Set([...overviewSrc.matchAll(/from '\.\/([a-z0-9-]+-true-chain)'/g)].map((m) => `${m[1]}.ts`))].sort();

describe('doors-registry 真接线第一片', () => {
  it('entries 与实盘 true-chain 文件一一对账,无漏无多无重', () => {
    const files = DOORS_REGISTRY.entries.map((e) => e.trueChainFile).sort();
    expect(files).toEqual(diskTrueChain);
    expect(new Set(DOORS_REGISTRY.entries.map((e) => e.id)).size).toBe(DOORS_REGISTRY.entries.length);
    for (const e of DOORS_REGISTRY.entries) {
      expect(e.id).toBe(e.trueChainFile!.replace(/-true-chain\.ts$/, ''));
      expect(e.duplicate).toBe(false);
      expect(e.pending).toBe(false);
    }
  });

  it('wiredInOverview 与总览 true-chain import 实盘一致,未接数如实', () => {
    const wired = DOORS_REGISTRY.entries.filter((e) => e.wiredInOverview).map((e) => e.trueChainFile).sort();
    expect(wired).toEqual(overviewImports);
    expect(DOORS_REGISTRY.totals.trueChainFiles).toBe(diskTrueChain.length);
    expect(DOORS_REGISTRY.totals.wiredInOverview).toBe(overviewImports.length);
    expect(DOORS_REGISTRY.totals.unwiredTrueChain).toBe(diskTrueChain.length - overviewImports.length);
    expect(DOORS_REGISTRY.entries.filter((e) => !e.wiredInOverview).length).toBe(DOORS_REGISTRY.totals.unwiredTrueChain);
  });

  it('总览208名单口径差明标:208真链import + 0送判路径,不混数', () => {
    const sendJudgeOnly = DOORS_REGISTRY.entries.filter((e) => e.inOverviewViaSendJudgeOnly);
    expect(sendJudgeOnly).toEqual([]);
    for (const e of sendJudgeOnly) expect(e.wiredInOverview).toBe(false);
    expect(DOORS_REGISTRY.totals.overviewDoorList).toBe(
      DOORS_REGISTRY.totals.wiredInOverview + DOORS_REGISTRY.totals.inOverviewViaSendJudgeOnly,
    );
  });

  it('重复门96/138/139/143/145/172与190pending单列 excluded,不双计不冒充真链', () => {
    const ex = DOORS_REGISTRY.excludedSlots;
    expect(ex.filter((e) => e.duplicate).map((e) => e.doorNumber).sort((a, b) => a! - b!)).toEqual([96, 138, 139, 143, 145, 172]);
    expect(ex.filter((e) => e.pending).map((e) => e.doorNumber)).toEqual([190]);
    for (const e of ex) {
      expect(e.trueChainFile).toBeNull();
      expect(e.wiredInOverview).toBe(false);
      expect(DOORS_REGISTRY.entries.some((x) => x.id === e.id)).toBe(false);
    }
    expect(DOORS_REGISTRY.totals.duplicateExcluded).toBe(6);
    expect(DOORS_REGISTRY.totals.pendingExcluded).toBe(1);
  });

  it('诚实闸:delivered/accepted/chainClosed 恒 false,price=null', () => {
    expect(DOORS_REGISTRY.delivered).toBe(false);
    expect(DOORS_REGISTRY.accepted).toBe(false);
    expect(DOORS_REGISTRY.price).toBeNull();
    expect(DOORS_REGISTRY.chainClosed).toBe(false);
    expect(DOORS_REGISTRY.totals.delivered).toBe(0);
    expect(DOORS_REGISTRY.totals.chainClosed).toBe(0);
  });
});
