// 意义引擎源速率限制口径 · 真接线新功能片 (liudi-new-s2w97-1225, 2026-12-25)
//
// 管"我们主动打一个源之前,速率还许不许打":与限流台账分工——
// 台账管源方已把我们限流后的窗口记账与禁绕,本片管源方还没
// 限流时我们自设的速率护栏,防自己打太快把源打进 429;与重试
// 预算分工——预算管重试次数/成本配额,本片管全部请求的速率、
// 间隔与并发;与退避分工——退避管失败后等多久,本片管平时
// 每次请求前的放行判定。
// - 双窗口同时算:突发窗口(短窗上限)与持续窗口(长窗上限)任一
//   装不下拟发请求数恒挡并逐窗点名,短窗有余不掩盖长窗打满,
//   长窗有余不掩盖短窗突发。窗口为滚动窗 (now-windowMs, now],
//   恰在左界的请求已滑出不计数。
// - 最小间隔:距上一请求不足 minIntervalMs 恒挡并报最早可发
//   时刻,防贴着打;无历史请求不垫间隔挡因。
// - 并发上限:pending 在途请求占并发名额,达上限恒挡;在途何时
//   结束未知,nextAllowedAt 恒 null 不编造时刻。已完成请求只占
//   窗口速率不占并发。
// - 下一可发时刻:窗口/间隔挡因可算时取各挡因解挡时刻的最大值
//   (须等够拟发数个名额滑出),并发挡因在场恒 null。
// - 低水位预警:任一窗剩余比例 <= warnRemainingRatio 明标 low,
//   还能打但点名,不拿"还没打满"掩盖快满了。
// - 证据必填防双计:每件请求须 requestId+evidenceRef+at,
//   requestId 重复直接抛不双计,异源请求混入/未来请求直接抛,
//   不拿别源的量垫本源的账。
// - 参数全可配不写死:默认值只是口径起点不冒充定版数值;突发窗
//   不短于持续窗/突发上限大于持续上限/坏间隔/坏并发直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常但
//   requestAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读速率不真抓、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进速率账冒充实测。

export interface SourceRateRequest {
  requestId: string;
  sourceId: string;
  /** pending 占并发名额;completed/failed 只占窗口速率。 */
  status: 'pending' | 'completed' | 'failed';
  evidenceRef: string;
  at: string;
}

export interface SourceRateLimitInput {
  sourceId: string;
  /** 本源请求账;异源混入直接抛。 */
  requests: SourceRateRequest[];
  /** 拟发请求数,可注入须正整数;默认 1。 */
  plannedRequests?: number;
  now: string;
}

export interface SourceRateLimitConfig {
  burstWindowMs?: number;
  burstCapRequests?: number;
  sustainedWindowMs?: number;
  sustainedCapRequests?: number;
  /** 两次请求最小间隔,可配须非负整数;默认 1000 只是口径起点。 */
  minIntervalMs?: number;
  maxConcurrent?: number;
  /** 任一窗剩余比例 <= 此值标 low,可配 0..1;默认 0.2 只是口径起点。 */
  warnRemainingRatio?: number;
}

export type SourceRateLimitState = 'available' | 'low' | 'rate-limited' | 'unknown-no-evidence';

export interface SourceRateLimitSummary {
  enabled: boolean;
  sourceId: string;
  state: SourceRateLimitState;
  plannedRequests: number;
  burstUsedRequests: number;
  burstRemainingRequests: number;
  sustainedUsedRequests: number;
  sustainedRemainingRequests: number;
  pendingRequests: number;
  /** 关着/限速/未知恒 false,不垫放行。 */
  requestAllowed: boolean;
  /** 下一可发时刻;可发恒为 now,并发挡/未知恒 null 不编造。 */
  nextAllowedAt: string | null;
  blockers: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceRateLimitBatchSummary {
  enabled: boolean;
  total: number;
  availableSourceIds: string[];
  lowSourceIds: string[];
  rateLimitedSourceIds: string[];
  unknownSourceIds: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const SOURCE_RATE_LIMIT_SNAPSHOT = {
  defaultEnabled: false,
  states: ['available', 'low', 'rate-limited', 'unknown-no-evidence'],
  evidenceRequired: true,
  emptyIsPass: false,
  pendingConsumesConcurrency: true,
  completedConsumesRateWindow: true,
  defaultBurstWindowMs: 60 * 1000,
  defaultBurstCapRequests: 5,
  defaultSustainedWindowMs: 60 * 60 * 1000,
  defaultSustainedCapRequests: 60,
  defaultMinIntervalMs: 1000,
  defaultMaxConcurrent: 2,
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
  burstWindowMs: number;
  burstCapRequests: number;
  sustainedWindowMs: number;
  sustainedCapRequests: number;
  minIntervalMs: number;
  maxConcurrent: number;
  warnRemainingRatio: number;
}

function positiveInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`source-rate-limit: invalid ${name} ${value}`);
  }
  return value;
}

