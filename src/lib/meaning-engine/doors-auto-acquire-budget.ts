// 意义引擎自动化预算口径 · 真接线新功能片 (liudi-new-s5w213-1225, 2026-12-25)
//
// 管"自动化获取本周期预算分到哪些信封、每个信封还剩多少、
// 拟花量装不装得下、按当前燃速何时烧穿":
// 与配额片分工——配额管单一周期总量账(装不下挡到重置),
// 速率管滚动窗跑多快,限流管逐件准入;本片管多信封预算
// 分配账:总额分到 fetch/compute/storage/send-judge/user 等
// 信封,信封间不许私自挪用,总额有余不掩盖单信封打满。
// - 总额与信封分配必须注入:totalBudgetUnits/envelopeCaps
//   缺一判 incomplete 不垫判定;信封分配合计超总额判
//   over-allocated 点名,不拿超分冒充有钱;未分配部分
//   明报 unallocatedUnits,不静默并入任一信封。
// - 账面三件分开:已花 spent(事件重算)、已承诺 committed
//   (占额未花,拟花量须与承诺一起装)、剩余 remaining;
//   承诺不冒充已花,已花不吞承诺,声明剩余对版不符点名。
// - 拟花信封必须在分配表内:表外信封恒挡 unknown-envelope,
//   不许临时开信封绕分配;事件落表外信封同样点名恒挡。
// - 信封间调拨:transfer 须指挥官批准引用才生效并露出
//   transfer-applied,自批/他人/无引用调拨恒不生效并点名,
//   调拨后源信封不得为负、目标信封分配相应增减对账。
// - 预留金:reserveRatio 注入才从总额先扣预留,拟花量
//   不许动预留(动预留须指挥官批准并露出 reserve-used);
//   未注入预留比例恒 null 不编造预留结论。
// - 燃速与耗尽预测:按周期流逝外推全周期花费,预测超总额
//   明标 budget-at-risk 只预警不恒挡;预计耗尽时刻按
//   已花/流逝时长外推,流逝为零或已花为零恒 null 不外推。
// - 低水位:信封剩余比例 <= warnRemainingRatio 明标 low。
// - 超支破例唯指挥官:overageApprovalRef 须指挥官批准才许
//   超信封/超总额花并露出 overage-used,自批不采信;
//   预算冻结 budgetFrozen 恒 held-frozen,批准也不许花;
//   法律保留恒 held-legal。
// - 周期:now 在周期前 not-started,达/过周期结束
//   period-expired 不自动续预算;周期外事件排除并明标。
// - 花钱须会员开关:预算有余也须 membershipSwitchRef,
//   开关只管资格不放大预算。金额一律抽象预算单位,
//   price=null,不写死任何价格/费率。
// - 摘要变更 compromised 优先一切;无事件恒
//   unknown-no-evidence;覆盖分母未注入恒 null;
//   重复事件/凭证字段/坏配置直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   spendAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进预算账冒充实测。

export type AutoAcquireBudgetEnvelope =
  | 'fetch'
  | 'compute'
  | 'storage'
  | 'send-judge'
  | 'user';

export interface AutoAcquireBudgetEvent {
  eventId: string;
  jobId: string;
  envelope: AutoAcquireBudgetEnvelope;
  /** 本次花费的预算单位,须正整数。 */
  units: number;
  evidenceRef: string;
  at: string;
}

export interface AutoAcquireBudgetTransfer {
  fromEnvelope: AutoAcquireBudgetEnvelope;
  toEnvelope: AutoAcquireBudgetEnvelope;
  units: number;
  /** 调拨批准引用;唯指挥官批准生效。 */
  approvalRef?: string;
  approverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireBudgetCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  /** 预算冻结恒 held-frozen,批准也不许花。 */
  budgetFrozen?: boolean;
  events: AutoAcquireBudgetEvent[];
  /** 拟花信封与拟花量。 */
  plannedEnvelope: AutoAcquireBudgetEnvelope;
  plannedUnits: number;
  /** 已承诺未花量(占拟花信封额);缺省 0。 */
  committedUnits?: number;
  /** 信封间调拨;无指挥官批准恒不生效。 */
  transfer?: AutoAcquireBudgetTransfer;
  now: string;
  overageApprovalRef?: string;
  overageApproverRole?: 'commander' | 'self' | 'other';
  /** 动预留金批准;唯指挥官批准采信。 */
  reserveApprovalRef?: string;
  reserveApproverRole?: 'commander' | 'self' | 'other';
  declaredRemainingUnits?: number | null;
}

