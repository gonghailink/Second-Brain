// 意义引擎源退避口径 · 真接线新功能片 (liudi-new-s2w95-1225, 2026-12-25)
//
// 管"一个源失败后隔多久才许再试、连败越久退得越远、退到哪停":
// 与熔断片分工——熔断管停打/探活三态,本片管每次失败后的等待
// 时长排程;与限流台账分工——台账管源方明示窗口入账防绕,本片
// 把源方 Retry-After 当不可缩短的下限并入退避计算。
// - 指数退避:第 n 次连续失败等待 base×multiplier^(n-1),封顶
//   maxDelayMs;成功清连续失败账,下次失败从 base 重新起算,
//   不拿历史失败永久惩罚已恢复的源。
// - Retry-After 是下限不是建议:末次失败带源方明示 retryAfterMs
//   时,等待恒取 max(计算退避, retryAfterMs),哪怕超过自家封顶
//   也照源方的来并明标 basis,不许用自家排程把源方窗口算短。
// - 抖动只许注入不许偷随机:jitterRatio 由调用方注入(0..1),
//   同输入恒同排程可复现可审计;本片不调用随机数冒充抖动。
// - 连败达上限恒 exhausted:不再自动重试、不报假 nextRetryAt,
//   须走备选切换/熔断探活/人工另账,不无限退避无限打。
// - 事件须有证据:每件成功/失败须 evidenceRef+at,失败须失败类,
//   成功不得带失败类/Retry-After;无事件恒 unknown-no-evidence
//   不冒充可立即重试。事件乱序/未来/异源直接抛。
// - 参数全可配不写死:默认值只是口径起点不冒充定版数值;
//   坏配置(非正/封顶小于基数/倍率小于 1/抖动越界)直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常但
//   retryAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读排程不真抓、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进退避冒充实测。

export type SourceBackoffFailureKind = 'disconnected' | 'throttled' | 'error' | 'empty';

export interface SourceBackoffEvent {
  sourceId: string;
  outcome: 'success' | 'failure';
  /** outcome=failure 时必填;success 时不得带,防账面矛盾。 */
  failureKind?: SourceBackoffFailureKind;
  /** 源方明示 Retry-After 毫秒,仅 failure 可带;是等待下限。 */
  retryAfterMs?: number;
  /** 事件证据指针必填,无证据不计数。 */
  evidenceRef: string;
  at: string;
}

export interface SourceBackoffInput {
  sourceId: string;
  events: SourceBackoffEvent[];
  /** 判读时刻,必填,不拿系统时钟冒充证据时刻。 */
  now: string;
}

export interface SourceBackoffConfig {
  /** 首次连续失败等待毫秒,可配;默认 60 秒只是口径起点。 */
  baseDelayMs?: number;
  /** 指数倍率,可配须 >=1;默认 2 只是口径起点。 */
  multiplier?: number;
  /** 自家计算退避封顶毫秒,可配;默认 30 分钟只是口径起点。 */
  maxDelayMs?: number;
  /** 连续失败达此数恒 exhausted,可配;默认 5 只是口径起点。 */
  maxConsecutiveFailures?: number;
  /** 注入抖动比例 0..1,默认 0;同输入恒同排程,不偷随机。 */
  jitterRatio?: number;
}

export type SourceBackoffState =
  | 'ready'
  | 'backing-off'
  | 'retry-due'
  | 'exhausted'
  | 'unknown-no-evidence';

export type SourceBackoffBasis = 'none' | 'exponential' | 'capped' | 'retry-after-floor';

