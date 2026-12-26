// 意义引擎源熔断口径 · 真接线新功能片 (liudi-new-s2w94-1225, 2026-12-25)
//
// 管"一个源连续失败到什么程度该熔断停打、停多久、什么时候许探活":
// - 三态机:closed(正常放行)→ 窗口内失败达阈值 → open(熔断,
//   恒不放行,报 retryAt)→ 冷却到期 → half-open(只许限量探活,
//   探活成功回 closed 并清失败账,探活失败立刻重新 open 另起冷却)。
//   不拿"再试一次说不定好了"无限打一个已坏的源,也不熔断后
//   永远不给恢复机会。
// - 事件须有证据:每件成功/失败事件须带 evidenceRef+at,失败须带
//   失败类(disconnected/throttled/error/empty);无证据不计数、
//   不熔断也不洗白。事件须按时间序、不得在未来、不得属于别的源,
//   熔断冷却期内出现的事件视为绕过熔断直接抛,不替它圆账。
// - 无事件不等于健康:空事件恒 unknown-no-evidence 不放行,
//   不拿"没记录到失败"冒充源正常。成功清窗口失败账与连续失败数。
// - 阈值/窗口/冷却/探活上限全可配不写死:默认值只是口径起点
//   不冒充定版数值;坏配置(非正整数)直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常但
//   requestAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读熔断不真抓、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进熔断冒充实测。

export type SourceCircuitFailureKind = 'disconnected' | 'throttled' | 'error' | 'empty';

export interface SourceCircuitEvent {
  sourceId: string;
  outcome: 'success' | 'failure';
  /** outcome=failure 时必填;success 时不得带,防账面矛盾。 */
  failureKind?: SourceCircuitFailureKind;
  /** 事件证据指针必填,无证据不计数。 */
  evidenceRef: string;
  at: string;
}

export interface SourceCircuitBreakerInput {
  sourceId: string;
  events: SourceCircuitEvent[];
  /** 判读时刻,必填,不拿系统时钟冒充证据时刻。 */
  now: string;
  /** 本轮 half-open 已用探活次数,默认 0。 */
  probesAlreadyUsed?: number;
}

export interface SourceCircuitBreakerConfig {
  /** 窗口内失败达此数熔断,可配;默认 3 只是口径起点。 */
  failureThreshold?: number;
  /** 失败计数窗口毫秒,可配;默认 10 分钟只是口径起点。 */
  windowMs?: number;
  /** 熔断冷却毫秒,可配;默认 30 分钟只是口径起点。 */
  cooldownMs?: number;
  /** half-open 最多探活次数,可配;默认 1 只是口径起点。 */
  halfOpenMaxProbes?: number;
}

export type SourceCircuitState = 'closed' | 'open' | 'half-open' | 'unknown-no-evidence';

