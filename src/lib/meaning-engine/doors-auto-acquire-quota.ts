// 意义引擎自动化配额口径 · 真接线新功能片 (liudi-new-s5w212-1225, 2026-12-25)
//
// 管"自动化获取本周期预算还剩多少、拟跑量装不装得下、
// 按当前燃速会不会在周期结束前烧穿":
// 与速率片分工——速率管滚动窗内跑多快(旧用量滑出即解挡),
// 限流管逐件准入应放应挡,本片管固定周期配额账:周期内
// 用量只增不滑出,装不下恒挡到周期重置,不编造提前解挡时刻。
// - 周期与全局配额必须注入:periodStart/periodEnd/
//   periodCapUnits 缺一判 incomplete 不垫判定,不拿默认值
//   冒充定版配额;周期倒置/坏时刻直接抛。
// - 账面三件分开:已消耗 consumed(本周期事件重算)、
//   已预留 reserved(占额未消耗,拟跑量须与预留一起装),
//   剩余 remaining = 配额 - 已消耗 - 已预留;预留不冒充
//   消耗,消耗不吞预留,声明剩余重算对版不符点名。
// - 单任务分配:jobCapUnits 注入才判本任务账,未注入本任务
//   剩余恒 null 不垫判定;全局有余不掩盖本任务分配打满,
//   本任务有余不掩盖全局配额打满,逐账点名。
// - 结转:carryoverUnits 注入才进有效配额,且受
//   maxCarryoverRatio 封顶(未注入封顶比例时结转恒不生效
//   并点名,不默认全额结转);超封顶部分明标截断量。
// - 燃速预测:按周期已流逝比例外推全周期消耗,预测超配额
//   明标 quota-at-risk(现在装得下也不掩盖会烧穿);
//   周期刚开始流逝为零预测恒 null 不外推;预测只预警
//   不恒挡,恒挡只认账面装不下。
// - 低水位:剩余比例 <= warnRemainingRatio 明标 low。
// - 超额破例唯指挥官:overageApprovalRef 须指挥官批准引用
//   才许超额跑并计数露出 overage-used,自批/他人不采信;
//   法律保留批准也不许跑。
// - 周期外事件:周期开始前的用量不进本周期账并明标
//   excludedBeforePeriodUnits,不静默吞;未来事件直接抛。
// - now 在周期前判 not-started(nextAllowedAt=周期开始),
//   now 达/过周期结束判 period-expired 须新周期配额注入,
//   不自动续期冒充还有额。
// - 运行须会员开关:配额有余也须 membershipSwitchRef,
//   开关只管资格不放大配额;法律保留恒 held-legal。
// - 摘要变更 compromised 优先一切;无事件恒
//   unknown-no-evidence 不冒充满额可用;覆盖分母未注入
//   恒 null;事件重复 id/凭证字段/坏配置直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   runAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进配额账冒充实测。

export interface AutoAcquireQuotaEvent {
  eventId: string;
  jobId: string;
  /** 本次运行消耗的配额单位,须正整数。 */
  units: number;
  evidenceRef: string;
  at: string;
}

export interface AutoAcquireQuotaCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  /** 运行资格开关引用;没开关不许跑。 */
  membershipSwitchRef?: string;
  /** 法律保留恒 held-legal,不自动跑。 */
  legalHold?: boolean;
  /** 全管线本周期用量账;异任务事件计全局,不计本任务分配分子。 */
  events: AutoAcquireQuotaEvent[];
  /** 已预留未消耗量,占额;缺省 0。 */
  reservedUnits?: number;
  /** 拟跑量。 */
  plannedUnits: number;
  now: string;
  /** 超额破例批准引用;唯指挥官批准采信。 */
  overageApprovalRef?: string;
  overageApproverRole?: 'commander' | 'self' | 'other';
  /** 声明的剩余量,重算对版,不符点名。 */
  declaredRemainingUnits?: number | null;
}

export interface AutoAcquireQuotaConfig {
  /** 周期开始/结束时刻;未注入判 incomplete 不垫。 */
  periodStart?: string;
  periodEnd?: string;
  /** 本周期全局配额单位;未注入判 incomplete 不垫。 */
  periodCapUnits?: number;
  /** 本任务分配上限;未注入本任务剩余恒 null。 */
  jobCapUnits?: number;
  /** 上周期结转量;须配 maxCarryoverRatio 才生效。 */
  carryoverUnits?: number;
  /** 结转封顶比例(占本周期配额)0..1;未注入结转不生效。 */
  maxCarryoverRatio?: number;
  /** 剩余比例 <= 此值标 low,可配 0..1,默认 0.2 只是口径起点。 */
  warnRemainingRatio?: number;
  /** 覆盖分母(应在册任务数);未注入覆盖率恒 null。 */
  expectedJobs?: number;
  declaredFingerprint?: string;
}

