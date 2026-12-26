// 数据源自动化获取 · 统一流程四阶段口径模型 · 自动化获取升级第十七片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官16:14 订正:自动化获取不是
//  新起炉灶,是把现役农场加引擎管线升级成总线触发、会员开关、偏差验收;
//  统一流程:采集、AI总结要点交叉矛盾、按受众入池、同步索引;
//  分道入池:自用道进城堡待审、矩阵道进私仓待审过审入正典、双用双落
//  · liudi-auto-s1w34-1225)
//
// 本片只建「统一流程四阶段」口径模型(纯内存状态机),不真跑、不碰 D1、不推仓:
// - 四阶段严格顺序:collect(采集) → ai-summarize-cross-check(AI总结交叉矛盾)
//   → audience-pool(按受众入池) → index-sync(同步索引);跳阶段、倒序、
//   同阶段重复推进一律抛并点名期望阶段,不垫进度、不冒充已跑完。
// - 采集阶段:须带条目数且大于 0,空采集不算成功;证据必填。
// - AI总结交叉矛盾阶段:须如实记矛盾发现数与已解数(已解不得大于发现);
//   未解矛盾大于 0 时流程 blocked-contradiction,不许入池,须带证据逐项
//   解矛盾后才放行,矛盾不抹账、累计数保留。
// - 按受众入池阶段:受众与落点写死对版——自用只落城堡待审、矩阵只落
//   私仓待审、双用双落两道都落才算齐;落错道/双落未齐直接抛,不静默改道;
//   入池待审不等于入正典,过审归偏差验收另账。
// - 同步索引阶段:须带索引引用;索引只是发现面,不是数据源正本,
//   同步完成不等于已送达/已闭环/已验收。
// - 每阶段证据必填:无 evidenceRef 直接抛不记账;未知 run、重复开 run 直接抛。
// - 默认关 fail-closed:enabled 默认 false;关着时开 run 照常(登记是维护动作),
//   但阶段推进/解矛盾/完成断言直接抛,已完成名单恒空。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type UnifiedFlowStage =
  | 'collect'
  | 'ai-summarize-cross-check'
  | 'audience-pool'
  | 'index-sync';

export const UNIFIED_FLOW_STAGES: readonly UnifiedFlowStage[] = [
  'collect',
  'ai-summarize-cross-check',
  'audience-pool',
  'index-sync',
] as const;

export type UnifiedFlowAudience = 'self-use' | 'matrix' | 'dual-use';

export type UnifiedFlowPoolTarget =
  | 'castle-pending-review'
  | 'private-repo-pending-review';

/** 受众→应落池道写死对版:自用城堡待审、矩阵私仓待审、双用双落。 */
export const UNIFIED_FLOW_AUDIENCE_POOLS: Record<
  UnifiedFlowAudience,
  readonly UnifiedFlowPoolTarget[]
> = {
  'self-use': ['castle-pending-review'],
  matrix: ['private-repo-pending-review'],
  'dual-use': ['castle-pending-review', 'private-repo-pending-review'],
};

export type UnifiedFlowStatus =
  | 'in-progress'
  | 'blocked-contradiction'
  | 'completed';

export interface UnifiedFlowStageRecord {
  stage: UnifiedFlowStage;
  /** 该阶段证据引用(采集批次/总结报告/入池回读/索引同步回执),无证据不记账。 */
  evidenceRef: string;
  at: string;
  /** collect 专用:本批采集条目数,须为大于 0 的整数。 */
  itemCount?: number;
  /** ai-summarize-cross-check 专用:交叉比对发现的矛盾数。 */
  contradictionsFound?: number;
  /** ai-summarize-cross-check 专用:已解矛盾数,不得大于发现数。 */
  contradictionsResolved?: number;
  /** audience-pool 专用:实际落点,须与受众应落池道全等。 */
  poolTargets?: UnifiedFlowPoolTarget[];
  /** index-sync 专用:索引引用;索引不是数据源正本。 */
  indexRef?: string;
}

