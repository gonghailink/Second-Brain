// 意义引擎自动化退避口径 · 真接线新功能片 (liudi-new-s5w208-1225, 2026-12-25)
//
// 管"自动化获取任务失败后隔多久才许再跑、谁能缩短等待、退到哪停":
// 与源退避片分工——源退避管单个源的等待排程,本片管自动化任务
// (job)级的退避治理:逐次尝试入账、提前重跑点名、人工缩短须
// 指挥官批准、法律拦截恒不自动重试、重试须会员开关引用。
// - 指数退避:第 n 次连续失败等待 base×multiplier^(n-1) 封顶
//   maxDelayMs;成功清连续失败账,不拿历史失败永久惩罚已恢复任务。
// - 抖动确定性:按 jobId+连续失败数哈希算抖动(注入比例内),
//   同输入恒同排程可复现可审计,不调用随机数冒充抖动。
// - Retry-After 是下限:末次失败带源方明示 retryAfterMs 时等待
//   恒取 max(计算退避, retryAfterMs),人工批准也不许缩到下限下。
// - 提前重跑是违规:尝试时刻早于上次失败+应等待,逐件点名
//   early-retry 判 violation;唯指挥官批准引用可提前(仍不破
//   Retry-After 下限),自批/他人批准不采信。
// - 法律拦截恒 held-legal:failureKind=legal-block 不自动重试、
//   不报假 nextRetryAt,须走法律/隔离另账,退避不洗白拦截。
// - 连败达上限恒 exhausted:不再自动重试,须转死信/人工另账;
//   总等待超注入上限同样点名,不无限退避无限打。
// - 重试须会员开关:retry-due/ready 也须 membershipSwitchRef
//   才许再跑,没开关不许跑;开关只管资格不缩短等待。
// - 摘要变更 compromised 优先一切;声明 nextRetryAt/指纹重算
//   对版,不符点名;覆盖分母未注入恒 null 不垫判定。
// - 事件须证据指针+时刻,乱序/未来/异任务/凭证字段直接抛;
//   无事件恒 unknown-no-evidence 不冒充可立即跑。
// - 参数全可配不写死:默认值只是口径起点不冒充定版数值;
//   坏配置(非正/封顶小于基数/倍率小于 1/抖动越界)直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   retryAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进退避冒充实测。

export type AutoAcquireBackoffStage = 'lake' | 'catalog' | 'send-judge' | 'user';

export const AUTO_ACQUIRE_BACKOFF_STAGES: readonly AutoAcquireBackoffStage[] = [
  'lake',
  'catalog',
  'send-judge',
  'user',
];

export type AutoAcquireBackoffFailureKind =
  | 'throttled'
  | 'disconnected'
  | 'error'
  | 'empty'
  | 'legal-block';

export interface AutoAcquireBackoffAttempt {
  jobId: string;
  stage: AutoAcquireBackoffStage;
  outcome: 'success' | 'failure';
  /** outcome=failure 时必填;success 时不得带,防账面矛盾。 */
  failureKind?: AutoAcquireBackoffFailureKind;
  /** 源方明示 Retry-After 毫秒,仅 failure 可带;是等待下限。 */
  retryAfterMs?: number;
  /** 提前重跑的人工批准;唯指挥官角色采信,仍不破下限。 */
  override?: { byRole: string; ref: string };
  /** 事件证据指针必填,无证据不计数。 */
  evidenceRef: string;
  at: string;
}

export interface AutoAcquireBackoffCase {
  jobId: string;
  assetRef: string;
  /** 载荷摘要与实查摘要;不符判 compromised 优先一切。 */
  payloadDigest: string;
  currentDigest: string;
  /** 重试资格开关引用;没开关不许再跑。 */
  membershipSwitchRef?: string;
  attempts: AutoAcquireBackoffAttempt[];
  /** 声明的下一可跑时刻,重算对版,不符点名。 */
  declaredNextRetryAt?: string | null;
}