export type AutoAcquireQuotaVerdict =
  | 'available'
  | 'low'
  | 'quota-at-risk'
  | 'quota-exceeded'
  | 'not-started'
  | 'period-expired'
  | 'held-legal'
  | 'compromised'
  | 'incomplete'
  | 'unknown-no-evidence';

export interface AutoAcquireQuotaAssessment {
  enabled: boolean;
  jobId: string;
  verdict: AutoAcquireQuotaVerdict;
  runAllowed: boolean;
  plannedUnits: number;
  /** 有效配额 = 本周期配额 + 生效结转;未注入周期/配额恒 null。 */
  effectiveCapUnits: number | null;
  consumedUnits: number | null;
  reservedUnits: number;
  remainingUnits: number | null;
  jobConsumedUnits: number | null;
  /** 本任务分配未注入恒 null,不垫任务余量。 */
  jobRemainingUnits: number | null;
  /** 结转生效量/被封顶截断量;未注入结转恒 null。 */
  carryoverAppliedUnits: number | null;
  carryoverTruncatedUnits: number | null;
  /** 周期开始前被排除的用量,如实报不静默吞。 */
  excludedBeforePeriodUnits: number | null;
  /** 燃速外推全周期消耗;流逝为零恒 null 不外推。 */
  projectedPeriodUnits: number | null;
  overageUsed: boolean;
  nextAllowedAt: string | null;
  blockers: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireQuotaSummary {
  enabled: boolean;
  total: number;
  availableJobIds: string[];
  lowJobIds: string[];
  atRiskJobIds: string[];
  exceededJobIds: string[];
  notStartedJobIds: string[];
  periodExpiredJobIds: string[];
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

export const AUTO_ACQUIRE_QUOTA_SNAPSHOT = {
  defaultEnabled: false,
  evidenceRequired: true,
  emptyIsPass: false,
  periodAndCapMustBeInjected: true,
  consumedAndReservedCountedSeparately: true,
  jobCapMissingIsNullNotPadded: true,
  carryoverNeedsCapRatioToApply: true,
  burnRateProjectionWarnsNotBlocks: true,
  overageOnlyCommanderApproval: true,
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
    throw new Error(`auto-acquire-quota: invalid ${name} ${value}`);
  }
  return value;
}

function nonNegativeInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`auto-acquire-quota: invalid ${name} ${value}`);
  }
  return value;
}

function parseTime(value: string, name: string): number {
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) {
    throw new Error(`auto-acquire-quota: invalid ${name} ${value}`);
  }
  return ms;
}

function ratio(value: number, name: string, allowZero: boolean): number {
  const lowOk = allowZero ? value >= 0 : value > 0;
  if (!Number.isFinite(value) || !lowOk || value > 1) {
    throw new Error(`auto-acquire-quota: invalid ${name} ${value}`);
  }
  return value;
}

function rejectCredentialKeys(value: unknown, path: string): void {
  if (value === null || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (CREDENTIAL_KEY.test(key)) {
      throw new Error(`auto-acquire-quota: credential field ${path}.${key}`);
    }
    rejectCredentialKeys(child, `${path}.${key}`);
  }
}

