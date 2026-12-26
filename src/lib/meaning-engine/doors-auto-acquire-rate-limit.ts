// 意义引擎自动化速率口径 · 真接线新功能片 (liudi-new-s5w211-1225, 2026-12-25)
//
// 管"自动化获取管线整体还许不许再跑一批、哪一账先满":
// 与源速率片分工——源速率管打单个源之前的请求护栏,本片管
// 自动化任务(job)级速率治理:全局窗、分段窗、单任务公平
// 份额三账同时算,任一账装不下拟跑量恒挡并逐账点名,
// 全局有余不掩盖某段打满,段有余不掩盖单任务独占。
// - 窗口与全局上限必须注入:windowMs/globalCapUnits 缺一判
//   incomplete 不垫判定,不拿默认值冒充定版配额;滚动窗
//   (now-windowMs, now],恰在左界的用量已滑出不计数。
// - 分段上限按段注入:lake/catalog/send-judge/user 四段,
//   拟跑段未注入上限时段剩余恒 null 不垫判定,不冒充段内
//   还有余量;注入了就逐段对账,超段恒挡点名该段。
// - 公平份额:maxJobShareRatio 注入才判,拟跑后本任务占
//   全局窗用量比例超限恒挡,防一个任务吃光整条管线;
//   未注入恒 null 不判定,不编造公平结论。
// - 下一可跑时刻:窗账挡因可算时取各挡因解挡时刻最大值
//   (须等够拟跑量滑出);法律保留/篡改/配置缺失/无证据
//   恒 null 不编造时刻;可跑恒为 now。
// - 低水位预警:全局剩余比例 <= warnRemainingRatio 明标
//   low,还能跑但点名,不拿"还没打满"掩盖快满了。
// - 运行须会员开关:速率有余也须 membershipSwitchRef 才许
//   跑,没开关恒挡;开关只管资格不放大速率上限。
// - 法律保留恒 held-legal:legalHold 不自动跑、不报假
//   nextAllowedAt,须走法律/隔离另账,速率不洗白保留。
// - 摘要变更 compromised 优先一切;声明剩余量重算对版,
//   不符点名;覆盖分母未注入恒 null 不垫判定。
// - 事件须 eventId+evidenceRef+时刻+正整数 units,重复
//   eventId 直接抛不双计,未来事件/凭证字段直接抛;
//   无事件恒 unknown-no-evidence 不冒充可立即跑满额。
// - 参数全可配不写死:坏配置(非正窗/上限、份额越界、
//   警戒比例越界)直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   runAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进速率账冒充实测。

export type AutoAcquireRateLimitStage = 'lake' | 'catalog' | 'send-judge' | 'user';

export const AUTO_ACQUIRE_RATE_LIMIT_STAGES: readonly AutoAcquireRateLimitStage[] = [
  'lake',
  'catalog',
  'send-judge',
  'user',
];

export interface AutoAcquireRateLimitEvent {
  eventId: string;
  jobId: string;
  stage: AutoAcquireRateLimitStage;
  /** 本次运行消耗的速率单位,须正整数。 */
  units: number;
  evidenceRef: string;
  at: string;
}

export interface AutoAcquireRateLimitCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  /** 运行资格开关引用;没开关不许跑。 */
  membershipSwitchRef?: string;
  /** 法律保留恒 held-legal,不自动跑。 */
  legalHold?: boolean;
  /** 全管线用量账;异任务事件计全局/分段,不计本任务份额分子。 */
  events: AutoAcquireRateLimitEvent[];
  /** 拟跑量与拟跑段。 */
  plannedUnits: number;
  plannedStage: AutoAcquireRateLimitStage;
  now: string;
  /** 声明的全局剩余量,重算对版,不符点名。 */
  declaredRemainingUnits?: number | null;
}