export interface AutoAcquireBackoffConfig {
  baseDelayMs?: number;
  multiplier?: number;
  maxDelayMs?: number;
  maxConsecutiveFailures?: number;
  /** 抖动比例 0..1,默认 0;哈希确定性,不偷随机。 */
  jitterRatio?: number;
  /** 总等待上限毫秒;未注入不判定,不垫数。 */
  maxTotalWaitMs?: number;
  /** 覆盖分母(应在册任务数);未注入覆盖率恒 null。 */
  expectedJobs?: number;
  declaredFingerprint?: string;
}

export type AutoAcquireBackoffVerdict =
  | 'ready'
  | 'backing-off'
  | 'retry-due'
  | 'exhausted'
  | 'held-legal'
  | 'violation'
  | 'compromised'
  | 'unknown-no-evidence';

export type AutoAcquireBackoffBasis = 'none' | 'exponential' | 'capped' | 'retry-after-floor';

export interface AutoAcquireBackoffAssessment {
  enabled: boolean;
  jobId: string;
  verdict: AutoAcquireBackoffVerdict;
  retryAllowed: boolean;
  attempts: number;
  consecutiveFailures: number;
  delayMs: number | null;
  rawDelayMs: number | null;
  basis: AutoAcquireBackoffBasis;
  exceedsCapDueToRetryAfter: boolean;
  nextRetryAt: string | null;
  remainingMs: number | null;
  /** 历次失败应等待合计;无失败账为 0。 */
  totalWaitMs: number;
  earlyRetryCount: number;
  blockers: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireBackoffSummary {
  enabled: boolean;
  total: number;
  readyJobIds: string[];
  backingOffJobIds: string[];
  retryDueJobIds: string[];
  exhaustedJobIds: string[];
  heldLegalJobIds: string[];
  violationJobIds: string[];
  compromisedJobIds: string[];
  unknownJobIds: string[];
  /** 分母未注入恒 null,不垫覆盖率。 */
  coverage: number | null;
  fingerprint: string;
  fingerprintMatches: boolean | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const AUTO_ACQUIRE_BACKOFF_SNAPSHOT = {
  defaultEnabled: false,
  stages: AUTO_ACQUIRE_BACKOFF_STAGES,
  evidenceRequired: true,
  emptyIsPass: false,
  successResetsBackoff: true,
  retryAfterIsFloor: true,
  jitterDeterministicHash: true,
  legalBlockNeverAutoRetries: true,
  overrideCommanderOnly: true,
  membershipSwitchRequiredToRetry: true,
  defaultBaseDelayMs: 60 * 1000,
  defaultMultiplier: 2,
  defaultMaxDelayMs: 30 * 60 * 1000,
  defaultMaxConsecutiveFailures: 5,
  defaultJitterRatio: 0,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

const FAILURE_KINDS: AutoAcquireBackoffFailureKind[] = [
  'throttled',
  'disconnected',
  'error',
  'empty',
  'legal-block',
];

const CREDENTIAL_KEY = /(credential|secret|password|token|api[-_]?key|raw[-_]?user)/i;

interface ResolvedConfig {
  baseDelayMs: number;
  multiplier: number;
  maxDelayMs: number;
  maxConsecutiveFailures: number;
  jitterRatio: number;
  maxTotalWaitMs: number | null;
}

function positiveInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`auto-acquire-backoff: invalid ${name} ${value}`);
  }
  return value;
}

