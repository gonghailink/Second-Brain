// 意义引擎源并发口径 · 真接线新功能片 (liudi-new-s2w98-1225, 2026-12-25)
//
// 管"同一时刻能有几个抓取作业在飞":与速率限制分工——速率管
// 窗口内打了多少次/间隔多久,本片管在途作业占多少并发名额;
// 与重试预算分工——预算管窗口配额,本片管此刻的在飞量。
// - 双层名额同时算:单源并发上限与全队全局并发上限任一装不下
//   拟发作业恒挡并逐层点名,单源有空位不掩盖全局打满,全局有
//   空位不掩盖单源打满,防一个源把全队名额占光。
// - 名额计单位:作业 slotUnits 可注入(默认 1),大作业多占;
//   拟发单位超过任一层剩余恒挡,不透支不先发后记。
// - 只有 pending 占名额:completed/failed 已释放名额不占;
//   已完成作业须带 finishedAt 且不早于 startedAt,pending 带
//   finishedAt 是坏账直接抛,不猜它到底完没完。
// - 在途太久不明标 stale:pending 超过 staleAfterMs 逐件点名,
//   但不自动释放名额——它可能还在真跑,自动释放会超发;
//   stale 在场 passed 恒 false,须人工/探活另账确认后才释放。
// - 解挡时刻不编造:在途作业何时结束未知,被并发挡住时
//   nextSlotAt 恒 null,只报最老在途年龄供判读。
// - 低水位预警:任一层剩余比例 <= warnRemainingRatio 明标 low,
//   还能发但点名,不拿"还没打满"掩盖快满了。
// - 证据必填防双计:每件作业须 jobId+evidenceRef+startedAt,
//   jobId 重复/未来开始/坏单位直接抛。
// - 参数全可配不写死:默认值只是口径起点不冒充定版数值;
//   全局上限小于单源上限/坏 stale 线/坏比例直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常但
//   slotAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读并发不真抓、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进并发账冒充实测。

export interface SourceConcurrencyJob {
  jobId: string;
  sourceId: string;
  /** pending 占并发名额;completed/failed 已释放。 */
  status: 'pending' | 'completed' | 'failed';
  /** 本作业占名额单位,可注入须正整数;默认 1。 */
  slotUnits?: number;
  evidenceRef: string;
  startedAt: string;
  /** completed/failed 必填且不早于 startedAt;pending 不得带。 */
  finishedAt?: string;
}

export interface SourceConcurrencyInput {
  sourceId: string;
  /** 全队作业账(含其它源),全局名额据此算;单源只计本源。 */
  jobs: SourceConcurrencyJob[];
  /** 拟发作业占名额单位,可注入须正整数;默认 1。 */
  plannedSlotUnits?: number;
  now: string;
}

export interface SourceConcurrencyConfig {
  perSourceCapUnits?: number;
  globalCapUnits?: number;
  /** pending 超过此时长标 stale,可配须正整数;默认 30 分钟只是口径起点。 */
  staleAfterMs?: number;
  /** 任一层剩余比例 <= 此值标 low,可配 0..1;默认 0.2 只是口径起点。 */
  warnRemainingRatio?: number;
}

export type SourceConcurrencyState = 'available' | 'low' | 'full' | 'unknown-no-evidence';

export interface SourceConcurrencySummary {
  enabled: boolean;
  sourceId: string;
  state: SourceConcurrencyState;
  plannedSlotUnits: number;
  perSourceInFlightUnits: number;
  perSourceRemainingUnits: number;
  globalInFlightUnits: number;
  globalRemainingUnits: number;
  pendingJobCount: number;
  /** 在途太久逐件点名;stale 不自动释放名额。 */
  staleJobIds: string[];
  /** 最老在途作业年龄;无在途恒 null 不垫数。 */
  oldestPendingAgeMs: number | null;
  /** 关着/打满/未知恒 false,不垫放行。 */
  slotAllowed: boolean;
  /** 可发恒为 now;被并发挡/未知恒 null 不编造解挡时刻。 */
  nextSlotAt: string | null;
  blockers: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceConcurrencyBatchSummary {
  enabled: boolean;
  total: number;
  availableSourceIds: string[];
  lowSourceIds: string[];
  fullSourceIds: string[];
  unknownSourceIds: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const SOURCE_CONCURRENCY_SNAPSHOT = {
  defaultEnabled: false,
  states: ['available', 'low', 'full', 'unknown-no-evidence'],
  evidenceRequired: true,
  emptyIsPass: false,
  onlyPendingConsumesSlots: true,
  staleAutoReleasesSlot: false,
  overdraftAllowed: false,
  defaultPerSourceCapUnits: 2,
  defaultGlobalCapUnits: 12,
  defaultStaleAfterMs: 30 * 60 * 1000,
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
  perSourceCapUnits: number;
  globalCapUnits: number;
  staleAfterMs: number;
  warnRemainingRatio: number;
}

function positiveInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`source-concurrency: invalid ${name} ${value}`);
  }
  return value;
}

