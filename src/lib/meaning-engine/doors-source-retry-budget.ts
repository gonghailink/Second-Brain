// 意义引擎源重试预算口径 · 真接线新功能片 (liudi-new-s2w96-1225, 2026-12-25)
//
// 管"一个源在滚动窗口内还能重试几次、全队共享池还剩多少":
// 与退避片分工——退避管失败后隔多久才许再试,本片管窗口内
// 重试次数/成本配额还够不够;与熔断片分工——熔断管停打三态,
// 本片管预算耗尽恒不放行、窗口滑出才回补。
// - 双层预算:单源上限与全局共享上限同时算,任一层不够恒挡并
//   逐层点名,单源有余不掩盖全局耗尽,全局有余不掩盖单源耗尽。
// - 滚动窗口:只计 (now-windowMs, now] 内尝试,恰在窗口左界的
//   尝试已滑出不计数;下一回补时刻=窗内最早尝试+窗口,如实报。
// - 成本计单位:每次尝试 costUnits 可注入(默认 1),大请求多扣;
//   拟重试成本超过任一层剩余恒挡,不许透支不许先打后记。
// - 成败都扣预算:重试已经打出就消耗配额,成功不退预算(防靠
//   成功洗预算无限打),失败更不退;pending 在途同样占预算。
// - 证据必填防双计:每件尝试须 attemptId+evidenceRef+at,
//   attemptId 重复直接抛不双计,未来尝试/坏成本直接抛。
// - 低水位预警:任一层剩余比例 <= warnRemainingRatio 明标 low,
//   还能打但点名,不拿"还没耗尽"掩盖快没了。
// - 参数全可配不写死:默认值只是口径起点不冒充定版数值;
//   全局上限小于单源上限/坏窗口/坏比例直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常但
//   retryAffordable 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读预算不真抓、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进预算冒充实测。

export interface SourceRetryAttempt {
  attemptId: string;
  sourceId: string;
  /** 本次重试成本单位,可注入须正整数;默认 1。 */
  costUnits?: number;
  outcome: 'success' | 'failure' | 'pending';
  evidenceRef: string;
  at: string;
}

export interface SourceRetryBudgetInput {
  sourceId: string;
  /** 全队尝试账(含其它源),全局池据此算;单源只计本源。 */
  attempts: SourceRetryAttempt[];
  /** 拟重试成本单位,可注入须正整数;默认 1。 */
  plannedCostUnits?: number;
  now: string;
}

export interface SourceRetryBudgetConfig {
  windowMs?: number;
  perSourceCapUnits?: number;
  globalCapUnits?: number;
  /** 剩余比例 <= 此值标 low,可配 0..1;默认 0.2 只是口径起点。 */
  warnRemainingRatio?: number;
}

export type SourceRetryBudgetState = 'available' | 'low' | 'exhausted' | 'unknown-no-evidence';

export interface SourceRetryBudgetSummary {
  enabled: boolean;
  sourceId: string;
  state: SourceRetryBudgetState;
  plannedCostUnits: number;
  perSourceUsedUnits: number;
  perSourceRemainingUnits: number;
  globalUsedUnits: number;
  globalRemainingUnits: number;
  /** 关着/耗尽/未知恒 false,不垫放行。 */
  retryAffordable: boolean;
  windowAttemptCount: number;
  expiredAttemptCount: number;
  /** 下一笔预算回补时刻;窗内无尝试恒 null 不垫日期。 */
  nextReplenishAt: string | null;
  blockers: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceRetryBudgetBatchSummary {
  enabled: boolean;
  total: number;
  availableSourceIds: string[];
  lowSourceIds: string[];
  exhaustedSourceIds: string[];
  unknownSourceIds: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const SOURCE_RETRY_BUDGET_SNAPSHOT = {
  defaultEnabled: false,
  states: ['available', 'low', 'exhausted', 'unknown-no-evidence'],
  evidenceRequired: true,
  emptyIsPass: false,
  successRefundsBudget: false,
  pendingConsumesBudget: true,
  overdraftAllowed: false,
  defaultWindowMs: 60 * 60 * 1000,
  defaultPerSourceCapUnits: 10,
  defaultGlobalCapUnits: 100,
  defaultWarnRemainingRatio: 0.2,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  repaired: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

interface ResolvedConfig {
  windowMs: number;
  perSourceCapUnits: number;
  globalCapUnits: number;
  warnRemainingRatio: number;
}

function positiveInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`source-retry-budget: invalid ${name} ${value}`);
  }
  return value;
}