export interface SourceCircuitBreakerSummary {
  enabled: boolean;
  sourceId: string;
  state: SourceCircuitState;
  /** 关着/open/unknown/探活耗尽恒 false,不垫放行。 */
  requestAllowed: boolean;
  /** half-open 且探活名额未耗尽才 true。 */
  probeAllowed: boolean;
  probesRemaining: number;
  /** 判读时刻窗口内失败数(closed 时按 now 剪枝)。 */
  failuresInWindow: number;
  consecutiveFailures: number;
  failureThreshold: number;
  /** open 时冷却到期时刻;其余状态恒 null 不垫日期。 */
  retryAt: string | null;
  retryAfterMs: number | null;
  lastEventAt: string | null;
  evidenceCount: number;
  blockers: string[];
  /** 开着且 closed 才 true;half-open 未探活成功不算恢复。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceCircuitBreakerBatchSummary {
  enabled: boolean;
  total: number;
  closedSourceIds: string[];
  openSourceIds: string[];
  halfOpenSourceIds: string[];
  unknownSourceIds: string[];
  /** 空批恒 false;全 closed 且开着才 true。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const SOURCE_CIRCUIT_BREAKER_SNAPSHOT = {
  defaultEnabled: false,
  states: ['closed', 'open', 'half-open', 'unknown-no-evidence'],
  evidenceRequired: true,
  emptyIsPass: false,
  probeSuccessCloses: true,
  probeFailureReopens: true,
  defaultFailureThreshold: 3,
  defaultWindowMs: 10 * 60 * 1000,
  defaultCooldownMs: 30 * 60 * 1000,
  defaultHalfOpenMaxProbes: 1,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  repaired: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

const FAILURE_KINDS: SourceCircuitFailureKind[] = ['disconnected', 'throttled', 'error', 'empty'];

function positiveInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`source-circuit-breaker: invalid ${name} ${value}`);
  }
  return value;
}

export function evaluateSourceCircuitBreaker(
  input: SourceCircuitBreakerInput,
  config: SourceCircuitBreakerConfig = {},
  enabled = false,
): SourceCircuitBreakerSummary {
  const failureThreshold = positiveInt(
    config.failureThreshold ?? SOURCE_CIRCUIT_BREAKER_SNAPSHOT.defaultFailureThreshold,
    'failureThreshold',
  );
  const windowMs = positiveInt(
    config.windowMs ?? SOURCE_CIRCUIT_BREAKER_SNAPSHOT.defaultWindowMs,
    'windowMs',
  );
  const cooldownMs = positiveInt(
    config.cooldownMs ?? SOURCE_CIRCUIT_BREAKER_SNAPSHOT.defaultCooldownMs,
    'cooldownMs',
  );
  const halfOpenMaxProbes = positiveInt(
    config.halfOpenMaxProbes ?? SOURCE_CIRCUIT_BREAKER_SNAPSHOT.defaultHalfOpenMaxProbes,
    'halfOpenMaxProbes',
  );
  const probesAlreadyUsed = input.probesAlreadyUsed ?? 0;
  if (!Number.isInteger(probesAlreadyUsed) || probesAlreadyUsed < 0) {
    throw new Error(`source-circuit-breaker: invalid probesAlreadyUsed ${probesAlreadyUsed}`);
  }
  if (!input.sourceId || !input.sourceId.trim()) {
    throw new Error('source-circuit-breaker: sourceId required');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) {
    throw new Error(`source-circuit-breaker: invalid now for ${input.sourceId}`);
  }

  let prevMs = -Infinity;
  for (const event of input.events) {
    if (event.sourceId !== input.sourceId) {
      throw new Error(
        `source-circuit-breaker: event source ${event.sourceId} is not ${input.sourceId}`,
      );
    }
    if (!event.evidenceRef || !event.evidenceRef.trim()) {
      throw new Error(
        `source-circuit-breaker: evidenceRef required for ${input.sourceId}, no evidence no counting`,
      );
    }
    const atMs = Date.parse(event.at);
    if (!Number.isFinite(atMs)) {
      throw new Error(`source-circuit-breaker: invalid event at for ${input.sourceId}`);
    }
    if (atMs > nowMs) {
      throw new Error(`source-circuit-breaker: future event for ${input.sourceId}`);
    }
    if (atMs < prevMs) {
      throw new Error(`source-circuit-breaker: events out of order for ${input.sourceId}`);
    }
    prevMs = atMs;
    if (event.outcome === 'failure') {
      if (!event.failureKind || !FAILURE_KINDS.includes(event.failureKind)) {
        throw new Error(`source-circuit-breaker: invalid failureKind for ${input.sourceId}`);
      }
    } else if (event.outcome === 'success') {
      if (event.failureKind !== undefined) {
        throw new Error(
          `source-circuit-breaker: success event must not carry failureKind for ${input.sourceId}`,
        );
      }
    } else {
      throw new Error(`source-circuit-breaker: invalid outcome for ${input.sourceId}`);
    }
  }

  const base = {
    sourceId: input.sourceId,
    failureThreshold,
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
      requestAllowed: false,
      probeAllowed: false,
      probesRemaining: 0,
      failuresInWindow: 0,
      consecutiveFailures: 0,
      retryAt: null,
      retryAfterMs: null,
      blockers: ['no-evidence'],
      passed: false,
    };
  }

  let state: 'closed' | 'open' = 'closed';
  let openUntilMs: number | null = null;
  let failureTimes: number[] = [];
  let consecutiveFailures = 0;

  for (const event of input.events) {
    const atMs = Date.parse(event.at);
    if (state === 'open' && openUntilMs !== null) {
      if (atMs < openUntilMs) {
        throw new Error(
          `source-circuit-breaker: event during open cooldown for ${input.sourceId}, breaker bypassed`,
        );
      }
      // 冷却到期后的第一件事件即探活结果。
      if (event.outcome === 'success') {
        state = 'closed';
        openUntilMs = null;
        failureTimes = [];
        consecutiveFailures = 0;
      } else {
        openUntilMs = atMs + cooldownMs;
        failureTimes = [atMs];
        consecutiveFailures += 1;
      }
      continue;
    }
    if (event.outcome === 'success') {
      failureTimes = [];
      consecutiveFailures = 0;
      continue;
    }
    failureTimes = failureTimes.filter((t) => atMs - t < windowMs);
    failureTimes.push(atMs);
    consecutiveFailures += 1;
    if (failureTimes.length >= failureThreshold) {
      state = 'open';
      openUntilMs = atMs + cooldownMs;
    }
  }

  if (state === 'open' && openUntilMs !== null && nowMs < openUntilMs) {
    return {
      ...base,
      enabled,
      state: 'open',
      requestAllowed: false,
      probeAllowed: false,
      probesRemaining: 0,
      failuresInWindow: failureTimes.length,
      consecutiveFailures,
      retryAt: new Date(openUntilMs).toISOString(),
      retryAfterMs: openUntilMs - nowMs,
      blockers: ['circuit-open'],
      passed: false,
    };
  }

  if (state === 'open' && openUntilMs !== null) {
    const probesRemaining = Math.max(0, halfOpenMaxProbes - probesAlreadyUsed);
    const probeAllowed = enabled && probesRemaining > 0;
    return {
      ...base,
      enabled,
      state: 'half-open',
      requestAllowed: probeAllowed,
      probeAllowed,
      probesRemaining,
      failuresInWindow: failureTimes.length,
      consecutiveFailures,
      retryAt: null,
      retryAfterMs: null,
      blockers: probesRemaining > 0 ? ['half-open-probe-pending'] : ['probe-limit-exhausted'],
      passed: false,
    };
  }

  const failuresInWindow = failureTimes.filter((t) => nowMs - t < windowMs).length;
  return {
    ...base,
    enabled,
    state: 'closed',
    requestAllowed: enabled,
    probeAllowed: false,
    probesRemaining: 0,
    failuresInWindow,
    consecutiveFailures,
    retryAt: null,
    retryAfterMs: null,
    blockers: enabled ? [] : ['disabled-fail-closed'],
    passed: enabled,
  };
}

export function assertSourceRequestAllowed(
  summary: SourceCircuitBreakerSummary,
  enabled = false,
): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-circuit-breaker: fail-closed, circuit breaker gate disabled');
  }
  if (summary.state === 'open') {
    throw new Error(
      `source-circuit-breaker: ${summary.sourceId} circuit open, retry at ${summary.retryAt}`,
    );
  }
  if (summary.state === 'unknown-no-evidence') {
    throw new Error(`source-circuit-breaker: ${summary.sourceId} no evidence, not assumed healthy`);
  }
  if (!summary.requestAllowed) {
    throw new Error(
      `source-circuit-breaker: ${summary.sourceId} not allowed (state=${summary.state}, blockers=${summary.blockers.join(',')})`,
    );
  }
}

export function summarizeSourceCircuitBreakers(
  summaries: SourceCircuitBreakerSummary[],
  enabled = false,
): SourceCircuitBreakerBatchSummary {
  const ids = summaries.map((s) => s.sourceId);
  if (new Set(ids).size !== ids.length) {
    throw new Error('source-circuit-breaker: duplicate sourceId in batch');
  }
  const by = (state: SourceCircuitState) =>
    summaries.filter((s) => s.state === state).map((s) => s.sourceId);
  const closedSourceIds = by('closed');
  return {
    enabled,
    total: summaries.length,
    closedSourceIds,
    openSourceIds: by('open'),
    halfOpenSourceIds: by('half-open'),
    unknownSourceIds: by('unknown-no-evidence'),
    passed: enabled && summaries.length > 0 && closedSourceIds.length === summaries.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