export interface SourceBackoffSummary {
  enabled: boolean;
  sourceId: string;
  state: SourceBackoffState;
  /** 关着/backing-off/exhausted/unknown 恒 false,不垫放行。 */
  retryAllowed: boolean;
  consecutiveFailures: number;
  /** 本轮应等待毫秒;ready 为 0,unknown 为 null 不垫数。 */
  delayMs: number | null;
  /** 抖动与封顶前的指数原值;无失败账为 null。 */
  rawDelayMs: number | null;
  basis: SourceBackoffBasis;
  /** 源方 Retry-After 把等待顶过自家封顶时 true,明标不掩盖。 */
  exceedsCapDueToRetryAfter: boolean;
  /** 下一可重试时刻;ready/exhausted/unknown 恒 null 不垫日期。 */
  nextRetryAt: string | null;
  remainingMs: number | null;
  lastEventAt: string | null;
  evidenceCount: number;
  blockers: string[];
  /** 开着且 ready 才 true;retry-due 只是许再试,不算已恢复。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceBackoffBatchSummary {
  enabled: boolean;
  total: number;
  readySourceIds: string[];
  backingOffSourceIds: string[];
  retryDueSourceIds: string[];
  exhaustedSourceIds: string[];
  unknownSourceIds: string[];
  /** 空批恒 false;全 ready 且开着才 true。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const SOURCE_BACKOFF_SNAPSHOT = {
  defaultEnabled: false,
  states: ['ready', 'backing-off', 'retry-due', 'exhausted', 'unknown-no-evidence'],
  evidenceRequired: true,
  emptyIsPass: false,
  successResetsBackoff: true,
  retryAfterIsFloor: true,
  jitterInjectedNotRandom: true,
  defaultBaseDelayMs: 60 * 1000,
  defaultMultiplier: 2,
  defaultMaxDelayMs: 30 * 60 * 1000,
  defaultMaxConsecutiveFailures: 5,
  defaultJitterRatio: 0,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  repaired: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

const FAILURE_KINDS: SourceBackoffFailureKind[] = ['disconnected', 'throttled', 'error', 'empty'];

interface ResolvedConfig {
  baseDelayMs: number;
  multiplier: number;
  maxDelayMs: number;
  maxConsecutiveFailures: number;
  jitterRatio: number;
}

function positiveInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`source-backoff: invalid ${name} ${value}`);
  }
  return value;
}

function resolveConfig(config: SourceBackoffConfig): ResolvedConfig {
  const baseDelayMs = positiveInt(
    config.baseDelayMs ?? SOURCE_BACKOFF_SNAPSHOT.defaultBaseDelayMs,
    'baseDelayMs',
  );
  const maxDelayMs = positiveInt(
    config.maxDelayMs ?? SOURCE_BACKOFF_SNAPSHOT.defaultMaxDelayMs,
    'maxDelayMs',
  );
  if (maxDelayMs < baseDelayMs) {
    throw new Error(`source-backoff: maxDelayMs ${maxDelayMs} below baseDelayMs ${baseDelayMs}`);
  }
  const multiplier = config.multiplier ?? SOURCE_BACKOFF_SNAPSHOT.defaultMultiplier;
  if (!Number.isFinite(multiplier) || multiplier < 1) {
    throw new Error(`source-backoff: invalid multiplier ${multiplier}`);
  }
  const maxConsecutiveFailures = positiveInt(
    config.maxConsecutiveFailures ?? SOURCE_BACKOFF_SNAPSHOT.defaultMaxConsecutiveFailures,
    'maxConsecutiveFailures',
  );
  const jitterRatio = config.jitterRatio ?? SOURCE_BACKOFF_SNAPSHOT.defaultJitterRatio;
  if (!Number.isFinite(jitterRatio) || jitterRatio < 0 || jitterRatio > 1) {
    throw new Error(`source-backoff: invalid jitterRatio ${jitterRatio}`);
  }
  return { baseDelayMs, multiplier, maxDelayMs, maxConsecutiveFailures, jitterRatio };
}

/** 第 n 次连续失败(n>=1)的指数原值,迭代封顶防溢出。 */
function rawDelayFor(consecutiveFailures: number, cfg: ResolvedConfig): number {
  let raw = cfg.baseDelayMs;
  for (let i = 1; i < consecutiveFailures; i += 1) {
    raw = Math.round(raw * cfg.multiplier);
    if (raw >= cfg.maxDelayMs) return raw;
  }
  return raw;
}

function computedDelay(
  consecutiveFailures: number,
  cfg: ResolvedConfig,
): { rawDelayMs: number; delayMs: number; capped: boolean } {
  const rawDelayMs = rawDelayFor(consecutiveFailures, cfg);
  const jittered = rawDelayMs + Math.floor(rawDelayMs * cfg.jitterRatio);
  const delayMs = Math.min(cfg.maxDelayMs, jittered);
  return { rawDelayMs, delayMs, capped: jittered > cfg.maxDelayMs };
}

/**
 * 前 attempts 次连续失败的等待排程(不含源方 Retry-After 下限),
 * 供选参数时对照;排程本身不算已重试。
 */
export function backoffSchedule(
  attempts: number,
  config: SourceBackoffConfig = {},
): number[] {
  if (!Number.isInteger(attempts) || attempts <= 0) {
    throw new Error(`source-backoff: invalid attempts ${attempts}`);
  }
  const cfg = resolveConfig(config);
  return Array.from({ length: attempts }, (_, i) => computedDelay(i + 1, cfg).delayMs);
}

export function evaluateSourceBackoff(
  input: SourceBackoffInput,
  config: SourceBackoffConfig = {},
  enabled = false,
): SourceBackoffSummary {
  const cfg = resolveConfig(config);
  if (!input.sourceId || !input.sourceId.trim()) {
    throw new Error('source-backoff: sourceId required');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) {
    throw new Error(`source-backoff: invalid now for ${input.sourceId}`);
  }

  let prevMs = -Infinity;
  for (const event of input.events) {
    if (event.sourceId !== input.sourceId) {
      throw new Error(`source-backoff: event source ${event.sourceId} is not ${input.sourceId}`);
    }
    if (!event.evidenceRef || !event.evidenceRef.trim()) {
      throw new Error(
        `source-backoff: evidenceRef required for ${input.sourceId}, no evidence no counting`,
      );
    }
    const atMs = Date.parse(event.at);
    if (!Number.isFinite(atMs)) {
      throw new Error(`source-backoff: invalid event at for ${input.sourceId}`);
    }
    if (atMs > nowMs) {
      throw new Error(`source-backoff: future event for ${input.sourceId}`);
    }
    if (atMs < prevMs) {
      throw new Error(`source-backoff: events out of order for ${input.sourceId}`);
    }
    prevMs = atMs;
    if (event.outcome === 'failure') {
      if (!event.failureKind || !FAILURE_KINDS.includes(event.failureKind)) {
        throw new Error(`source-backoff: invalid failureKind for ${input.sourceId}`);
      }
      if (event.retryAfterMs !== undefined) {
        positiveInt(event.retryAfterMs, 'retryAfterMs');
      }
    } else if (event.outcome === 'success') {
      if (event.failureKind !== undefined || event.retryAfterMs !== undefined) {
        throw new Error(
          `source-backoff: success event must not carry failureKind/retryAfterMs for ${input.sourceId}`,
        );
      }
    } else {
      throw new Error(`source-backoff: invalid outcome for ${input.sourceId}`);
    }
  }

  const base = {
    sourceId: input.sourceId,
    evidenceCount: input.events.length,
    lastEventAt: input.events.length ? input.events[input.events.length - 1].at : null,
    delivered: false as const,
    accepted: false as const,
    price: null,
    chainClosed: false as const,
  };

  if (input.events.length === 0) {
    return {
      ...base,
      enabled,
      state: 'unknown-no-evidence',
      retryAllowed: false,
      consecutiveFailures: 0,
      delayMs: null,
      rawDelayMs: null,
      basis: 'none',
      exceedsCapDueToRetryAfter: false,
      nextRetryAt: null,
      remainingMs: null,
      blockers: ['no-evidence'],
      passed: false,
    };
  }

  let consecutiveFailures = 0;
  let lastFailure: SourceBackoffEvent | null = null;
  for (const event of input.events) {
    if (event.outcome === 'success') {
      consecutiveFailures = 0;
      lastFailure = null;
    } else {
      consecutiveFailures += 1;
      lastFailure = event;
    }
  }

  if (consecutiveFailures === 0 || lastFailure === null) {
    return {
      ...base,
      enabled,
      state: 'ready',
      retryAllowed: enabled,
      consecutiveFailures: 0,
      delayMs: 0,
      rawDelayMs: null,
      basis: 'none',
      exceedsCapDueToRetryAfter: false,
      nextRetryAt: null,
      remainingMs: 0,
      blockers: enabled ? [] : ['disabled-fail-closed'],
      passed: enabled,
    };
  }

  const { rawDelayMs, delayMs: ownDelayMs, capped } = computedDelay(consecutiveFailures, cfg);
  const retryAfterMs = lastFailure.retryAfterMs ?? null;
  const floorWins = retryAfterMs !== null && retryAfterMs > ownDelayMs;
  const delayMs = floorWins ? retryAfterMs : ownDelayMs;
  const basis: SourceBackoffBasis = floorWins
    ? 'retry-after-floor'
    : capped
      ? 'capped'
      : 'exponential';
  const exceedsCapDueToRetryAfter = floorWins && delayMs > cfg.maxDelayMs;
  const nextRetryMs = Date.parse(lastFailure.at) + delayMs;

  if (consecutiveFailures >= cfg.maxConsecutiveFailures) {
    return {
      ...base,
      enabled,
      state: 'exhausted',
      retryAllowed: false,
      consecutiveFailures,
      delayMs,
      rawDelayMs,
      basis,
      exceedsCapDueToRetryAfter,
      nextRetryAt: null,
      remainingMs: null,
      blockers: ['max-consecutive-failures-reached'],
      passed: false,
    };
  }

  if (nowMs < nextRetryMs) {
    return {
      ...base,
      enabled,
      state: 'backing-off',
      retryAllowed: false,
      consecutiveFailures,
      delayMs,
      rawDelayMs,
      basis,
      exceedsCapDueToRetryAfter,
      nextRetryAt: new Date(nextRetryMs).toISOString(),
      remainingMs: nextRetryMs - nowMs,
      blockers: ['backing-off'],
      passed: false,
    };
  }

  return {
    ...base,
    enabled,
    state: 'retry-due',
    retryAllowed: enabled,
    consecutiveFailures,
    delayMs,
    rawDelayMs,
    basis,
    exceedsCapDueToRetryAfter,
    nextRetryAt: new Date(nextRetryMs).toISOString(),
    remainingMs: 0,
    blockers: enabled ? ['retry-due-not-recovered'] : ['disabled-fail-closed'],
    passed: false,
  };
}

export function assertSourceRetryAllowed(
  summary: SourceBackoffSummary,
  enabled = false,
): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-backoff: fail-closed, backoff gate disabled');
  }
  if (summary.state === 'backing-off') {
    throw new Error(
      `source-backoff: ${summary.sourceId} backing off, retry at ${summary.nextRetryAt}`,
    );
  }
  if (summary.state === 'exhausted') {
    throw new Error(
      `source-backoff: ${summary.sourceId} exhausted after ${summary.consecutiveFailures} consecutive failures, no automatic retry`,
    );
  }
  if (summary.state === 'unknown-no-evidence') {
    throw new Error(`source-backoff: ${summary.sourceId} no evidence, not assumed retryable`);
  }
  if (!summary.retryAllowed) {
    throw new Error(
      `source-backoff: ${summary.sourceId} not allowed (state=${summary.state}, blockers=${summary.blockers.join(',')})`,
    );
  }
}

export function summarizeSourceBackoffs(
  summaries: SourceBackoffSummary[],
  enabled = false,
): SourceBackoffBatchSummary {
  const ids = summaries.map((s) => s.sourceId);
  if (new Set(ids).size !== ids.length) {
    throw new Error('source-backoff: duplicate sourceId in batch');
  }
  const by = (state: SourceBackoffState) =>
    summaries.filter((s) => s.state === state).map((s) => s.sourceId);
  const readySourceIds = by('ready');
  return {
    enabled,
    total: summaries.length,
    readySourceIds,
    backingOffSourceIds: by('backing-off'),
    retryDueSourceIds: by('retry-due'),
    exhaustedSourceIds: by('exhausted'),
    unknownSourceIds: by('unknown-no-evidence'),
    passed: enabled && summaries.length > 0 && readySourceIds.length === summaries.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