function resolveConfig(config: SourceRetryBudgetConfig): ResolvedConfig {
  const windowMs = positiveInt(
    config.windowMs ?? SOURCE_RETRY_BUDGET_SNAPSHOT.defaultWindowMs,
    'windowMs',
  );
  const perSourceCapUnits = positiveInt(
    config.perSourceCapUnits ?? SOURCE_RETRY_BUDGET_SNAPSHOT.defaultPerSourceCapUnits,
    'perSourceCapUnits',
  );
  const globalCapUnits = positiveInt(
    config.globalCapUnits ?? SOURCE_RETRY_BUDGET_SNAPSHOT.defaultGlobalCapUnits,
    'globalCapUnits',
  );
  if (globalCapUnits < perSourceCapUnits) {
    throw new Error(
      `source-retry-budget: globalCapUnits ${globalCapUnits} below perSourceCapUnits ${perSourceCapUnits}`,
    );
  }
  const warnRemainingRatio =
    config.warnRemainingRatio ?? SOURCE_RETRY_BUDGET_SNAPSHOT.defaultWarnRemainingRatio;
  if (!Number.isFinite(warnRemainingRatio) || warnRemainingRatio < 0 || warnRemainingRatio > 1) {
    throw new Error(`source-retry-budget: invalid warnRemainingRatio ${warnRemainingRatio}`);
  }
  return { windowMs, perSourceCapUnits, globalCapUnits, warnRemainingRatio };
}