export function assessAutoAcquireQuota(
  input: AutoAcquireQuotaCase,
  config: AutoAcquireQuotaConfig = {},
  options: { enabled?: boolean } = {},
): AutoAcquireQuotaAssessment {
  rejectCredentialKeys(input, 'case');
  const enabled = options.enabled ?? false;
  const plannedUnits = positiveInt(input.plannedUnits, 'plannedUnits');
  const reservedUnits = nonNegativeInt(input.reservedUnits ?? 0, 'reservedUnits');
  const nowMs = parseTime(input.now, 'now');

  if (config.periodCapUnits !== undefined) positiveInt(config.periodCapUnits, 'periodCapUnits');
  if (config.jobCapUnits !== undefined) positiveInt(config.jobCapUnits, 'jobCapUnits');
  if (config.carryoverUnits !== undefined) nonNegativeInt(config.carryoverUnits, 'carryoverUnits');
  if (config.maxCarryoverRatio !== undefined) {
    ratio(config.maxCarryoverRatio, 'maxCarryoverRatio', true);
  }
  const warn = ratio(config.warnRemainingRatio ?? 0.2, 'warnRemainingRatio', true);

  const seen = new Set<string>();
  const events = input.events.map((event) => {
    if (!event.eventId || !event.jobId || !event.evidenceRef) {
      throw new Error('auto-acquire-quota: event missing id/job/evidence');
    }
    if (seen.has(event.eventId)) {
      throw new Error(`auto-acquire-quota: duplicate eventId ${event.eventId}`);
    }
    seen.add(event.eventId);
    positiveInt(event.units, 'event.units');
    const atMs = parseTime(event.at, 'event.at');
    if (atMs > nowMs) {
      throw new Error(`auto-acquire-quota: future event ${event.eventId}`);
    }
    return { ...event, atMs };
  });

  const base = {
    enabled,
    jobId: input.jobId,
    plannedUnits,
    reservedUnits,
    overageUsed: false,
    delivered: false as const,
    accepted: false as const,
    price: null,
    chainClosed: false as const,
  };
  const nulls = {
    effectiveCapUnits: null,
    consumedUnits: null,
    remainingUnits: null,
    jobConsumedUnits: null,
    jobRemainingUnits: null,
    carryoverAppliedUnits: null,
    carryoverTruncatedUnits: null,
    excludedBeforePeriodUnits: null,
    projectedPeriodUnits: null,
  };

  if (input.payloadDigest !== input.currentDigest) {
    return {
      ...base,
      ...nulls,
      verdict: 'compromised',
      runAllowed: false,
      nextAllowedAt: null,
      blockers: ['digest-mismatch'],
      passed: false,
    };
  }

  if (input.legalHold) {
    return {
      ...base,
      ...nulls,
      verdict: 'held-legal',
      runAllowed: false,
      nextAllowedAt: null,
      blockers: ['legal-hold'],
      passed: false,
    };
  }

  const blockers: string[] = [];
  if (config.periodStart === undefined) blockers.push('period-start-not-injected');
  if (config.periodEnd === undefined) blockers.push('period-end-not-injected');
  if (config.periodCapUnits === undefined) blockers.push('period-cap-not-injected');
  if (blockers.length > 0) {
    return {
      ...base,
      ...nulls,
      verdict: 'incomplete',
      runAllowed: false,
      nextAllowedAt: null,
      blockers,
      passed: false,
    };
  }

  const periodStartMs = parseTime(config.periodStart as string, 'periodStart');
  const periodEndMs = parseTime(config.periodEnd as string, 'periodEnd');
  if (periodEndMs <= periodStartMs) {
    throw new Error('auto-acquire-quota: periodEnd must be after periodStart');
  }
  const periodCap = config.periodCapUnits as number;

  let carryoverApplied: number | null = null;
  let carryoverTruncated: number | null = null;
  if (config.carryoverUnits !== undefined) {
    if (config.maxCarryoverRatio === undefined) {
      carryoverApplied = 0;
      carryoverTruncated = config.carryoverUnits;
      blockers.push('carryover-without-cap-ratio-not-applied');
    } else {
      const cap = Math.floor(periodCap * config.maxCarryoverRatio);
      carryoverApplied = Math.min(config.carryoverUnits, cap);
      carryoverTruncated = config.carryoverUnits - carryoverApplied;
    }
  }
  const effectiveCap = periodCap + (carryoverApplied ?? 0);

  if (nowMs < periodStartMs) {
    return {
      ...base,
      ...nulls,
      effectiveCapUnits: effectiveCap,
      carryoverAppliedUnits: carryoverApplied,
      carryoverTruncatedUnits: carryoverTruncated,
      verdict: 'not-started',
      runAllowed: false,
      nextAllowedAt: config.periodStart as string,
      blockers: [...blockers, 'period-not-started'],
      passed: false,
    };
  }

  if (nowMs >= periodEndMs) {
    return {
      ...base,
      ...nulls,
      effectiveCapUnits: effectiveCap,
      carryoverAppliedUnits: carryoverApplied,
      carryoverTruncatedUnits: carryoverTruncated,
      verdict: 'period-expired',
      runAllowed: false,
      nextAllowedAt: null,
      blockers: [...blockers, 'period-expired-needs-new-quota'],
      passed: false,
    };
  }

  if (events.length === 0) {
    return {
      ...base,
      ...nulls,
      effectiveCapUnits: effectiveCap,
      carryoverAppliedUnits: carryoverApplied,
      carryoverTruncatedUnits: carryoverTruncated,
      verdict: 'unknown-no-evidence',
      runAllowed: false,
      nextAllowedAt: null,
      blockers: [...blockers, 'no-evidence'],
      passed: false,
    };
  }

  const inPeriod = events.filter((event) => event.atMs >= periodStartMs);
  const excludedBefore = events
    .filter((event) => event.atMs < periodStartMs)
    .reduce((sum, event) => sum + event.units, 0);
  const consumed = inPeriod.reduce((sum, event) => sum + event.units, 0);
  const jobConsumed = inPeriod
    .filter((event) => event.jobId === input.jobId)
    .reduce((sum, event) => sum + event.units, 0);
  const remaining = effectiveCap - consumed - reservedUnits;
  const jobRemaining =
    config.jobCapUnits === undefined ? null : config.jobCapUnits - jobConsumed - reservedUnits;

  let quotaBlocked = false;
  if (plannedUnits > remaining) {
    blockers.push('period-quota-exceeded');
    quotaBlocked = true;
  }
  if (jobRemaining !== null && plannedUnits > jobRemaining) {
    blockers.push('job-allocation-exceeded');
    quotaBlocked = true;
  }

  const commanderOverage =
    quotaBlocked &&
    Boolean(input.overageApprovalRef) &&
    input.overageApproverRole === 'commander';
  if (quotaBlocked && input.overageApprovalRef && !commanderOverage) {
    blockers.push('overage-approval-not-commander');
  }
  const overageUsed = commanderOverage;
  if (overageUsed) blockers.push('overage-used');

  if (
    input.declaredRemainingUnits !== undefined &&
    input.declaredRemainingUnits !== null &&
    input.declaredRemainingUnits !== remaining
  ) {
    blockers.push('declared-remaining-mismatch');
  }

  const elapsedRatio = (nowMs - periodStartMs) / (periodEndMs - periodStartMs);
  const projected = elapsedRatio <= 0 ? null : Math.ceil(consumed / elapsedRatio);
  const atRisk = !quotaBlocked && projected !== null && projected > effectiveCap;
  const low = !quotaBlocked && !atRisk && remaining / effectiveCap <= warn;
  const verdict: AutoAcquireQuotaVerdict = quotaBlocked
    ? 'quota-exceeded'
    : atRisk
      ? 'quota-at-risk'
      : low
        ? 'low'
        : 'available';

  if (!input.membershipSwitchRef) blockers.push('membership-switch-missing');

  const runAllowed =
    enabled && (!quotaBlocked || overageUsed) && Boolean(input.membershipSwitchRef);
  const nextAllowedAt = quotaBlocked && !overageUsed ? (config.periodEnd as string) : input.now;

  return {
    ...base,
    verdict,
    runAllowed,
    effectiveCapUnits: effectiveCap,
    consumedUnits: consumed,
    remainingUnits: remaining,
    jobConsumedUnits: jobConsumed,
    jobRemainingUnits: jobRemaining,
    carryoverAppliedUnits: carryoverApplied,
    carryoverTruncatedUnits: carryoverTruncated,
    excludedBeforePeriodUnits: excludedBefore,
    projectedPeriodUnits: projected,
    overageUsed,
    nextAllowedAt,
    blockers,
    passed: runAllowed && blockers.length === 0,
  };
}