function resolveConfig(config: AutoAcquireBackoffConfig): ResolvedConfig {
  const baseDelayMs = positiveInt(
    config.baseDelayMs ?? AUTO_ACQUIRE_BACKOFF_SNAPSHOT.defaultBaseDelayMs,
    'baseDelayMs',
  );
  const maxDelayMs = positiveInt(
    config.maxDelayMs ?? AUTO_ACQUIRE_BACKOFF_SNAPSHOT.defaultMaxDelayMs,
    'maxDelayMs',
  );
  if (maxDelayMs < baseDelayMs) {
    throw new Error(`auto-acquire-backoff: maxDelayMs ${maxDelayMs} below baseDelayMs ${baseDelayMs}`);
  }
  const multiplier = config.multiplier ?? AUTO_ACQUIRE_BACKOFF_SNAPSHOT.defaultMultiplier;
  if (!Number.isFinite(multiplier) || multiplier < 1) {
    throw new Error(`auto-acquire-backoff: invalid multiplier ${multiplier}`);
  }
  const maxConsecutiveFailures = positiveInt(
    config.maxConsecutiveFailures ?? AUTO_ACQUIRE_BACKOFF_SNAPSHOT.defaultMaxConsecutiveFailures,
    'maxConsecutiveFailures',
  );
  const jitterRatio = config.jitterRatio ?? AUTO_ACQUIRE_BACKOFF_SNAPSHOT.defaultJitterRatio;
  if (!Number.isFinite(jitterRatio) || jitterRatio < 0 || jitterRatio > 1) {
    throw new Error(`auto-acquire-backoff: invalid jitterRatio ${jitterRatio}`);
  }
  const maxTotalWaitMs =
    config.maxTotalWaitMs === undefined ? null : positiveInt(config.maxTotalWaitMs, 'maxTotalWaitMs');
  return { baseDelayMs, multiplier, maxDelayMs, maxConsecutiveFailures, jitterRatio, maxTotalWaitMs };
}

/** FNV-1a 哈希,明标不冒充签名;抖动与指纹共用。 */
function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function rawDelayFor(consecutiveFailures: number, cfg: ResolvedConfig): number {
  let raw = cfg.baseDelayMs;
  for (let i = 1; i < consecutiveFailures; i += 1) {
    raw = Math.round(raw * cfg.multiplier);
    if (raw >= cfg.maxDelayMs) return raw;
  }
  return raw;
}

function computedDelay(
  jobId: string,
  consecutiveFailures: number,
  cfg: ResolvedConfig,
): { rawDelayMs: number; delayMs: number; capped: boolean } {
  const rawDelayMs = rawDelayFor(consecutiveFailures, cfg);
  // 哈希抖动:同 jobId+连败数恒同抖动量,落在 [0, raw*jitterRatio]。
  const jitterSpan = Math.floor(rawDelayMs * cfg.jitterRatio);
  const jitterMs = jitterSpan === 0 ? 0 : fnv1a(`${jobId}#${consecutiveFailures}`) % (jitterSpan + 1);
  const jittered = rawDelayMs + jitterMs;
  const delayMs = Math.min(cfg.maxDelayMs, jittered);
  return { rawDelayMs, delayMs, capped: jittered > cfg.maxDelayMs };
}

/** 前 attempts 次连续失败的等待排程(不含 Retry-After 下限)。 */
export function autoAcquireBackoffSchedule(
  jobId: string,
  attempts: number,
  config: AutoAcquireBackoffConfig = {},
): number[] {
  if (!jobId || !jobId.trim()) throw new Error('auto-acquire-backoff: jobId required');
  if (!Number.isInteger(attempts) || attempts <= 0) {
    throw new Error(`auto-acquire-backoff: invalid attempts ${attempts}`);
  }
  const cfg = resolveConfig(config);
  return Array.from({ length: attempts }, (_, i) => computedDelay(jobId, i + 1, cfg).delayMs);
}