export interface AutoAcquireRateLimitConfig {
  /** 滚动窗毫秒;未注入判 incomplete 不垫。 */
  windowMs?: number;
  /** 全局窗上限单位;未注入判 incomplete 不垫。 */
  globalCapUnits?: number;
  /** 分段上限;拟跑段未注入时段剩余恒 null。 */
  stageCapUnits?: Partial<Record<AutoAcquireRateLimitStage, number>>;
  /** 单任务份额上限 0..1;未注入不判定。 */
  maxJobShareRatio?: number;
  /** 全局剩余比例 <= 此值标 low,可配 0..1,默认 0.2 只是口径起点。 */
  warnRemainingRatio?: number;
  /** 覆盖分母(应在册任务数);未注入覆盖率恒 null。 */
  expectedJobs?: number;
  declaredFingerprint?: string;
}

export type AutoAcquireRateLimitVerdict =
  | 'available'
  | 'low'
  | 'rate-limited'
  | 'held-legal'
  | 'compromised'
  | 'incomplete'
  | 'unknown-no-evidence';

export interface AutoAcquireRateLimitAssessment {
  enabled: boolean;
  jobId: string;
  verdict: AutoAcquireRateLimitVerdict;
  runAllowed: boolean;
  plannedUnits: number;
  plannedStage: AutoAcquireRateLimitStage;
  globalUsedUnits: number | null;
  globalRemainingUnits: number | null;
  stageUsedUnits: number | null;
  /** 拟跑段上限未注入恒 null,不垫段余量。 */
  stageRemainingUnits: number | null;
  jobUsedUnits: number | null;
  /** 拟跑后本任务份额;上限未注入或分母为零恒 null。 */
  jobShareAfterPlanned: number | null;
  nextAllowedAt: string | null;
  blockers: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireRateLimitSummary {
  enabled: boolean;
  total: number;
  availableJobIds: string[];
  lowJobIds: string[];
  rateLimitedJobIds: string[];
  heldLegalJobIds: string[];
  compromisedJobIds: string[];
  incompleteJobIds: string[];
  unknownJobIds: string[];
  duplicateAssetRefs: string[];
  coverage: number | null;
  fingerprint: string;
  fingerprintMatches: boolean | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const AUTO_ACQUIRE_RATE_LIMIT_SNAPSHOT = {
  defaultEnabled: false,
  stages: AUTO_ACQUIRE_RATE_LIMIT_STAGES,
  evidenceRequired: true,
  emptyIsPass: false,
  windowAndGlobalCapMustBeInjected: true,
  stageCapMissingIsNullNotPadded: true,
  fairnessShareOnlyWhenInjected: true,
  legalHoldNeverAutoRuns: true,
  membershipSwitchRequiredToRun: true,
  defaultWarnRemainingRatio: 0.2,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

const CREDENTIAL_KEY = /(credential|secret|password|token|api[-_]?key|raw[-_]?user)/i;

function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

function positiveInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`auto-acquire-rate-limit: invalid ${name} ${value}`);
  }
  return value;
}

function parseTime(value: string, name: string): number {
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) {
    throw new Error(`auto-acquire-rate-limit: invalid ${name} ${value}`);
  }
  return ms;
}

function rejectCredentialKeys(value: unknown, path: string): void {
  if (value === null || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (CREDENTIAL_KEY.test(key)) {
      throw new Error(`auto-acquire-rate-limit: credential field ${path}.${key}`);
    }
    rejectCredentialKeys(child, `${path}.${key}`);
  }
}

interface ResolvedConfig {
  windowMs: number | null;
  globalCapUnits: number | null;
  stageCapUnits: Partial<Record<AutoAcquireRateLimitStage, number>>;
  maxJobShareRatio: number | null;
  warnRemainingRatio: number;
}

