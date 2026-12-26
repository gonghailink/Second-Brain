// 意义引擎注册表漂移哨 · 新功能片(停轮刷快照,改建哨口径)
// (liudi-new-s4w89-1225 · 2026-12-25)
//
// 背景:208 门全接后下游快照靠轮刷追平实盘,刷得再勤也只是追赶;
// 本片建漂移哨口径——实盘 true-chain 文件集合 vs 注册表 entries
// trueChainFile 集合做集合差,差一项点名一项、升一条偏差,
// 漂移未清零不许报"注册表与实盘一致"。哨只判读与升偏差,
// 不真写注册表、不自动补登/删登、不碰 D1、不推仓:
// 修漂移仍走登记流程,销偏差仍待指挥官逐项验收。
//
// 口径:
// - 实盘清单由调用方传入(目录实查结果),本片不读文件系统、不冒充实查;
//   文件名归一:剥目录前缀,只认 *-true-chain.ts,非 true-chain 文件
//   单列 nonTrueChain 点名,不混进集合差垫数。
// - 集合差三类点名:missingInRegistry(实盘有、注册表无,漏登)/
//   staleInRegistry(注册表有、实盘无,陈登)/ duplicate(任一侧重复登记
//   或重复实盘文件,逐件点名不去重掩盖)。
// - 结构漂移另查:entries 中 wiredInOverview=false 却挂 trueChainFile
//   (有链未接)/ excludedSlots 挂 trueChainFile(排除位漏链)/
//   totals.trueChainFiles 与 entries 实挂文件数对不上(totals 漂移),
//   逐件点名,不因集合差为零就放过。
// - 升偏差:每件漂移升一条偏差(deviationId 确定性生成,同漂移同 id
//   不重复升),升偏差须带证据指针(实查回读),无证据直接抛;
//   偏差不自动销,driftFree=false 直到复查集合差与结构漂移全清零。
// - 空不通过:实盘清单空或注册表 entries 空,判定恒不过
//   (空对空≠一致,防实查失败被读成零漂移)。
// - 默认关 fail-closed:enabled 默认 false,关着判读/升偏差直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false,
//   漂移清零≠已送达 gw/阿拉丁≠闭环≠验收。

import type { DoorsRegistry } from './doors-registry';

export type RegistryDriftKind =
  | 'missing-in-registry'
  | 'stale-in-registry'
  | 'duplicate-live'
  | 'duplicate-registry'
  | 'unwired-with-chain'
  | 'excluded-with-chain'
  | 'totals-mismatch'
  | 'non-true-chain-live';

export interface RegistryDriftItem {
  kind: RegistryDriftKind;
  /** 点名对象:true-chain 文件名或 totals 字段名。 */
  subject: string;
  detail: string;
}

export interface RegistryDriftDeviation {
  deviationId: string;
  kind: RegistryDriftKind;
  subject: string;
  detail: string;
  evidenceRef: string;
  raisedAt: string;
  /** 偏差不自动销;恒 null,销账走指挥官逐项验收。 */
  resolvedAt: null;
}