export function assessAutoAcquireBackoff(
  input: AutoAcquireBackoffCase,
  now: string,
  config: AutoAcquireBackoffConfig = {},
  enabled = false,
): AutoAcquireBackoffAssessment {
  const cfg = resolveConfig(config);
  if (!input.jobId || !input.jobId.trim()) throw new Error('auto-acquire-backoff: jobId required');
  if (!input.assetRef || !input.assetRef.trim()) {
    throw new Error(`auto-acquire-backoff: assetRef required for ${input.jobId}`);
  }
  for (const key of Object.keys(input)) {
    if (CREDENTIAL_KEY.test(key)) {
      throw new Error(`auto-acquire-backoff: credential field ${key} forbidden`);
    }
  }
  const nowMs = Date.parse(now);
  if (!Number.isFinite(nowMs)) throw new Error(`auto-acquire-backoff: invalid now for ${input.jobId}`);

  let prevMs = -Infinity;
  for (const attempt of input.attempts) {
    for (const key of Object.keys(attempt)) {
      if (CREDENTIAL_KEY.test(key)) {
        throw new Error(`auto-acquire-backoff: credential field ${key} forbidden`);
      }
    }
    if (attempt.jobId !== input.jobId) {
      throw new Error(`auto-acquire-backoff: attempt job ${attempt.jobId} is not ${input.jobId}`);
    }
    if (!AUTO_ACQUIRE_BACKOFF_STAGES.includes(attempt.stage)) {
      throw new Error(`auto-acquire-backoff: invalid stage ${attempt.stage} for ${input.jobId}`);
    }
    if (!attempt.evidenceRef || !attempt.evidenceRef.trim()) {
      throw new Error(`auto-acquire-backoff: evidenceRef required for ${input.jobId}`);
    }
    const atMs = Date.parse(attempt.at);
    if (!Number.isFinite(atMs)) throw new Error(`auto-acquire-backoff: invalid attempt at for ${input.jobId}`);
    if (atMs > nowMs) throw new Error(`auto-acquire-backoff: future attempt for ${input.jobId}`);
    if (atMs < prevMs) throw new Error(`auto-acquire-backoff: attempts out of order for ${input.jobId}`);
    prevMs = atMs;
    if (attempt.outcome === 'failure') {
      if (!attempt.failureKind || !FAILURE_KINDS.includes(attempt.failureKind)) {
        throw new Error(`auto-acquire-backoff: invalid failureKind for ${input.jobId}`);
      }
      if (attempt.retryAfterMs !== undefined) positiveInt(attempt.retryAfterMs, 'retryAfterMs');
    } else if (attempt.outcome === 'success') {
      if (attempt.failureKind !== undefined || attempt.retryAfterMs !== undefined) {
        throw new Error(`auto-acquire-backoff: success must not carry failureKind/retryAfterMs for ${input.jobId}`);
      }
    } else {
      throw new Error(`auto-acquire-backoff: invalid outcome for ${input.jobId}`);
    }
    if (attempt.override !== undefined && (!attempt.override.ref || !attempt.override.ref.trim())) {
      throw new Error(`auto-acquire-backoff: override ref required for ${input.jobId}`);
    }
  }

  const base = {
    enabled,
    jobId: input.jobId,
    attempts: input.attempts.length,
    delivered: false as const,
    accepted: false as const,
    price: null,
    chainClosed: false as const,
  };
  const hasSwitch = Boolean(input.membershipSwitchRef && input.membershipSwitchRef.trim());

  if (input.payloadDigest !== input.currentDigest) {
    return {
      ...base,
      verdict: 'compromised',
      retryAllowed: false,
      consecutiveFailures: 0,
      delayMs: null,
      rawDelayMs: null,
      basis: 'none',
      exceedsCapDueToRetryAfter: false,
      nextRetryAt: null,
      remainingMs: null,
      totalWaitMs: 0,
      earlyRetryCount: 0,
      blockers: ['digest-mismatch-compromised'],
      passed: false,
    };
  }

  if (input.attempts.length === 0) {
    return {
      ...base,
      verdict: 'unknown-no-evidence',
      retryAllowed: false,
      consecutiveFailures: 0,
      delayMs: null,
      rawDelayMs: null,
      basis: 'none',
      exceedsCapDueToRetryAfter: false,
      nextRetryAt: null,
      remainingMs: null,
      totalWaitMs: 0,
      earlyRetryCount: 0,
      blockers: ['no-evidence'],
      passed: false,
    };
  }

  // 逐次重放:连败计数、总等待、提前重跑点名。
  const blockers: string[] = [];
  let consecutiveFailures = 0;
  let totalWaitMs = 0;
  let earlyRetryCount = 0;
  let lastFailure: AutoAcquireBackoffAttempt | null = null;
  let pendingEarliestMs: number | null = null;
  let pendingFloorMs: number | null = null;

  for (const attempt of input.attempts) {
    const atMs = Date.parse(attempt.at);
    if (pendingEarliestMs !== null && atMs < pendingEarliestMs) {
      const commanderOverride =
        attempt.override !== undefined && attempt.override.byRole === 'commander';
      const breaksFloor = pendingFloorMs !== null && atMs < pendingFloorMs;
      if (!commanderOverride || breaksFloor) {
        earlyRetryCount += 1;
        blockers.push(
          breaksFloor && commanderOverride
            ? 'early-retry-breaks-retry-after-floor'
            : 'early-retry',
        );
      }
    }
    if (attempt.outcome === 'success') {
      consecutiveFailures = 0;
      lastFailure = null;
      pendingEarliestMs = null;
      pendingFloorMs = null;
    } else {
      consecutiveFailures += 1;
      lastFailure = attempt;
      const { delayMs: own } = computedDelay(input.jobId, consecutiveFailures, cfg);
      const delay = Math.max(own, attempt.retryAfterMs ?? 0);
      totalWaitMs += delay;
      pendingEarliestMs = atMs + delay;
      pendingFloorMs = attempt.retryAfterMs !== undefined ? atMs + attempt.retryAfterMs : null;
    }
  }

  if (cfg.maxTotalWaitMs !== null && totalWaitMs > cfg.maxTotalWaitMs) {
    blockers.push('total-wait-exceeded');
  }

  const finish = (
    verdict: AutoAcquireBackoffVerdict,
    extra: Partial<AutoAcquireBackoffAssessment>,
  ): AutoAcquireBackoffAssessment => {
    const nextRetryAt = extra.nextRetryAt ?? null;
    const allBlockers = [...blockers, ...(extra.blockers ?? [])];
    if (
      input.declaredNextRetryAt !== undefined &&
      input.declaredNextRetryAt !== nextRetryAt
    ) {
      allBlockers.push('declared-next-retry-mismatch');
    }
    const retryAllowed =
      enabled &&
      hasSwitch &&
      (verdict === 'ready' || verdict === 'retry-due') &&
      earlyRetryCount === 0 &&
      !allBlockers.includes('total-wait-exceeded') &&
      !allBlockers.includes('declared-next-retry-mismatch');
    return {
      ...base,
      verdict,
      retryAllowed,
      consecutiveFailures,
      delayMs: extra.delayMs ?? null,
      rawDelayMs: extra.rawDelayMs ?? null,
      basis: extra.basis ?? 'none',
      exceedsCapDueToRetryAfter: extra.exceedsCapDueToRetryAfter ?? false,
      nextRetryAt,
      remainingMs: extra.remainingMs ?? null,
      totalWaitMs,
      earlyRetryCount,
      blockers: allBlockers,
      passed: enabled && verdict === 'ready' && retryAllowed,
    };
  };

  if (earlyRetryCount > 0) {
    return finish('violation', { blockers: [] });
  }

  if (consecutiveFailures === 0 || lastFailure === null) {
    const extra: string[] = [];
    if (!enabled) extra.push('disabled-fail-closed');
    if (!hasSwitch) extra.push('membership-switch-missing');
    return finish('ready', { delayMs: 0, remainingMs: 0, blockers: extra });
  }

  if (lastFailure.failureKind === 'legal-block') {
    return finish('held-legal', { blockers: ['legal-block-no-auto-retry'] });
  }

  const { rawDelayMs, delayMs: ownDelayMs, capped } = computedDelay(
    input.jobId,
    consecutiveFailures,
    cfg,
  );
  const retryAfterMs = lastFailure.retryAfterMs ?? null;
  const floorWins = retryAfterMs !== null && retryAfterMs > ownDelayMs;
  const delayMs = floorWins ? retryAfterMs : ownDelayMs;
  const basis: AutoAcquireBackoffBasis = floorWins ? 'retry-after-floor' : capped ? 'capped' : 'exponential';
  const exceedsCapDueToRetryAfter = floorWins && delayMs > cfg.maxDelayMs;
  const nextRetryMs = Date.parse(lastFailure.at) + delayMs;
  const common = {
    delayMs,
    rawDelayMs,
    basis,
    exceedsCapDueToRetryAfter,
  };

  if (consecutiveFailures >= cfg.maxConsecutiveFailures) {
    return finish('exhausted', { ...common, blockers: ['max-consecutive-failures-reached'] });
  }
  if (nowMs < nextRetryMs) {
    return finish('backing-off', {
      ...common,
      nextRetryAt: new Date(nextRetryMs).toISOString(),
      remainingMs: nextRetryMs - nowMs,
      blockers: ['backing-off'],
    });
  }
  const extra: string[] = ['retry-due-not-recovered'];
  if (!enabled) extra.push('disabled-fail-closed');
  if (!hasSwitch) extra.push('membership-switch-missing');
  return finish('retry-due', {
    ...common,
    nextRetryAt: new Date(nextRetryMs).toISOString(),
    remainingMs: 0,
    blockers: extra,
  });
}