function resolveConfig(config: AutoAcquireRateLimitConfig): ResolvedConfig {
  const stageCapUnits: Partial<Record<AutoAcquireRateLimitStage, number>> = {};
  for (const stage of AUTO_ACQUIRE_RATE_LIMIT_STAGES) {
    const cap = config.stageCapUnits?.[stage];
    if (cap !== undefined) stageCapUnits[stage] = positiveInt(cap, `stageCapUnits.${stage}`);
  }
  if (
    config.maxJobShareRatio !== undefined &&
    (!Number.isFinite(config.maxJobShareRatio) ||
      config.maxJobShareRatio <= 0 ||
      config.maxJobShareRatio > 1)
  ) {
    throw new Error(`auto-acquire-rate-limit: invalid maxJobShareRatio ${config.maxJobShareRatio}`);
  }
  const warn = config.warnRemainingRatio ?? 0.2;
  if (!Number.isFinite(warn) || warn < 0 || warn > 1) {
    throw new Error(`auto-acquire-rate-limit: invalid warnRemainingRatio ${warn}`);
  }
  return {
    windowMs: config.windowMs === undefined ? null : positiveInt(config.windowMs, 'windowMs'),
    globalCapUnits:
      config.globalCapUnits === undefined
        ? null
        : positiveInt(config.globalCapUnits, 'globalCapUnits'),
    stageCapUnits,
    maxJobShareRatio: config.maxJobShareRatio ?? null,
    warnRemainingRatio: warn,
  };
}

/** 须等多少旧用量滑出窗才装得下拟跑量,返回解挡时刻;装得下返回 null。 */
function unblockAt(
  sorted: { atMs: number; units: number }[],
  used: number,
  cap: number,
  planned: number,
  windowMs: number,
): number | null {
  if (used + planned <= cap) return null;
  let remaining = used;
  for (const event of sorted) {
    remaining -= event.units;
    if (remaining + planned <= cap) return event.atMs + windowMs;
  }
  return null;
}