export function evaluateSourceRetryBudget(
  input: SourceRetryBudgetInput,
  config: SourceRetryBudgetConfig = {},
  enabled = false,
): SourceRetryBudgetSummary {
  const cfg = resolveConfig(config);
  if (!input.sourceId || !input.sourceId.trim()) {
    throw new Error('source-retry-budget: sourceId required');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) {
    throw new Error(`source-retry-budget: invalid now for ${input.sourceId}`);
  }
  const plannedCostUnits = positiveInt(input.plannedCostUnits ?? 1, 'plannedCostUnits');

  const seen = new Set<string>();
  for (const attempt of input.attempts) {
    if (!attempt.attemptId || !attempt.attemptId.trim()) {
      throw new Error('source-retry-budget: attemptId required');
    }
    if (seen.has(attempt.attemptId)) {
      throw new Error(`source-retry-budget: duplicate attemptId ${attempt.attemptId}, no double counting`);
    }
    seen.add(attempt.attemptId);
    if (!attempt.sourceId || !attempt.sourceId.trim()) {
      throw new Error(`source-retry-budget: attempt sourceId required for ${attempt.attemptId}`);
    }
    if (!attempt.evidenceRef || !attempt.evidenceRef.trim()) {
      throw new Error(
        `source-retry-budget: evidenceRef required for ${attempt.attemptId}, no evidence no counting`,
      );
    }
    if (!['success', 'failure', 'pending'].includes(attempt.outcome)) {
      throw new Error(`source-retry-budget: invalid outcome for ${attempt.attemptId}`);
    }
    positiveInt(attempt.costUnits ?? 1, 'costUnits');
    const atMs = Date.parse(attempt.at);
    if (!Number.isFinite(atMs)) {
      throw new Error(`source-retry-budget: invalid attempt at for ${attempt.attemptId}`);
    }
    if (atMs > nowMs) {
      throw new Error(`source-retry-budget: future attempt ${attempt.attemptId}`);
    }
  }

  const windowStartMs = nowMs - cfg.windowMs;
  const inWindow = input.attempts.filter((a) => Date.parse(a.at) > windowStartMs);
  const expiredAttemptCount = input.attempts.length - inWindow.length;
  const cost = (a: SourceRetryAttempt) => a.costUnits ?? 1;
  const perSourceUsedUnits = inWindow
    .filter((a) => a.sourceId === input.sourceId)
    .reduce((sum, a) => sum + cost(a), 0);
  const globalUsedUnits = inWindow.reduce((sum, a) => sum + cost(a), 0);
  const perSourceRemainingUnits = Math.max(0, cfg.perSourceCapUnits - perSourceUsedUnits);
  const globalRemainingUnits = Math.max(0, cfg.globalCapUnits - globalUsedUnits);
  const nextReplenishAt = inWindow.length
    ? new Date(Math.min(...inWindow.map((a) => Date.parse(a.at))) + cfg.windowMs).toISOString()
    : null;

  const base = {
    enabled,
    sourceId: input.sourceId,
    plannedCostUnits,
    perSourceUsedUnits,
    perSourceRemainingUnits,
    globalUsedUnits,
    globalRemainingUnits,
    windowAttemptCount: inWindow.length,
    expiredAttemptCount,
    nextReplenishAt,
    delivered: false as const,
    accepted: false as const,
    price: null,
    chainClosed: false as const,
  };

  if (input.attempts.length === 0) {
    return {
      ...base,
      state: 'unknown-no-evidence',
      retryAffordable: false,
      blockers: ['no-evidence'],
      passed: false,
    };
  }

  const blockers: string[] = [];
  if (plannedCostUnits > perSourceRemainingUnits) blockers.push('per-source-budget-exhausted');
  if (plannedCostUnits > globalRemainingUnits) blockers.push('global-budget-exhausted');
  if (!enabled) blockers.push('disabled-fail-closed');

  if (blockers.some((b) => b.endsWith('budget-exhausted'))) {
    return { ...base, state: 'exhausted', retryAffordable: false, blockers, passed: false };
  }

  const low =
    perSourceRemainingUnits / cfg.perSourceCapUnits <= cfg.warnRemainingRatio ||
    globalRemainingUnits / cfg.globalCapUnits <= cfg.warnRemainingRatio;
  return {
    ...base,
    state: low ? 'low' : 'available',
    retryAffordable: enabled,
    blockers,
    passed: enabled && !low,
  };
}

export function assertSourceRetryBudgetAvailable(
  summary: SourceRetryBudgetSummary,
  enabled = false,
): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-retry-budget: fail-closed, retry budget gate disabled');
  }
  if (!summary.retryAffordable) {
    throw new Error(
      `source-retry-budget: ${summary.sourceId} retry not affordable (state=${summary.state}, perSourceRemaining=${summary.perSourceRemainingUnits}, globalRemaining=${summary.globalRemainingUnits}, blockers=${summary.blockers.join(',')})`,
    );
  }
}

export function summarizeSourceRetryBudgets(
  summaries: SourceRetryBudgetSummary[],
  enabled = false,
): SourceRetryBudgetBatchSummary {
  const ids = summaries.map((s) => s.sourceId);
  if (new Set(ids).size !== ids.length) {
    throw new Error('source-retry-budget: duplicate sourceId in batch');
  }
  const by = (state: SourceRetryBudgetState) =>
    summaries.filter((s) => s.state === state).map((s) => s.sourceId);
  const availableSourceIds = by('available');
  return {
    enabled,
    total: summaries.length,
    availableSourceIds,
    lowSourceIds: by('low'),
    exhaustedSourceIds: by('exhausted'),
    unknownSourceIds: by('unknown-no-evidence'),
    passed: enabled && summaries.length > 0 && availableSourceIds.length === summaries.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