export function summarizeAutoAcquireBackoff(
  assessments: AutoAcquireBackoffAssessment[],
  config: AutoAcquireBackoffConfig = {},
  enabled = false,
): AutoAcquireBackoffSummary {
  const ids = assessments.map((a) => a.jobId);
  if (new Set(ids).size !== ids.length) {
    throw new Error('auto-acquire-backoff: duplicate jobId in batch');
  }
  const by = (verdict: AutoAcquireBackoffVerdict) =>
    assessments.filter((a) => a.verdict === verdict).map((a) => a.jobId);
  const readyJobIds = by('ready');
  const fingerprint = fnv1a(
    assessments.map((a) => `${a.jobId}:${a.verdict}:${a.consecutiveFailures}`).join('|'),
  )
    .toString(16)
    .padStart(8, '0');
  const coverage =
    config.expectedJobs === undefined
      ? null
      : assessments.length / positiveInt(config.expectedJobs, 'expectedJobs');
  return {
    enabled,
    total: assessments.length,
    readyJobIds,
    backingOffJobIds: by('backing-off'),
    retryDueJobIds: by('retry-due'),
    exhaustedJobIds: by('exhausted'),
    heldLegalJobIds: by('held-legal'),
    violationJobIds: by('violation'),
    compromisedJobIds: by('compromised'),
    unknownJobIds: by('unknown-no-evidence'),
    coverage,
    fingerprint,
    fingerprintMatches:
      config.declaredFingerprint === undefined ? null : config.declaredFingerprint === fingerprint,
    passed: enabled && assessments.length > 0 && readyJobIds.length === assessments.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertAutoAcquireRetryAllowed(
  assessment: AutoAcquireBackoffAssessment,
  enabled = false,
): void {
  if (!enabled || !assessment.enabled) {
    throw new Error('auto-acquire-backoff: fail-closed, backoff gate disabled');
  }
  if (!assessment.retryAllowed) {
    throw new Error(
      `auto-acquire-backoff: ${assessment.jobId} not allowed (verdict=${assessment.verdict}, blockers=${assessment.blockers.join(',')})`,
    );
  }
}