export interface RegistryDriftWatch {
  enabled: boolean;
  deviations: Map<string, RegistryDriftDeviation>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface RegistryDriftVerdict {
  /** 实盘与注册表集合相等且结构无漂移才 true;空清单恒 false。 */
  driftFree: boolean;
  liveCount: number;
  registryCount: number;
  missingInRegistry: string[];
  staleInRegistry: string[];
  items: RegistryDriftItem[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 建哨时实盘快照(本席 ls 实查 208 件,与注册表 totals 对平;仅作锚点,不冒充持续实查)。 */
export const REGISTRY_DRIFT_WATCH_SNAPSHOT = {
  at: '2026-12-25T17:00:00+08:00',
  liveTrueChainFiles: 208,
  registryTrueChainFiles: 208,
  unwiredTrueChain: 0,
  duplicateExcluded: 6,
  pendingExcluded: 1,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createRegistryDriftWatch(enabled = false): RegistryDriftWatch {
  return {
    enabled,
    deviations: new Map(),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(watch: RegistryDriftWatch): void {
  if (!watch.enabled) {
    throw new Error('doors-registry-drift-watch-disabled');
  }
}

/** 归一实盘文件名:剥目录,只认 *-true-chain.ts;其余返回 null 单列点名。 */
function normalizeLiveFile(raw: string): string | null {
  const base = raw.split('/').pop() ?? raw;
  return base.endsWith('-true-chain.ts') ? base : null;
}

function duplicatesOf(sorted: string[]): string[] {
  const seen = new Set<string>();
  const dup = new Set<string>();
  for (const name of sorted) {
    if (seen.has(name)) dup.add(name);
    seen.add(name);
  }
  return [...dup].sort();
}

/**
 * 判读漂移:实盘清单(调用方实查传入)vs 注册表 entries 挂链集合。
 * 纯判读,不改注册表、不改实盘清单;结果逐件点名、排序确定。
 */
export function judgeRegistryDrift(
  watch: RegistryDriftWatch,
  liveFiles: readonly string[],
  registry: DoorsRegistry,
): RegistryDriftVerdict {
  assertEnabled(watch);
  const items: RegistryDriftItem[] = [];

  const liveChain: string[] = [];
  for (const raw of liveFiles) {
    const name = normalizeLiveFile(raw);
    if (name === null) {
      items.push({
        kind: 'non-true-chain-live',
        subject: raw,
        detail: '实盘清单混入非 true-chain 文件,不计入集合差',
      });
    } else {
      liveChain.push(name);
    }
  }
  const registryChain = registry.entries
    .map((e) => e.trueChainFile)
    .filter((f): f is string => f !== null);

  const liveSet = new Set(liveChain);
  const registrySet = new Set(registryChain);
  const missingInRegistry = [...liveSet].filter((f) => !registrySet.has(f)).sort();
  const staleInRegistry = [...registrySet].filter((f) => !liveSet.has(f)).sort();

  for (const f of missingInRegistry) {
    items.push({ kind: 'missing-in-registry', subject: f, detail: '实盘有链、注册表漏登' });
  }
  for (const f of staleInRegistry) {
    items.push({ kind: 'stale-in-registry', subject: f, detail: '注册表有登、实盘无链(陈登)' });
  }
  for (const f of duplicatesOf([...liveChain].sort())) {
    items.push({ kind: 'duplicate-live', subject: f, detail: '实盘清单重复出现,不去重掩盖' });
  }
  for (const f of duplicatesOf([...registryChain].sort())) {
    items.push({ kind: 'duplicate-registry', subject: f, detail: '注册表重复挂链,不双计' });
  }
  for (const entry of registry.entries) {
    if (entry.trueChainFile !== null && !entry.wiredInOverview) {
      items.push({
        kind: 'unwired-with-chain',
        subject: entry.trueChainFile,
        detail: `条目 ${entry.id} 有链未接进总览`,
      });
    }
  }
  for (const slot of registry.excludedSlots) {
    if (slot.trueChainFile !== null) {
      items.push({
        kind: 'excluded-with-chain',
        subject: slot.trueChainFile,
        detail: `排除位 ${slot.id} 不应挂链(重复/pending 不双计)`,
      });
    }
  }
  if (registry.totals.trueChainFiles !== registrySet.size) {
    items.push({
      kind: 'totals-mismatch',
      subject: 'totals.trueChainFiles',
      detail: `totals 记 ${registry.totals.trueChainFiles},entries 实挂 ${registrySet.size}`,
    });
  }

  const driftFree =
    liveChain.length > 0 && registry.entries.length > 0 && items.length === 0;
  return {
    driftFree,
    liveCount: liveSet.size,
    registryCount: registrySet.size,
    missingInRegistry,
    staleInRegistry,
    items,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 升偏差:判定中每件漂移升一条偏差入哨账,须带证据指针;
 * 同一漂移(deviationId 相同)不重复升,返回本次新升清单。
 * 升偏差≠已修复,偏差不自动销。
 */
export function raiseRegistryDriftDeviations(
  watch: RegistryDriftWatch,
  verdict: RegistryDriftVerdict,
  evidenceRef: string,
  at: string,
): RegistryDriftDeviation[] {
  assertEnabled(watch);
  if (verdict.items.length > 0 && !evidenceRef) {
    throw new Error('doors-registry-drift-evidence-required');
  }
  const raised: RegistryDriftDeviation[] = [];
  for (const item of verdict.items) {
    const deviationId = `registry-drift:${item.kind}:${item.subject}`;
    if (watch.deviations.has(deviationId)) continue;
    const deviation: RegistryDriftDeviation = {
      deviationId,
      kind: item.kind,
      subject: item.subject,
      detail: item.detail,
      evidenceRef,
      raisedAt: at,
      resolvedAt: null,
    };
    watch.deviations.set(deviationId, deviation);
    raised.push(deviation);
  }
  return raised;
}

/** 未销偏差清单:非空即漂移未清,不许报注册表与实盘一致。 */
export function openRegistryDriftDeviations(
  watch: RegistryDriftWatch,
): RegistryDriftDeviation[] {
  return [...watch.deviations.values()].filter((d) => d.resolvedAt === null);
}