function resolveConfig(config: SourceConcurrencyConfig): ResolvedConfig {
  const perSourceCapUnits = positiveInt(
    config.perSourceCapUnits ?? SOURCE_CONCURRENCY_SNAPSHOT.defaultPerSourceCapUnits,
    'perSourceCapUnits',
  );
  const globalCapUnits = positiveInt(
    config.globalCapUnits ?? SOURCE_CONCURRENCY_SNAPSHOT.defaultGlobalCapUnits,
    'globalCapUnits',
  );
  if (globalCapUnits < perSourceCapUnits) {
    throw new Error(
      `source-concurrency: globalCapUnits ${globalCapUnits} below perSourceCapUnits ${perSourceCapUnits}`,
    );
  }
  const staleAfterMs = positiveInt(
    config.staleAfterMs ?? SOURCE_CONCURRENCY_SNAPSHOT.defaultStaleAfterMs,
    'staleAfterMs',
  );
  const warnRemainingRatio =
    config.warnRemainingRatio ?? SOURCE_CONCURRENCY_SNAPSHOT.defaultWarnRemainingRatio;
  if (!Number.isFinite(warnRemainingRatio) || warnRemainingRatio < 0 || warnRemainingRatio > 1) {
    throw new Error(`source-concurrency: invalid warnRemainingRatio ${warnRemainingRatio}`);
  }
  return { perSourceCapUnits, globalCapUnits, staleAfterMs, warnRemainingRatio };
}