export interface AutoAcquireBudgetConfig {
  periodStart?: string;
  periodEnd?: string;
  /** 本周期预算总额单位;未注入判 incomplete。 */
  totalBudgetUnits?: number;
  /** 信封分配表;未注入判 incomplete,合计超总额点名。 */
  envelopeCaps?: Partial<Record<AutoAcquireBudgetEnvelope, number>>;
  /** 预留金比例 0..1;未注入预留恒 null。 */
  reserveRatio?: number;
  warnRemainingRatio?: number;
  expectedJobs?: number;
  declaredFingerprint?: string;
}

export type AutoAcquireBudgetVerdict =
  | 'available'
  | 'low'
  | 'budget-at-risk'
  | 'budget-exceeded'
  | 'over-allocated'
  | 'not-started'
  | 'period-expired'
  | 'held-frozen'
  | 'held-legal'
  | 'compromised'
  | 'incomplete'
  | 'unknown-no-evidence';

export interface AutoAcquireBudgetAssessment {
  enabled: boolean;
  jobId: string;
  verdict: AutoAcquireBudgetVerdict;
  spendAllowed: boolean;
  plannedEnvelope: AutoAcquireBudgetEnvelope;
  plannedUnits: number;
  totalBudgetUnits: number | null;
  /** 分配合计与未分配量;未注入恒 null。 */
  allocatedUnits: number | null;
  unallocatedUnits: number | null;
  /** 预留金;未注入 reserveRatio 恒 null。 */
  reserveUnits: number | null;
  envelopeCapUnits: number | null;
  envelopeSpentUnits: number | null;
  committedUnits: number;
  envelopeRemainingUnits: number | null;
  totalSpentUnits: number | null;
  totalRemainingUnits: number | null;
  excludedOutsidePeriodUnits: number | null;
  projectedPeriodUnits: number | null;
  /** 预计耗尽时刻;流逝/已花为零恒 null。 */
  projectedExhaustionAt: string | null;
  transferApplied: boolean;
  reserveUsed: boolean;
  overageUsed: boolean;
  blockers: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireBudgetSummary {
  enabled: boolean;
  total: number;
  availableJobIds: string[];
  lowJobIds: string[];
  atRiskJobIds: string[];
  exceededJobIds: string[];
  overAllocatedJobIds: string[];
  notStartedJobIds: string[];
  periodExpiredJobIds: string[];
  heldFrozenJobIds: string[];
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

export const AUTO_ACQUIRE_BUDGET_SNAPSHOT = {
  defaultEnabled: false,
  evidenceRequired: true,
  emptyIsPass: false,
  totalAndEnvelopesMustBeInjected: true,
  overAllocationNamedNotPadded: true,
  spentAndCommittedCountedSeparately: true,
  unknownEnvelopeNeverSpends: true,
  transferOnlyCommanderApproval: true,
  reserveNeedsRatioAndCommanderToUse: true,
  burnProjectionWarnsNotBlocks: true,
  overageOnlyCommanderApproval: true,
  frozenBudgetNeverSpends: true,
  membershipSwitchRequiredToSpend: true,
  defaultWarnRemainingRatio: 0.2,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

const CREDENTIAL_KEY = /(credential|secret|password|token|api[-_]?key|raw[-_]?user)/i;
const ENVELOPES: AutoAcquireBudgetEnvelope[] = [
  'fetch',
  'compute',
  'storage',
  'send-judge',
  'user',
];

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
    throw new Error(`auto-acquire-budget: invalid ${name} ${value}`);
  }
  return value;
}

function nonNegativeInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`auto-acquire-budget: invalid ${name} ${value}`);
  }
  return value;
}

function parseTime(value: string, name: string): number {
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) {
    throw new Error(`auto-acquire-budget: invalid ${name} ${value}`);
  }
  return ms;
}

function ratio(value: number, name: string, allowZero: boolean): number {
  const lowOk = allowZero ? value >= 0 : value > 0;
  if (!Number.isFinite(value) || !lowOk || value > 1) {
    throw new Error(`auto-acquire-budget: invalid ${name} ${value}`);
  }
  return value;
}

function rejectCredentialKeys(value: unknown, path: string): void {
  if (value === null || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (CREDENTIAL_KEY.test(key)) {
      throw new Error(`auto-acquire-budget: credential field ${path}.${key}`);
    }
    rejectCredentialKeys(child, `${path}.${key}`);
  }
}