function resolveConfig(config: SourceRateLimitConfig): ResolvedConfig {
  const burstWindowMs = positiveInt(
    config.burstWindowMs ?? SOURCE_RATE_LIMIT_SNAPSHOT.defaultBurstWindowMs,
    'burstWindowMs',
  );
  const burstCapRequests = positiveInt(
    config.burstCapRequests ?? SOURCE_RATE_LIMIT_SNAPSHOT.defaultBurstCapRequests,
    'burstCapRequests',
  );
  const sustainedWindowMs = positiveInt(
    config.sustainedWindowMs ?? SOURCE_RATE_LIMIT_SNAPSHOT.defaultSustainedWindowMs,
    'sustainedWindowMs',
  );
  const sustainedCapRequests = positiveInt(
    config.sustainedCapRequests ?? SOURCE_RATE_LIMIT_SNAPSHOT.defaultSustainedCapRequests,
    'sustainedCapRequests',
  );
  if (burstWindowMs >= sustainedWindowMs) {
    throw new Error(
      `source-rate-limit: burstWindowMs ${burstWindowMs} must be below sustainedWindowMs ${sustainedWindowMs}`,
    );
  }
  if (burstCapRequests > sustainedCapRequests) {
    throw new Error(
      `source-rate-limit: burstCapRequests ${burstCapRequests} above sustainedCapRequests ${sustainedCapRequests}`,
    );
  }
  const minIntervalMs = config.minIntervalMs ?? SOURCE_RATE_LIMIT_SNAPSHOT.defaultMinIntervalMs;
  if (!Number.isInteger(minIntervalMs) || minIntervalMs < 0) {
    throw new Error(`source-rate-limit: invalid minIntervalMs ${minIntervalMs}`);
  }
  const maxConcurrent = positiveInt(
    config.maxConcurrent ?? SOURCE_RATE_LIMIT_SNAPSHOT.defaultMaxConcurrent,
    'maxConcurrent',
  );
  const warnRemainingRatio =
    config.warnRemainingRatio ?? SOURCE_RATE_LIMIT_SNAPSHOT.defaultWarnRemainingRatio;
  if (!Number.isFinite(warnRemainingRatio) || warnRemainingRatio < 0 || warnRemainingRatio > 1) {
    throw new Error(`source-rate-limit: invalid warnRemainingRatio ${warnRemainingRatio}`);
  }
  return {
    burstWindowMs,
    burstCapRequests,
    sustainedWindowMs,
    sustainedCapRequests,
    minIntervalMs,
    maxConcurrent,
    warnRemainingRatio,
  };
}

/** 窗内已有 used 件、拟发 planned 件超上限时,等到第 (used+planned-cap) 件滑出的时刻。 */
function windowReleaseMs(
  inWindowAtMs: number[],
  cap: number,
  planned: number,
  windowMs: number,
): number | null {
  const overflow = inWindowAtMs.length + planned - cap;
  if (overflow <= 0) return null;
  const sorted = [...inWindowAtMs].sort((a, b) => a - b);
  return sorted[overflow - 1] + windowMs;
}