export interface UnifiedFlowRun {
  runId: string;
  doorId: string;
  audience: UnifiedFlowAudience;
  completedStages: UnifiedFlowStage[];
  records: Partial<Record<UnifiedFlowStage, UnifiedFlowStageRecord>>;
  status: UnifiedFlowStatus;
  /** 累计发现矛盾数,不抹账。 */
  contradictionsFoundTotal: number;
  /** 累计已解矛盾数。 */
  contradictionsResolvedTotal: number;
  /** 四阶段全齐的时刻;未齐恒 null,不垫数。 */
  completedAt: string | null;
  delivered: false;
  chainClosed: false;
}

export interface UnifiedFlowRegistry {
  enabled: boolean;
  runs: Map<string, UnifiedFlowRun>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function createUnifiedFlowRegistry(enabled = false): UnifiedFlowRegistry {
  return {
    enabled,
    runs: new Map(),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 下一期望阶段;四阶段全齐恒 null。blocked 时仍指入池阶段(解矛盾后才可推)。 */
export function unifiedFlowNextStage(run: UnifiedFlowRun): UnifiedFlowStage | null {
  for (const stage of UNIFIED_FLOW_STAGES) {
    if (!run.completedStages.includes(stage)) return stage;
  }
  return null;
}

/** 未解矛盾数:发现减已解,恒不为负(记账时已挡已解大于发现)。 */
export function unifiedFlowUnresolvedContradictions(run: UnifiedFlowRun): number {
  return run.contradictionsFoundTotal - run.contradictionsResolvedTotal;
}

function requireEnabled(registry: UnifiedFlowRegistry, action: string): void {
  if (!registry.enabled) {
    throw new Error(`unified-flow: registry disabled (fail-closed), no ${action}`);
  }
}

function requireRun(registry: UnifiedFlowRegistry, runId: string): UnifiedFlowRun {
  const run = registry.runs.get(runId);
  if (!run) throw new Error(`unified-flow: unknown run ${runId} (未开 run 不推进)`);
  return run;
}

function requireNonNegativeInt(value: number | undefined, field: string, runId: string): number {
  if (value === undefined || !Number.isInteger(value) || value < 0) {
    throw new Error(`unified-flow: ${field} must be a non-negative integer for ${runId}`);
  }
  return value;
}

/**
 * 开统一流程 run:登记 doorId 与受众,重复 runId 直接抛不覆盖。
 * 开 run 不等于已采集,四阶段逐段推进才算跑完;默认关也可开(维护动作)。
 */
export function openUnifiedFlowRun(
  registry: UnifiedFlowRegistry,
  runId: string,
  doorId: string,
  audience: UnifiedFlowAudience,
): UnifiedFlowRun {
  if (!runId.trim()) throw new Error('unified-flow: runId required');
  if (!doorId.trim()) throw new Error(`unified-flow: doorId required for ${runId}`);
  if (!(audience in UNIFIED_FLOW_AUDIENCE_POOLS)) {
    throw new Error(`unified-flow: unknown audience ${String(audience)} for ${runId}`);
  }
  if (registry.runs.has(runId)) {
    throw new Error(`unified-flow: duplicate run ${runId} (重复开 run 拒绝,不覆盖)`);
  }
  const run: UnifiedFlowRun = {
    runId,
    doorId,
    audience,
    completedStages: [],
    records: {},
    status: 'in-progress',
    contradictionsFoundTotal: 0,
    contradictionsResolvedTotal: 0,
    completedAt: null,
    delivered: false,
    chainClosed: false,
  };
  registry.runs.set(runId, run);
  return run;
}

/**
 * 推进一个阶段:严格按四阶段顺序,证据必填,各阶段字段逐项校验;
 * AI总结阶段未解矛盾大于 0 时该阶段记账但流程 blocked,不许入池。
 * 本函数只记口径账,不真采集/总结/入池/同步索引。
 */
export function advanceUnifiedFlowStage(
  registry: UnifiedFlowRegistry,
  runId: string,
  record: UnifiedFlowStageRecord,
): UnifiedFlowRun {
  requireEnabled(registry, 'stage advance');
  const run = requireRun(registry, runId);
  if (!record.evidenceRef.trim()) {
    throw new Error(`unified-flow: evidenceRef required for ${runId} ${record.stage} (无证据不记账)`);
  }
  if (!record.at.trim()) {
    throw new Error(`unified-flow: at required for ${runId} ${record.stage}`);
  }
  if (run.status === 'blocked-contradiction') {
    throw new Error(
      `unified-flow: ${runId} blocked by ${unifiedFlowUnresolvedContradictions(run)} unresolved contradictions (未解矛盾不入池,先解矛盾)`,
    );
  }
  const expected = unifiedFlowNextStage(run);
  if (expected === null) {
    throw new Error(`unified-flow: ${runId} already completed (四阶段已齐,不重复推进)`);
  }
  if (record.stage !== expected) {
    throw new Error(
      `unified-flow: ${runId} expected stage ${expected} got ${record.stage} (四阶段严格顺序,不跳阶段)`,
    );
  }

  if (record.stage === 'collect') {
    const itemCount = requireNonNegativeInt(record.itemCount, 'itemCount', runId);
    if (itemCount === 0) {
      throw new Error(`unified-flow: ${runId} collect itemCount 0 (空采集不算成功)`);
    }
  }
  if (record.stage === 'ai-summarize-cross-check') {
    const found = requireNonNegativeInt(record.contradictionsFound, 'contradictionsFound', runId);
    const resolved = requireNonNegativeInt(
      record.contradictionsResolved,
      'contradictionsResolved',
      runId,
    );
    if (resolved > found) {
      throw new Error(
        `unified-flow: ${runId} contradictionsResolved ${resolved} > found ${found} (已解不得大于发现,不垫数)`,
      );
    }
    run.contradictionsFoundTotal += found;
    run.contradictionsResolvedTotal += resolved;
  }
  if (record.stage === 'audience-pool') {
    const expectedPools = UNIFIED_FLOW_AUDIENCE_POOLS[run.audience];
    const actual = record.poolTargets ?? [];
    const actualSet = new Set(actual);
    const matches =
      actual.length === expectedPools.length &&
      expectedPools.every((pool) => actualSet.has(pool));
    if (!matches) {
      throw new Error(
        `unified-flow: ${runId} audience ${run.audience} must pool to ${expectedPools.join('+')} got ${actual.join('+') || 'none'} (按受众入池,落错道/双落未齐不放行)`,
      );
    }
  }
  if (record.stage === 'index-sync') {
    if (!record.indexRef?.trim()) {
      throw new Error(`unified-flow: indexRef required for ${runId} index-sync (无索引引用不算同步)`);
    }
  }

  run.records[record.stage] = { ...record };
  run.completedStages.push(record.stage);
  if (
    record.stage === 'ai-summarize-cross-check' &&
    unifiedFlowUnresolvedContradictions(run) > 0
  ) {
    run.status = 'blocked-contradiction';
  } else if (unifiedFlowNextStage(run) === null) {
    run.status = 'completed';
    run.completedAt = record.at;
  } else {
    run.status = 'in-progress';
  }
  return run;
}

/**
 * 解矛盾:仅 blocked 时可解,须带证据;累计已解不得超过累计发现;
 * 全部解完才解除 blocked 放行入池,矛盾累计数保留不抹账。
 */
export function resolveUnifiedFlowContradictions(
  registry: UnifiedFlowRegistry,
  runId: string,
  resolution: { resolvedCount: number; evidenceRef: string; at: string },
): UnifiedFlowRun {
  requireEnabled(registry, 'contradiction resolution');
  const run = requireRun(registry, runId);
  if (!resolution.evidenceRef.trim()) {
    throw new Error(`unified-flow: evidenceRef required to resolve contradictions for ${runId}`);
  }
  if (!resolution.at.trim()) {
    throw new Error(`unified-flow: at required to resolve contradictions for ${runId}`);
  }
  if (run.status !== 'blocked-contradiction') {
    throw new Error(`unified-flow: ${runId} is not blocked-contradiction (无未解矛盾不记解账)`);
  }
  const count = requireNonNegativeInt(resolution.resolvedCount, 'resolvedCount', runId);
  if (count === 0) {
    throw new Error(`unified-flow: ${runId} resolvedCount 0 (解矛盾须有实数)`);
  }
  if (count > unifiedFlowUnresolvedContradictions(run)) {
    throw new Error(
      `unified-flow: ${runId} resolvedCount ${count} exceeds unresolved ${unifiedFlowUnresolvedContradictions(run)} (不垫数)`,
    );
  }
  run.contradictionsResolvedTotal += count;
  if (unifiedFlowUnresolvedContradictions(run) === 0) {
    run.status = 'in-progress';
  }
  return run;
}

/**
 * 完成断言:默认关直接抛;未四阶段全齐直接抛并点名下一期望阶段/blocked;
 * 未知 run 直接抛不垫结果。完成不等于已送达/已闭环/已验收。
 */
export function assertUnifiedFlowComplete(
  registry: UnifiedFlowRegistry,
  runId: string,
): void {
  requireEnabled(registry, 'completion assertion');
  const run = requireRun(registry, runId);
  if (run.status === 'blocked-contradiction') {
    throw new Error(
      `unified-flow: ${runId} blocked by ${unifiedFlowUnresolvedContradictions(run)} unresolved contradictions (未解矛盾不算完成)`,
    );
  }
  const next = unifiedFlowNextStage(run);
  if (next !== null) {
    throw new Error(`unified-flow: ${runId} incomplete, next stage ${next} (四阶段未齐不算完成)`);
  }
}

/** 已完成名单:默认关恒空;开闸也只列四阶段全齐 run。 */
export function unifiedFlowCompletedRunIds(registry: UnifiedFlowRegistry): string[] {
  if (!registry.enabled) return [];
  return [...registry.runs.values()]
    .filter((r) => r.status === 'completed')
    .map((r) => r.runId)
    .sort();
}

/** 未完成名单:逐 run 点名状态与下一阶段,供偏差验收,不双计。 */
export function unifiedFlowPending(
  registry: UnifiedFlowRegistry,
): { runId: string; status: UnifiedFlowStatus; nextStage: UnifiedFlowStage | null; unresolvedContradictions: number }[] {
  return [...registry.runs.values()]
    .filter((r) => r.status !== 'completed')
    .map((r) => ({
      runId: r.runId,
      status: r.status,
      nextStage: unifiedFlowNextStage(r),
      unresolvedContradictions: unifiedFlowUnresolvedContradictions(r),
    }))
    .sort((a, b) => a.runId.localeCompare(b.runId));
}

export interface UnifiedFlowSummary {
  opened: number;
  completed: number;
  inProgress: number;
  blockedContradiction: number;
  contradictionsFoundTotal: number;
  contradictionsResolvedTotal: number;
  unresolvedContradictions: number;
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 汇总一处可查:开 run/完成/进行中/blocked/矛盾三账,真数未翻。 */
export function unifiedFlowSummary(registry: UnifiedFlowRegistry): UnifiedFlowSummary {
  let completed = 0;
  let blocked = 0;
  let found = 0;
  let resolved = 0;
  for (const run of registry.runs.values()) {
    if (run.status === 'completed') completed += 1;
    if (run.status === 'blocked-contradiction') blocked += 1;
    found += run.contradictionsFoundTotal;
    resolved += run.contradictionsResolvedTotal;
  }
  return {
    opened: registry.runs.size,
    completed,
    inProgress: registry.runs.size - completed - blocked,
    blockedContradiction: blocked,
    contradictionsFoundTotal: found,
    contradictionsResolvedTotal: resolved,
    unresolvedContradictions: found - resolved,
    enabled: registry.enabled,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export const UNIFIED_FLOW_SNAPSHOT = {
  stages: 'collect+ai-summarize-cross-check+audience-pool+index-sync',
  orderRule: 'strict-sequence-no-skip-no-repeat',
  contradictionRule: 'unresolved-contradictions-block-pooling-evidence-required-to-resolve',
  audiencePoolRule: 'self-use-castle+matrix-private-repo+dual-use-both-pending-review-not-canonical',
  indexRule: 'index-sync-requires-index-ref-index-is-not-canonical-source',
  evidenceRule: 'evidence-required-per-stage',
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