export function summarizeAutoAcquireQuota(
  cases: AutoAcquireQuotaCase[],
  config: AutoAcquireQuotaConfig = {},
  options: { enabled?: boolean } = {},
): AutoAcquireQuotaSummary {
  const enabled = options.enabled ?? false;
  const assessments = cases.map((item) => assessAutoAcquireQuota(item, config, options));
  const byVerdict = (verdict: AutoAcquireQuotaVerdict) =>
    assessments.filter((item) => item.verdict === verdict).map((item) => item.jobId);

  const assetCounts = new Map<string, number>();
  for (const item of cases) assetCounts.set(item.assetRef, (assetCounts.get(item.assetRef) ?? 0) + 1);
  const duplicateAssetRefs = [...assetCounts.entries()]
    .filter(([, count]) => count > 1)
    .map(([assetRef]) => assetRef);

  const fingerprint = fnv1a(
    assessments.map((item) => `${item.jobId}:${item.verdict}:${item.consumedUnits ?? 'null'}`).join('|'),
  );
  const fingerprintMatches =
    config.declaredFingerprint === undefined ? null : config.declaredFingerprint === fingerprint;

  return {
    enabled,
    total: cases.length,
    availableJobIds: byVerdict('available'),
    lowJobIds: byVerdict('low'),
    atRiskJobIds: byVerdict('quota-at-risk'),
    exceededJobIds: byVerdict('quota-exceeded'),
    notStartedJobIds: byVerdict('not-started'),
    periodExpiredJobIds: byVerdict('period-expired'),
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

export function assertAutoAcquireQuotaAllowed(
  input: AutoAcquireQuotaCase,
  config: AutoAcquireQuotaConfig = {},
  options: { enabled?: boolean } = {},
): AutoAcquireQuotaAssessment {
  const assessment = assessAutoAcquireQuota(input, config, options);
  if (!assessment.runAllowed) {
    throw new Error(
      `auto-acquire-quota: run not allowed verdict=${assessment.verdict} blockers=${assessment.blockers.join(',')}`,
    );
  }
  return assessment;
}