export function assessAutoAcquireRateLimit(
  input: AutoAcquireRateLimitCase,
  config: AutoAcquireRateLimitConfig = {},
  options: { enabled?: boolean } = {},
): AutoAcquireRateLimitAssessment {
  rejectCredentialKeys(input, 'case');
  const enabled = options.enabled ?? false;
  const resolved = resolveConfig(config);
  const plannedUnits = positiveInt(input.plannedUnits, 'plannedUnits');
  if (!AUTO_ACQUIRE_RATE_LIMIT_STAGES.includes(input.plannedStage)) {
    throw new Error(`auto-acquire-rate-limit: unknown plannedStage ${input.plannedStage}`);
  }
  const nowMs = parseTime(input.now, 'now');

  const seen = new Set<string>();
  const events = input.events.map((event) => {
    if (!event.eventId || !event.jobId || !event.evidenceRef) {
      throw new Error('auto-acquire-rate-limit: event missing id/job/evidence');
    }
    if (seen.has(event.eventId)) {
      throw new Error(`auto-acquire-rate-limit: duplicate eventId ${event.eventId}`);
    }
    seen.add(event.eventId);
    if (!AUTO_ACQUIRE_RATE_LIMIT_STAGES.includes(event.stage)) {
      throw new Error(`auto-acquire-rate-limit: unknown stage ${event.stage}`);
    }
    positiveInt(event.units, 'event.units');
    const atMs = parseTime(event.at, 'event.at');
    if (atMs > nowMs) {
      throw new Error(`auto-acquire-rate-limit: future event ${event.eventId}`);
    }
    return { ...event, atMs };
  });

  const base = {
    enabled,
    jobId: input.jobId,
    plannedUnits,
    plannedStage: input.plannedStage,
    delivered: false as const,
    accepted: false as const,
    price: null,
    chainClosed: false as const,
  };

  if (input.payloadDigest !== input.currentDigest) {
    return {
      ...base,
      verdict: 'compromised',
      runAllowed: false,
      globalUsedUnits: null,
      globalRemainingUnits: null,
      stageUsedUnits: null,
      stageRemainingUnits: null,
      jobUsedUnits: null,
      jobShareAfterPlanned: null,
      nextAllowedAt: null,
      blockers: ['digest-mismatch'],
      passed: false,
    };
  }

  if (input.legalHold) {
    return {
      ...base,
      verdict: 'held-legal',
      runAllowed: false,
      globalUsedUnits: null,
      globalRemainingUnits: null,
      stageUsedUnits: null,
      stageRemainingUnits: null,
      jobUsedUnits: null,
      jobShareAfterPlanned: null,
      nextAllowedAt: null,
      blockers: ['legal-hold'],
      passed: false,
    };
  }

  if (resolved.windowMs === null || resolved.globalCapUnits === null) {
    const blockers: string[] = [];
    if (resolved.windowMs === null) blockers.push('window-not-injected');
    if (resolved.globalCapUnits === null) blockers.push('global-cap-not-injected');
    return {
      ...base,
      verdict: 'incomplete',
      runAllowed: false,
      globalUsedUnits: null,
      globalRemainingUnits: null,
      stageUsedUnits: null,
      stageRemainingUnits: null,
      jobUsedUnits: null,
      jobShareAfterPlanned: null,
      nextAllowedAt: null,
      blockers,
      passed: false,
    };
  }

  if (events.length === 0) {
    return {
      ...base,
      verdict: 'unknown-no-evidence',
      runAllowed: false,
      globalUsedUnits: null,
      globalRemainingUnits: null,
      stageUsedUnits: null,
      stageRemainingUnits: null,
      jobUsedUnits: null,
      jobShareAfterPlanned: null,
      nextAllowedAt: null,
      blockers: ['no-evidence'],
      passed: false,
    };
  }

  const { windowMs, globalCapUnits } = resolved;
  const inWindow = events
    .filter((event) => event.atMs > nowMs - windowMs && event.atMs <= nowMs)
    .sort((a, b) => a.atMs - b.atMs);
  const globalUsed = inWindow.reduce((sum, event) => sum + event.units, 0);
  const stageEvents = inWindow.filter((event) => event.stage === input.plannedStage);
  const stageUsed = stageEvents.reduce((sum, event) => sum + event.units, 0);
  const jobUsed = inWindow
    .filter((event) => event.jobId === input.jobId)
    .reduce((sum, event) => sum + event.units, 0);
  const globalRemaining = globalCapUnits - globalUsed;
  const stageCap = resolved.stageCapUnits[input.plannedStage];
  const stageRemaining = stageCap === undefined ? null : stageCap - stageUsed;

  const blockers: string[] = [];
  const unblockTimes: number[] = [];

  if (globalUsed + plannedUnits > globalCapUnits) {
    blockers.push('global-cap-exceeded');
    const at = unblockAt(inWindow, globalUsed, globalCapUnits, plannedUnits, windowMs);
    if (at !== null) unblockTimes.push(at);
  }
  if (stageCap !== undefined && stageUsed + plannedUnits > stageCap) {
    blockers.push(`stage-cap-exceeded:${input.plannedStage}`);
    const at = unblockAt(stageEvents, stageUsed, stageCap, plannedUnits, windowMs);
    if (at !== null) unblockTimes.push(at);
  }

  let jobShareAfterPlanned: number | null = null;
  if (resolved.maxJobShareRatio !== null) {
    const denominator = globalUsed + plannedUnits;
    jobShareAfterPlanned = denominator === 0 ? null : (jobUsed + plannedUnits) / denominator;
    if (jobShareAfterPlanned !== null && jobShareAfterPlanned > resolved.maxJobShareRatio) {
      blockers.push('job-share-exceeded');
      let remainingJob = jobUsed;
      let remainingGlobal = globalUsed;
      for (const event of inWindow) {
        remainingGlobal -= event.units;
        if (event.jobId === input.jobId) remainingJob -= event.units;
        const share = (remainingJob + plannedUnits) / (remainingGlobal + plannedUnits);
        if (share <= resolved.maxJobShareRatio) {
          unblockTimes.push(event.atMs + windowMs);
          break;
        }
      }
    }
  }

  if (
    input.declaredRemainingUnits !== undefined &&
    input.declaredRemainingUnits !== null &&
    input.declaredRemainingUnits !== globalRemaining
  ) {
    blockers.push('declared-remaining-mismatch');
  }

  const rateBlocked = blockers.some(
    (blocker) =>
      blocker === 'global-cap-exceeded' ||
      blocker.startsWith('stage-cap-exceeded') ||
      blocker === 'job-share-exceeded',
  );
  const low =
    !rateBlocked && globalRemaining / globalCapUnits <= resolved.warnRemainingRatio;
  const verdict: AutoAcquireRateLimitVerdict = rateBlocked
    ? 'rate-limited'
    : low
      ? 'low'
      : 'available';

  if (!input.membershipSwitchRef) blockers.push('membership-switch-missing');

  const runAllowed = enabled && !rateBlocked && Boolean(input.membershipSwitchRef);
  const nextAllowedAt = rateBlocked
    ? unblockTimes.length === 0
      ? null
      : new Date(Math.max(...unblockTimes)).toISOString()
    : input.now;

  return {
    ...base,
    verdict,
    runAllowed,
    globalUsedUnits: globalUsed,
    globalRemainingUnits: globalRemaining,
    stageUsedUnits: stageUsed,
    stageRemainingUnits: stageRemaining,
    jobUsedUnits: jobUsed,
    jobShareAfterPlanned,
    nextAllowedAt,
    blockers,
    passed: runAllowed && blockers.length === 0,
  };
}