export function evaluateSourceRateLimit(
  input: SourceRateLimitInput,
  config: SourceRateLimitConfig = {},
  enabled = false,
): SourceRateLimitSummary {
  const cfg = resolveConfig(config);
  if (!input.sourceId || !input.sourceId.trim()) {
    throw new Error('source-rate-limit: sourceId required');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) {
    throw new Error(`source-rate-limit: invalid now for ${input.sourceId}`);
  }
  const plannedRequests = positiveInt(input.plannedRequests ?? 1, 'plannedRequests');

  const seen = new Set<string>();
  for (const request of input.requests) {
    if (!request.requestId || !request.requestId.trim()) {
      throw new Error('source-rate-limit: requestId required');
    }
    if (seen.has(request.requestId)) {
      throw new Error(`source-rate-limit: duplicate requestId ${request.requestId}, no double counting`);
    }
    seen.add(request.requestId);
    if (request.sourceId !== input.sourceId) {
      throw new Error(
        `source-rate-limit: foreign source request ${request.requestId} (${request.sourceId}) in ${input.sourceId} ledger`,
      );
    }
    if (!request.evidenceRef || !request.evidenceRef.trim()) {
      throw new Error(
        `source-rate-limit: evidenceRef required for ${request.requestId}, no evidence no counting`,
      );
    }
    if (!['pending', 'completed', 'failed'].includes(request.status)) {
      throw new Error(`source-rate-limit: invalid status for ${request.requestId}`);
    }
    const atMs = Date.parse(request.at);
    if (!Number.isFinite(atMs)) {
      throw new Error(`source-rate-limit: invalid request at for ${request.requestId}`);
    }
    if (atMs > nowMs) {
      throw new Error(`source-rate-limit: future request ${request.requestId}`);
    }
  }

  const atMsList = input.requests.map((r) => Date.parse(r.at));
  const burstInWindow = atMsList.filter((t) => t > nowMs - cfg.burstWindowMs);
  const sustainedInWindow = atMsList.filter((t) => t > nowMs - cfg.sustainedWindowMs);
  const pendingRequests = input.requests.filter((r) => r.status === 'pending').length;
  const burstRemainingRequests = Math.max(0, cfg.burstCapRequests - burstInWindow.length);
  const sustainedRemainingRequests = Math.max(
    0,
    cfg.sustainedCapRequests - sustainedInWindow.length,
  );

  const base = {
    enabled,
    sourceId: input.sourceId,
    plannedRequests,
    burstUsedRequests: burstInWindow.length,
    burstRemainingRequests,
    sustainedUsedRequests: sustainedInWindow.length,
    sustainedRemainingRequests,
    pendingRequests,
    delivered: false as const,
    accepted: false as const,
    price: null,
    chainClosed: false as const,
  };

  if (input.requests.length === 0) {
    return {
      ...base,
      state: 'unknown-no-evidence',
      requestAllowed: false,
      nextAllowedAt: null,
      blockers: ['no-evidence'],
      passed: false,
    };
  }

  const blockers: string[] = [];
  const releaseCandidates: number[] = [];

  const burstRelease = windowReleaseMs(
    burstInWindow,
    cfg.burstCapRequests,
    plannedRequests,
    cfg.burstWindowMs,
  );
  if (burstRelease !== null) {
    blockers.push('burst-window-full');
    releaseCandidates.push(burstRelease);
  }
  const sustainedRelease = windowReleaseMs(
    sustainedInWindow,
    cfg.sustainedCapRequests,
    plannedRequests,
    cfg.sustainedWindowMs,
  );
  if (sustainedRelease !== null) {
    blockers.push('sustained-window-full');
    releaseCandidates.push(sustainedRelease);
  }
  const lastAtMs = Math.max(...atMsList);
  if (cfg.minIntervalMs > 0 && nowMs - lastAtMs < cfg.minIntervalMs) {
    blockers.push('min-interval-not-met');
    releaseCandidates.push(lastAtMs + cfg.minIntervalMs);
  }
  const concurrencyBlocked = pendingRequests + plannedRequests > cfg.maxConcurrent;
  if (concurrencyBlocked) blockers.push('concurrency-cap-reached');
  if (!enabled) blockers.push('disabled-fail-closed');

  const rateBlockers = blockers.filter((b) => b !== 'disabled-fail-closed');
  if (rateBlockers.length > 0) {
    return {
      ...base,
      state: 'rate-limited',
      requestAllowed: false,
      nextAllowedAt: concurrencyBlocked
        ? null
        : new Date(Math.max(...releaseCandidates)).toISOString(),
      blockers,
      passed: false,
    };
  }

  const low =
    burstRemainingRequests / cfg.burstCapRequests <= cfg.warnRemainingRatio ||
    sustainedRemainingRequests / cfg.sustainedCapRequests <= cfg.warnRemainingRatio;
  return {
    ...base,
    state: low ? 'low' : 'available',
    requestAllowed: enabled,
    nextAllowedAt: new Date(nowMs).toISOString(),
    blockers,
    passed: enabled && !low,
  };
}

export function assertSourceRateLimitAllowed(
  summary: SourceRateLimitSummary,
  enabled = false,
): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-rate-limit: fail-closed, rate limit gate disabled');
  }
  if (!summary.requestAllowed) {
    throw new Error(
      `source-rate-limit: ${summary.sourceId} request not allowed (state=${summary.state}, burstRemaining=${summary.burstRemainingRequests}, sustainedRemaining=${summary.sustainedRemainingRequests}, pending=${summary.pendingRequests}, nextAllowedAt=${summary.nextAllowedAt}, blockers=${summary.blockers.join(',')})`,
    );
  }
}

export function summarizeSourceRateLimits(
  summaries: SourceRateLimitSummary[],
  enabled = false,
): SourceRateLimitBatchSummary {
  const ids = summaries.map((s) => s.sourceId);
  if (new Set(ids).size !== ids.length) {
    throw new Error('source-rate-limit: duplicate sourceId in batch');
  }
  const by = (state: SourceRateLimitState) =>
    summaries.filter((s) => s.state === state).map((s) => s.sourceId);
  const availableSourceIds = by('available');
  return {
    enabled,
    total: summaries.length,
    availableSourceIds,
    lowSourceIds: by('low'),
    rateLimitedSourceIds: by('rate-limited'),
    unknownSourceIds: by('unknown-no-evidence'),
    passed: enabled && summaries.length > 0 && availableSourceIds.length === summaries.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