export function evaluateSourceConcurrency(
  input: SourceConcurrencyInput,
  config: SourceConcurrencyConfig = {},
  enabled = false,
): SourceConcurrencySummary {
  const cfg = resolveConfig(config);
  if (!input.sourceId || !input.sourceId.trim()) {
    throw new Error('source-concurrency: sourceId required');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) {
    throw new Error(`source-concurrency: invalid now for ${input.sourceId}`);
  }
  const plannedSlotUnits = positiveInt(input.plannedSlotUnits ?? 1, 'plannedSlotUnits');

  const seen = new Set<string>();
  for (const job of input.jobs) {
    if (!job.jobId || !job.jobId.trim()) {
      throw new Error('source-concurrency: jobId required');
    }
    if (seen.has(job.jobId)) {
      throw new Error(`source-concurrency: duplicate jobId ${job.jobId}, no double counting`);
    }
    seen.add(job.jobId);
    if (!job.sourceId || !job.sourceId.trim()) {
      throw new Error(`source-concurrency: job sourceId required for ${job.jobId}`);
    }
    if (!job.evidenceRef || !job.evidenceRef.trim()) {
      throw new Error(
        `source-concurrency: evidenceRef required for ${job.jobId}, no evidence no counting`,
      );
    }
    if (!['pending', 'completed', 'failed'].includes(job.status)) {
      throw new Error(`source-concurrency: invalid status for ${job.jobId}`);
    }
    positiveInt(job.slotUnits ?? 1, 'slotUnits');
    const startedMs = Date.parse(job.startedAt);
    if (!Number.isFinite(startedMs)) {
      throw new Error(`source-concurrency: invalid startedAt for ${job.jobId}`);
    }
    if (startedMs > nowMs) {
      throw new Error(`source-concurrency: future job ${job.jobId}`);
    }
    if (job.status === 'pending') {
      if (job.finishedAt !== undefined) {
        throw new Error(
          `source-concurrency: pending job ${job.jobId} must not carry finishedAt, no guessing`,
        );
      }
    } else {
      if (!job.finishedAt) {
        throw new Error(
          `source-concurrency: finishedAt required for ${job.status} job ${job.jobId}, no evidence slot released`,
        );
      }
      const finishedMs = Date.parse(job.finishedAt);
      if (!Number.isFinite(finishedMs) || finishedMs < startedMs || finishedMs > nowMs) {
        throw new Error(`source-concurrency: invalid finishedAt for ${job.jobId}`);
      }
    }
  }

  const units = (j: SourceConcurrencyJob) => j.slotUnits ?? 1;
  const pending = input.jobs.filter((j) => j.status === 'pending');
  const perSourceInFlightUnits = pending
    .filter((j) => j.sourceId === input.sourceId)
    .reduce((sum, j) => sum + units(j), 0);
  const globalInFlightUnits = pending.reduce((sum, j) => sum + units(j), 0);
  const perSourceRemainingUnits = Math.max(0, cfg.perSourceCapUnits - perSourceInFlightUnits);
  const globalRemainingUnits = Math.max(0, cfg.globalCapUnits - globalInFlightUnits);
  const staleJobIds = pending
    .filter((j) => nowMs - Date.parse(j.startedAt) > cfg.staleAfterMs)
    .map((j) => j.jobId);
  const oldestPendingAgeMs = pending.length
    ? nowMs - Math.min(...pending.map((j) => Date.parse(j.startedAt)))
    : null;

  const base = {
    enabled,
    sourceId: input.sourceId,
    plannedSlotUnits,
    perSourceInFlightUnits,
    perSourceRemainingUnits,
    globalInFlightUnits,
    globalRemainingUnits,
    pendingJobCount: pending.length,
    staleJobIds,
    oldestPendingAgeMs,
    delivered: false as const,
    accepted: false as const,
    price: null,
    chainClosed: false as const,
  };

  if (input.jobs.length === 0) {
    return {
      ...base,
      state: 'unknown-no-evidence',
      slotAllowed: false,
      nextSlotAt: null,
      blockers: ['no-evidence'],
      passed: false,
    };
  }

  const blockers: string[] = [];
  if (plannedSlotUnits > perSourceRemainingUnits) blockers.push('per-source-concurrency-full');
  if (plannedSlotUnits > globalRemainingUnits) blockers.push('global-concurrency-full');
  if (staleJobIds.length > 0) blockers.push('stale-pending-jobs');
  if (!enabled) blockers.push('disabled-fail-closed');

  if (blockers.some((b) => b.endsWith('concurrency-full'))) {
    return { ...base, state: 'full', slotAllowed: false, nextSlotAt: null, blockers, passed: false };
  }

  const low =
    perSourceRemainingUnits / cfg.perSourceCapUnits <= cfg.warnRemainingRatio ||
    globalRemainingUnits / cfg.globalCapUnits <= cfg.warnRemainingRatio;
  return {
    ...base,
    state: low ? 'low' : 'available',
    slotAllowed: enabled,
    nextSlotAt: new Date(nowMs).toISOString(),
    blockers,
    passed: enabled && !low && staleJobIds.length === 0,
  };
}

export function assertSourceConcurrencySlotAllowed(
  summary: SourceConcurrencySummary,
  enabled = false,
): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-concurrency: fail-closed, concurrency gate disabled');
  }
  if (!summary.slotAllowed) {
    throw new Error(
      `source-concurrency: ${summary.sourceId} slot not allowed (state=${summary.state}, perSourceRemaining=${summary.perSourceRemainingUnits}, globalRemaining=${summary.globalRemainingUnits}, stale=${summary.staleJobIds.join(',')}, blockers=${summary.blockers.join(',')})`,
    );
  }
}

export function summarizeSourceConcurrencies(
  summaries: SourceConcurrencySummary[],
  enabled = false,
): SourceConcurrencyBatchSummary {
  const ids = summaries.map((s) => s.sourceId);
  if (new Set(ids).size !== ids.length) {
    throw new Error('source-concurrency: duplicate sourceId in batch');
  }
  const by = (state: SourceConcurrencyState) =>
    summaries.filter((s) => s.state === state).map((s) => s.sourceId);
  const availableSourceIds = by('available');
  return {
    enabled,
    total: summaries.length,
    availableSourceIds,
    lowSourceIds: by('low'),
    fullSourceIds: by('full'),
    unknownSourceIds: by('unknown-no-evidence'),
    passed: enabled && summaries.length > 0 && availableSourceIds.length === summaries.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