export function summarizeAutoAcquireRateLimit(
  cases: AutoAcquireRateLimitCase[],
  config: AutoAcquireRateLimitConfig = {},
  options: { enabled?: boolean } = {},
): AutoAcquireRateLimitSummary {
  const enabled = options.enabled ?? false;
  const assessments = cases.map((item) => assessAutoAcquireRateLimit(item, config, options));
  const byVerdict = (verdict: AutoAcquireRateLimitVerdict) =>
    assessments.filter((item) => item.verdict === verdict).map((item) => item.jobId);

  const assetCounts = new Map<string, number>();
  for (const item of cases) assetCounts.set(item.assetRef, (assetCounts.get(item.assetRef) ?? 0) + 1);
  const duplicateAssetRefs = [...assetCounts.entries()]
    .filter(([, count]) => count > 1)
    .map(([assetRef]) => assetRef);

  const fingerprint = fnv1a(
    assessments.map((item) => `${item.jobId}:${item.verdict}:${item.globalUsedUnits ?? 'null'}`).join('|'),
  );
  const fingerprintMatches =
    config.declaredFingerprint === undefined ? null : config.declaredFingerprint === fingerprint;

  return {
    enabled,
    total: cases.length,
    availableJobIds: byVerdict('available'),
    lowJobIds: byVerdict('low'),
    rateLimitedJobIds: byVerdict('rate-limited'),
    heldLegalJobIds: byVerdict('held-legal'),
    compromisedJobIds: byVerdict('compromised'),
    incompleteJobIds: byVerdict('incomplete'),
    unknownJobIds: byVerdict('unknown-no-evidence'),
    duplicateAssetRefs,
    coverage:
      config.expectedJobs === undefined || config.expectedJobs <= 0
        ? null
        : cases.length / config.expectedJobs,
    fingerprint,
    fingerprintMatches,
    passed:
      enabled &&
      cases.length > 0 &&
      duplicateAssetRefs.length === 0 &&
      fingerprintMatches !== false &&
      assessments.every((item) => item.passed),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertAutoAcquireRateLimitAllowed(
  input: AutoAcquireRateLimitCase,
  config: AutoAcquireRateLimitConfig = {},
  options: { enabled?: boolean } = {},
): AutoAcquireRateLimitAssessment {
  const assessment = assessAutoAcquireRateLimit(input, config, options);
  if (!assessment.runAllowed) {
    throw new Error(
      `auto-acquire-rate-limit: run not allowed verdict=${assessment.verdict} blockers=${assessment.blockers.join(',')}`,
    );
  }
  return assessment;
}