export function assessAutoAcquireBudget(
  input: AutoAcquireBudgetCase,
  config: AutoAcquireBudgetConfig = {},
  options: { enabled?: boolean } = {},
): AutoAcquireBudgetAssessment {
  rejectCredentialKeys(input, 'case');
  const enabled = options.enabled ?? false;
  const plannedUnits = positiveInt(input.plannedUnits, 'plannedUnits');
  const committedUnits = nonNegativeInt(input.committedUnits ?? 0, 'committedUnits');
  const nowMs = parseTime(input.now, 'now');
  if (!ENVELOPES.includes(input.plannedEnvelope)) {
    throw new Error(`auto-acquire-budget: unknown plannedEnvelope ${input.plannedEnvelope}`);
  }

  if (config.totalBudgetUnits !== undefined) {
    positiveInt(config.totalBudgetUnits, 'totalBudgetUnits');
  }
  if (config.reserveRatio !== undefined) ratio(config.reserveRatio, 'reserveRatio', true);
  const warn = ratio(config.warnRemainingRatio ?? 0.2, 'warnRemainingRatio', true);
  const caps: Partial<Record<AutoAcquireBudgetEnvelope, number>> = {};
  if (config.envelopeCaps !== undefined) {
    for (const [key, value] of Object.entries(config.envelopeCaps)) {
      if (!ENVELOPES.includes(key as AutoAcquireBudgetEnvelope)) {
        throw new Error(`auto-acquire-budget: unknown envelope cap ${key}`);
      }
      caps[key as AutoAcquireBudgetEnvelope] = nonNegativeInt(value as number, `envelopeCaps.${key}`);
    }
  }
  if (input.transfer !== undefined) {
    positiveInt(input.transfer.units, 'transfer.units');
    if (input.transfer.fromEnvelope === input.transfer.toEnvelope) {
      throw new Error('auto-acquire-budget: transfer from and to same envelope');
    }
  }

  const seen = new Set<string>();
  const events = input.events.map((event) => {
    if (!event.eventId || !event.jobId || !event.evidenceRef) {
      throw new Error('auto-acquire-budget: event missing id/job/evidence');
    }
    if (!ENVELOPES.includes(event.envelope)) {
      throw new Error(`auto-acquire-budget: unknown event envelope ${event.envelope}`);
    }
    if (seen.has(event.eventId)) {
      throw new Error(`auto-acquire-budget: duplicate eventId ${event.eventId}`);
    }
    seen.add(event.eventId);
    positiveInt(event.units, 'event.units');
    const atMs = parseTime(event.at, 'event.at');
    if (atMs > nowMs) throw new Error(`auto-acquire-budget: future event ${event.eventId}`);
    return { ...event, atMs };
  });

  const base = {
    enabled,
    jobId: input.jobId,
    plannedEnvelope: input.plannedEnvelope,
    plannedUnits,
    committedUnits,
    transferApplied: false,
    reserveUsed: false,
    overageUsed: false,
    delivered: false as const,
    accepted: false as const,
    price: null,
    chainClosed: false as const,
  };
  const nulls = {
    totalBudgetUnits: null,
    allocatedUnits: null,
    unallocatedUnits: null,
    reserveUnits: null,
    envelopeCapUnits: null,
    envelopeSpentUnits: null,
    envelopeRemainingUnits: null,
    totalSpentUnits: null,
    totalRemainingUnits: null,
    excludedOutsidePeriodUnits: null,
    projectedPeriodUnits: null,
    projectedExhaustionAt: null,
  };

  if (input.payloadDigest !== input.currentDigest) {
    return { ...base, ...nulls, verdict: 'compromised', spendAllowed: false, blockers: ['digest-mismatch'], passed: false };
  }
  if (input.legalHold) {
    return { ...base, ...nulls, verdict: 'held-legal', spendAllowed: false, blockers: ['legal-hold'], passed: false };
  }
  if (input.budgetFrozen) {
    return { ...base, ...nulls, verdict: 'held-frozen', spendAllowed: false, blockers: ['budget-frozen'], passed: false };
  }

  const blockers: string[] = [];
  if (config.periodStart === undefined) blockers.push('period-start-not-injected');
  if (config.periodEnd === undefined) blockers.push('period-end-not-injected');
  if (config.totalBudgetUnits === undefined) blockers.push('total-budget-not-injected');
  if (config.envelopeCaps === undefined) blockers.push('envelope-caps-not-injected');
  if (blockers.length > 0) {
    return { ...base, ...nulls, verdict: 'incomplete', spendAllowed: false, blockers, passed: false };
  }

  const periodStartMs = parseTime(config.periodStart as string, 'periodStart');
  const periodEndMs = parseTime(config.periodEnd as string, 'periodEnd');
  if (periodEndMs <= periodStartMs) {
    throw new Error('auto-acquire-budget: periodEnd must be after periodStart');
  }
  const totalBudget = config.totalBudgetUnits as number;
  const allocated = Object.values(caps).reduce((sum, value) => sum + (value ?? 0), 0);
  const unallocated = totalBudget - allocated;
  const reserveUnits =
    config.reserveRatio === undefined ? null : Math.floor(totalBudget * config.reserveRatio);
  const totals = {
    totalBudgetUnits: totalBudget,
    allocatedUnits: allocated,
    unallocatedUnits: unallocated,
    reserveUnits,
  };

  if (allocated > totalBudget) {
    return {
      ...base,
      ...nulls,
      ...totals,
      verdict: 'over-allocated',
      spendAllowed: false,
      blockers: ['envelope-allocation-exceeds-total'],
      passed: false,
    };
  }
  if (nowMs < periodStartMs) {
    return { ...base, ...nulls, ...totals, verdict: 'not-started', spendAllowed: false, blockers: ['period-not-started'], passed: false };
  }
  if (nowMs >= periodEndMs) {
    return { ...base, ...nulls, ...totals, verdict: 'period-expired', spendAllowed: false, blockers: ['period-expired-needs-new-budget'], passed: false };
  }
  if (events.length === 0) {
    return { ...base, ...nulls, ...totals, verdict: 'unknown-no-evidence', spendAllowed: false, blockers: ['no-evidence'], passed: false };
  }

  // 调拨:唯指挥官批准生效,生效后改分配表对账。
  let transferApplied = false;
  const effectiveCaps = { ...caps };
  if (input.transfer !== undefined) {
    const { fromEnvelope, toEnvelope, units } = input.transfer;
    const commander =
      Boolean(input.transfer.approvalRef) && input.transfer.approverRole === 'commander';
    if (!commander) {
      blockers.push('transfer-not-commander-approved-not-applied');
    } else if ((effectiveCaps[fromEnvelope] ?? 0) < units) {
      blockers.push('transfer-exceeds-source-envelope-not-applied');
    } else {
      effectiveCaps[fromEnvelope] = (effectiveCaps[fromEnvelope] ?? 0) - units;
      effectiveCaps[toEnvelope] = (effectiveCaps[toEnvelope] ?? 0) + units;
      transferApplied = true;
      blockers.push('transfer-applied');
    }
  }

  const inPeriod = events.filter((event) => event.atMs >= periodStartMs && event.atMs < periodEndMs);
  const excludedOutside = events
    .filter((event) => event.atMs < periodStartMs || event.atMs >= periodEndMs)
    .reduce((sum, event) => sum + event.units, 0);
  const totalSpent = inPeriod.reduce((sum, event) => sum + event.units, 0);
  const envelopeSpent = inPeriod
    .filter((event) => event.envelope === input.plannedEnvelope)
    .reduce((sum, event) => sum + event.units, 0);
  const outsideEnvelopeEvents = inPeriod.filter(
    (event) => effectiveCaps[event.envelope] === undefined,
  );
  if (outsideEnvelopeEvents.length > 0) blockers.push('event-in-unallocated-envelope');

  const envelopeCap = effectiveCaps[input.plannedEnvelope] ?? null;
  if (envelopeCap === null) blockers.push('unknown-envelope-not-allocated');
  const envelopeRemaining =
    envelopeCap === null ? null : envelopeCap - envelopeSpent - committedUnits;
  const totalRemaining = totalBudget - totalSpent - committedUnits;

  let budgetBlocked = envelopeCap === null || outsideEnvelopeEvents.length > 0;
  if (envelopeRemaining !== null && plannedUnits > envelopeRemaining) {
    blockers.push('envelope-budget-exceeded');
    budgetBlocked = true;
  }
  // 预留金:拟花后总额剩余不得跌破预留,除非指挥官批准动预留。
  let reserveUsed = false;
  if (reserveUnits !== null && totalRemaining - plannedUnits < reserveUnits) {
    const commanderReserve =
      Boolean(input.reserveApprovalRef) && input.reserveApproverRole === 'commander';
    if (commanderReserve) {
      reserveUsed = true;
      blockers.push('reserve-used');
    } else {
      if (input.reserveApprovalRef) blockers.push('reserve-approval-not-commander');
      blockers.push('planned-spend-touches-reserve');
      budgetBlocked = true;
    }
  }
  if (plannedUnits > totalRemaining) {
    blockers.push('total-budget-exceeded');
    budgetBlocked = true;
  }

  const commanderOverage =
    budgetBlocked &&
    Boolean(input.overageApprovalRef) &&
    input.overageApproverRole === 'commander' &&
    envelopeCap !== null &&
    outsideEnvelopeEvents.length === 0;
  if (budgetBlocked && input.overageApprovalRef && !commanderOverage) {
    blockers.push('overage-approval-not-commander');
  }
  const overageUsed = commanderOverage;
  if (overageUsed) blockers.push('overage-used');

  if (
    input.declaredRemainingUnits !== undefined &&
    input.declaredRemainingUnits !== null &&
    envelopeRemaining !== null &&
    input.declaredRemainingUnits !== envelopeRemaining
  ) {
    blockers.push('declared-remaining-mismatch');
  }

  const elapsedMs = nowMs - periodStartMs;
  const elapsedRatio = elapsedMs / (periodEndMs - periodStartMs);
  const projected =
    elapsedRatio <= 0 ? null : Math.ceil((totalSpent + committedUnits) / elapsedRatio);
  const projectedExhaustionAt =
    elapsedMs <= 0 || totalSpent <= 0
      ? null
      : new Date(periodStartMs + (totalBudget / totalSpent) * elapsedMs).toISOString();
  const atRisk = !budgetBlocked && projected !== null && projected > totalBudget;
  const low =
    !budgetBlocked &&
    !atRisk &&
    envelopeCap !== null &&
    envelopeCap > 0 &&
    envelopeRemaining !== null &&
    envelopeRemaining / envelopeCap <= warn;
  const verdict: AutoAcquireBudgetVerdict = budgetBlocked
    ? 'budget-exceeded'
    : atRisk
      ? 'budget-at-risk'
      : low
        ? 'low'
        : 'available';

  if (!input.membershipSwitchRef) blockers.push('membership-switch-missing');

  const spendAllowed =
    enabled && (!budgetBlocked || overageUsed) && Boolean(input.membershipSwitchRef);

  return {
    ...base,
    verdict,
    spendAllowed,
    ...totals,
    envelopeCapUnits: envelopeCap,
    envelopeSpentUnits: envelopeSpent,
    envelopeRemainingUnits: envelopeRemaining,
    totalSpentUnits: totalSpent,
    totalRemainingUnits: totalRemaining,
    excludedOutsidePeriodUnits: excludedOutside,
    projectedPeriodUnits: projected,
    projectedExhaustionAt,
    transferApplied,
    reserveUsed,
    overageUsed,
    blockers,
    passed: spendAllowed && blockers.length === 0,
  };
}

export function summarizeAutoAcquireBudget(
  cases: AutoAcquireBudgetCase[],
  config: AutoAcquireBudgetConfig = {},
  options: { enabled?: boolean } = {},
): AutoAcquireBudgetSummary {
  const enabled = options.enabled ?? false;
  const assessments = cases.map((item) => assessAutoAcquireBudget(item, config, options));
  const byVerdict = (verdict: AutoAcquireBudgetVerdict) =>
    assessments.filter((item) => item.verdict === verdict).map((item) => item.jobId);

  const assetCounts = new Map<string, number>();
  for (const item of cases) assetCounts.set(item.assetRef, (assetCounts.get(item.assetRef) ?? 0) + 1);
  const duplicateAssetRefs = [...assetCounts.entries()]
    .filter(([, count]) => count > 1)
    .map(([assetRef]) => assetRef);

  const fingerprint = fnv1a(
    assessments
      .map((item) => `${item.jobId}:${item.verdict}:${item.totalSpentUnits ?? 'null'}`)
      .join('|'),
  );
  const fingerprintMatches =
    config.declaredFingerprint === undefined ? null : config.declaredFingerprint === fingerprint;

  return {
    enabled,
    total: cases.length,
    availableJobIds: byVerdict('available'),
    lowJobIds: byVerdict('low'),
    atRiskJobIds: byVerdict('budget-at-risk'),
    exceededJobIds: byVerdict('budget-exceeded'),
    overAllocatedJobIds: byVerdict('over-allocated'),
    notStartedJobIds: byVerdict('not-started'),
    periodExpiredJobIds: byVerdict('period-expired'),
    heldFrozenJobIds: byVerdict('held-frozen'),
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

export function assertAutoAcquireBudgetAllowed(
  input: AutoAcquireBudgetCase,
  config: AutoAcquireBudgetConfig = {},
  options: { enabled?: boolean } = {},
): AutoAcquireBudgetAssessment {
  const assessment = assessAutoAcquireBudget(input, config, options);
  if (!assessment.spendAllowed) {
    throw new Error(
      `auto-acquire-budget: spend not allowed verdict=${assessment.verdict} blockers=${assessment.blockers.join(',')}`,
    );
  }
  return assessment;
}
