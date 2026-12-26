// 意义引擎许可有效性口径 · 新功能片(liudi-new-s4w123-1225 · 2026-12-25)
//
// 背景:整改片管整改本身(根因/CAPA/关闭),其内含一段有效性
// 实测;本片管「有效性测量」本身独立成账——指标怎么定义、目标
// 是不是事前登记的、基线窗与观察窗有没有重叠偷换、样本够不够、
// 观测值到底达没达目标、比基线是真改善还是原地踏步、护栏指标
// 有没有被整改顺带搞坏、观察期有没有复发、谁独立核验。只判读,
// 不真发、不购许可、不碰 D1、不推仓。有效性达标≠义务已履行≠
// 许可已购≠可售卖≠已送达≠闭环≠验收;付费类有效性只许停报
// 止损,本片永不清付费账,price=null。
//
// 口径:
// - 违约十类与义务/违约/治愈/整改片同登记,类外抛;严重度四级,
//   级外抛。状态六态 planned/measuring/met/not-met/inconclusive/
//   expired,状态外抛;只有 met 且无挡因算覆盖——计划了、测量中、
//   没达标、样本不足判不出、过期,全都不算有效,不拿「在测」
//   冒充「有效」。
// - 指标六类固定登记且方向写死:violation-rate/
//   missing-attribution-rate/response-time-hours/recurrence-count
//   越低越好,notice-coverage-rate/audit-pass-rate 越高越好;
//   direction 与指标极性不符列 inconsistent——不许把方向报反
//   把恶化说成改善。比率类指标值域 0..1,越界抛。
// - 目标事前登记防事后挪门柱:targetRegisteredAt 须不晚于
//   observationStartedAt,登记人 targetRegisteredBySeat 不得是
//   ownerSeat(自定自测),high/critical 目标登记与核验只许
//   commander。观察开始后才登记目标列 postHocTargetEntries
//   恒挡——先射箭后画靶不算达标。
// - 基线窗与观察窗不重叠:baselineWindowEndAt 须不晚于
//   observationStartedAt,两窗重叠列 inconsistent——拿整改后
//   的数当基线,改善全是假的。时序只进不退:
//   baselineWindowStartAt<=baselineWindowEndAt<=
//   observationStartedAt<=observationUntilAt<=verifiedAt,
//   任一未来时刻列 inconsistent。
// - 样本够才许下结论:baselineSampleSize 与 observedSampleSize
//   均须达到可配下限(默认 30 口径起点),不足判 inconclusive
//   列 insufficientSampleEntries;样本不足却自报 met 列
//   inconsistent——三个样本全对不叫有效性达标。
// - 达标与改善分开判:observedValue 须按方向达到 targetValue,
//   未达列 targetNotMetEntries;且须严格优于 baselineValue,
//   原地踏步/比基线更差列 noImprovementEntries——基线本来就
//   达标、整改后没变化,不许记整改的功。baseline 与 target
//   同值(无改善目标)列 inconsistent。
// - 观察时长与新鲜度:观察窗不短于可配下限(默认 30 天),
//   太短列 observationTooShortEntries;met 须 observationUntilAt
//   已到,未满自报 met 列 inconsistent;核验距今超可配上限
//   (默认 90 天)列 staleEntries——去年的有效不冒充今年有效,
//   须重测。status=expired 明标过期不算覆盖。
// - 护栏指标防拆东墙补西墙:met 须 guardrailMetricRef+
//   guardrailBaselineValue+guardrailObservedValue+
//   guardrailDirection 全齐,护栏按其方向恶化超过可配容忍
//   (默认 0)列 guardrailDegradedEntries——归因修好了但通知
//   留存全丢了,不算整改有效。
// - 复发一票否决:recurrenceCount>0 而自报 met 列
//   inconsistent+recurrenceEntries,观察期复发必须回整改重开,
//   不许捂着报有效。
// - 测量实证与独立核验:metricRef+methodRef+dataSourceRef+
//   measurementEvidenceRef 全齐,缺件列 missingMeasurementEntries;
//   met 须 verifiedBySeat 等于登记 verifierSeat 且不得是
//   ownerSeat+verifiedAt+verificationEvidenceRef,代核验/自验
//   列 inconsistent/missingVerificationEntries。james 非日常席、
//   未知席逐件点名。席位只认 commander/liudi/S1..S6。
// - 当事人双明:obligorType 只认 team/user/downstream,
//   obligeeRef 必填;有效性责任转嫁 user/downstream 须
//   disclosureRef,未披露列 undisclosedEntries。
// - 付费停报:fee 类 amount 恒须 null,paymentExecuted/
//   purchaseExecuted 逐件点名 purchaseForbiddenEntries;fee
//   自报 met 列 inconsistent+feePendingEntries——付费账测不出
//   有效性,只能止损停报等裁定/豁免。sellableClaimed 而未
//   met 列 sellableUnprovenEntries,price 仍 null。
// - 重复与负荷:同门同指标 planned/measuring/met 重复登记
//   逐键点名 duplicateActiveKeys 不双计;责任席在测负荷
//   (planned/measuring)封顶可配(默认 60),超限逐席点名
//   overloadedOwners。byKind/bySeverity/byOwner/byStatus/
//   byMetric 报数。
// - 覆盖对账:有 met 且无挡因的门算已覆盖,锚点 208 可注入、
//   差额如实报 doorDelta;空集恒不通过——没有有效性账登记
//   不等于整改都有效。
// - 私购恒禁、真发恒禁:purchasingEnabled=false、
//   sendingEnabled=false,断言恒抛。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseEffectivenessKind =
  | 'attribution'
  | 'notice-retention'
  | 'share-alike'
  | 'noncommercial-limit'
  | 'no-derivatives-limit'
  | 'registration'
  | 'reporting'
  | 'audit-cooperation'
  | 'source-disclosure'
  | 'fee';
export type LicenseEffectivenessSeverity = 'low' | 'medium' | 'high' | 'critical';
export type LicenseEffectivenessStatus =
  | 'planned'
  | 'measuring'
  | 'met'
  | 'not-met'
  | 'inconclusive'
  | 'expired';
export type LicenseEffectivenessMetric =
  | 'violation-rate'
  | 'missing-attribution-rate'
  | 'notice-coverage-rate'
  | 'response-time-hours'
  | 'recurrence-count'
  | 'audit-pass-rate';
export type LicenseEffectivenessDirection = 'lower-is-better' | 'higher-is-better';
export type LicenseEffectivenessObligor = 'team' | 'user' | 'downstream';

const KINDS: ReadonlySet<string> = new Set([
  'attribution',
  'notice-retention',
  'share-alike',
  'noncommercial-limit',
  'no-derivatives-limit',
  'registration',
  'reporting',
  'audit-cooperation',
  'source-disclosure',
  'fee',
]);
const SEVERITIES: ReadonlySet<string> = new Set(['low', 'medium', 'high', 'critical']);
const STATUSES: ReadonlySet<string> = new Set([
  'planned',
  'measuring',
  'met',
  'not-met',
  'inconclusive',
  'expired',
]);
const METRIC_DIRECTION: Readonly<Record<string, LicenseEffectivenessDirection>> = {
  'violation-rate': 'lower-is-better',
  'missing-attribution-rate': 'lower-is-better',
  'notice-coverage-rate': 'higher-is-better',
  'response-time-hours': 'lower-is-better',
  'recurrence-count': 'lower-is-better',
  'audit-pass-rate': 'higher-is-better',
};
const RATE_METRICS: ReadonlySet<string> = new Set([
  'violation-rate',
  'missing-attribution-rate',
  'notice-coverage-rate',
  'audit-pass-rate',
]);
const DIRECTIONS: ReadonlySet<string> = new Set(['lower-is-better', 'higher-is-better']);
const OBLIGORS: ReadonlySet<string> = new Set(['team', 'user', 'downstream']);
const SEATS: ReadonlySet<string> = new Set([
  'commander',
  'liudi',
  'S1',
  'S2',
  'S3',
  'S4',
  'S5',
  'S6',
]);

export interface LicenseEffectivenessEntry {
  effectivenessId: string;
  doorId: string;
  remediationId: string;
  obligationId: string;
  kind: LicenseEffectivenessKind;
  severity: LicenseEffectivenessSeverity;
  status: LicenseEffectivenessStatus;
  licenseRef: string;
  clauseRef: string;
  obligorType: LicenseEffectivenessObligor;
  obligeeRef: string;
  disclosureRef?: string;
  metricRef: string;
  metricKind: LicenseEffectivenessMetric;
  direction: LicenseEffectivenessDirection;
  methodRef?: string;
  dataSourceRef?: string;
  measurementEvidenceRef?: string;
  targetRegisteredAt?: string;
  targetRegisteredBySeat?: string;
  baselineValue: number;
  targetValue: number;
  observedValue?: number;
  baselineSampleSize: number;
  observedSampleSize?: number;
  baselineWindowStartAt: string;
  baselineWindowEndAt: string;
  observationStartedAt?: string;
  observationUntilAt?: string;
  guardrailMetricRef?: string;
  guardrailDirection?: LicenseEffectivenessDirection;
  guardrailBaselineValue?: number;
  guardrailObservedValue?: number;
  recurrenceCount?: number;
  ownerSeat: string;
  verifierSeat: string;
  verifiedBySeat?: string;
  verifiedAt?: string;
  verificationEvidenceRef?: string;
  sellableClaimed?: boolean;
  amount?: number | null;
  paymentExecuted?: boolean;
  purchaseExecuted?: boolean;
}

export interface LicenseEffectivenessOptions {
  now: string;
  minObservationDays?: number;
  minSampleSize?: number;
  maxVerificationAgeDays?: number;
  guardrailTolerance?: number;
  maxOpenPerOwner?: number;
  expectedDoors?: number;
}

export interface LicenseEffectivenessVerdict {
  passed: boolean;
  entries: number;
  coveredDoors: number;
  expectedDoors: number;
  doorDelta: number;
  now: string;
  minObservationDays: number;
  minSampleSize: number;
  maxVerificationAgeDays: number;
  guardrailTolerance: number;
  maxOpenPerOwner: number;
  plannedEntries: string[];
  measuringEntries: string[];
  metEntries: string[];
  notMetEntries: string[];
  inconclusiveEntries: string[];
  expiredEntries: string[];
  openEntries: string[];
  postHocTargetEntries: string[];
  insufficientSampleEntries: string[];
  targetNotMetEntries: string[];
  noImprovementEntries: string[];
  observationTooShortEntries: string[];
  staleEntries: string[];
  guardrailDegradedEntries: string[];
  recurrenceEntries: string[];
  feePendingEntries: string[];
  sellableUnprovenEntries: string[];
  inconsistentEntries: string[];
  missingMeasurementEntries: string[];
  missingTargetEntries: string[];
  missingGuardrailEntries: string[];
  missingVerificationEntries: string[];
  missingPartyEntries: string[];
  undisclosedEntries: string[];
  jamesRoutineEntries: string[];
  unknownSeatEntries: string[];
  duplicateActiveKeys: string[];
  overloadedOwners: string[];
  byKind: Record<string, number>;
  bySeverity: Record<string, number>;
  byOwner: Record<string, number>;
  byStatus: Record<string, number>;
  byMetric: Record<string, number>;
  purchaseForbiddenEntries: string[];
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseEffectiveness {
  enabled: boolean;
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const LICENSE_EFFECTIVENESS_SNAPSHOT = {
  at: '2026-12-25T17:54:30+08:00',
  overviewDoors: 208,
  defaultMinObservationDays: 30,
  defaultMinSampleSize: 30,
  defaultMaxVerificationAgeDays: 90,
  defaultGuardrailTolerance: 0,
  defaultMaxOpenPerOwner: 60,
  sendingEnabled: false,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseEffectiveness(enabled = false): LicenseEffectiveness {
  return {
    enabled,
    sendingEnabled: false,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(effectiveness: LicenseEffectiveness): void {
  if (!effectiveness.enabled) throw new Error('doors-license-effectiveness-disabled');
}

function parseRequired(value: string, id: string, field: string): number {
  const ms = Date.parse(value ?? '');
  if (!value?.trim() || Number.isNaN(ms)) {
    throw new Error(`doors-license-effectiveness-bad-${field}:${id}:${String(value)}`);
  }
  return ms;
}

function parseOptional(value: string | undefined, id: string, field: string): number | null {
  if (!value?.trim()) return null;
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) throw new Error(`doors-license-effectiveness-bad-${field}:${id}:${value}`);
  return ms;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function judgeLicenseEffectiveness(
  effectiveness: LicenseEffectiveness,
  entries: readonly LicenseEffectivenessEntry[],
  options: LicenseEffectivenessOptions,
): LicenseEffectivenessVerdict {
  assertEnabled(effectiveness);
  const nowMs = Date.parse(options.now ?? '');
  if (!options.now?.trim() || Number.isNaN(nowMs)) {
    throw new Error(`doors-license-effectiveness-bad-now:${String(options.now)}`);
  }
  const minObservationDays =
    options.minObservationDays ?? LICENSE_EFFECTIVENESS_SNAPSHOT.defaultMinObservationDays;
  const minSampleSize = options.minSampleSize ?? LICENSE_EFFECTIVENESS_SNAPSHOT.defaultMinSampleSize;
  const maxVerificationAgeDays =
    options.maxVerificationAgeDays ??
    LICENSE_EFFECTIVENESS_SNAPSHOT.defaultMaxVerificationAgeDays;
  const guardrailTolerance =
    options.guardrailTolerance ?? LICENSE_EFFECTIVENESS_SNAPSHOT.defaultGuardrailTolerance;
  const maxOpenPerOwner =
    options.maxOpenPerOwner ?? LICENSE_EFFECTIVENESS_SNAPSHOT.defaultMaxOpenPerOwner;
  const expectedDoors = options.expectedDoors ?? LICENSE_EFFECTIVENESS_SNAPSHOT.overviewDoors;
  for (const [name, value] of [
    ['minObservationDays', minObservationDays],
    ['minSampleSize', minSampleSize],
    ['maxVerificationAgeDays', maxVerificationAgeDays],
    ['guardrailTolerance', guardrailTolerance],
    ['maxOpenPerOwner', maxOpenPerOwner],
    ['expectedDoors', expectedDoors],
  ] as const) {
    if (!Number.isFinite(value) || value < 0) {
      throw new Error(`doors-license-effectiveness-bad-option:${name}:${String(value)}`);
    }
  }

  const verdict: LicenseEffectivenessVerdict = {
    passed: false,
    entries: entries.length,
    coveredDoors: 0,
    expectedDoors,
    doorDelta: 0,
    now: options.now,
    minObservationDays,
    minSampleSize,
    maxVerificationAgeDays,
    guardrailTolerance,
    maxOpenPerOwner,
    plannedEntries: [],
    measuringEntries: [],
    metEntries: [],
    notMetEntries: [],
    inconclusiveEntries: [],
    expiredEntries: [],
    openEntries: [],
    postHocTargetEntries: [],
    insufficientSampleEntries: [],
    targetNotMetEntries: [],
    noImprovementEntries: [],
    observationTooShortEntries: [],
    staleEntries: [],
    guardrailDegradedEntries: [],
    recurrenceEntries: [],
    feePendingEntries: [],
    sellableUnprovenEntries: [],
    inconsistentEntries: [],
    missingMeasurementEntries: [],
    missingTargetEntries: [],
    missingGuardrailEntries: [],
    missingVerificationEntries: [],
    missingPartyEntries: [],
    undisclosedEntries: [],
    jamesRoutineEntries: [],
    unknownSeatEntries: [],
    duplicateActiveKeys: [],
    overloadedOwners: [],
    byKind: {},
    bySeverity: {},
    byOwner: {},
    byStatus: {},
    byMetric: {},
    purchaseForbiddenEntries: [],
    sendingEnabled: false,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
  const push = (list: string[], id: string) => {
    if (!list.includes(id)) list.push(id);
  };
  const bump = (record: Record<string, number>, key: string) => {
    record[key] = (record[key] ?? 0) + 1;
  };

  const seenIds = new Set<string>();
  const activeKeys = new Map<string, number>();
  const openByOwner = new Map<string, number>();
  const covered = new Set<string>();

  for (const entry of entries) {
    const id = entry.effectivenessId;
    if (!id?.trim()) throw new Error('doors-license-effectiveness-bad-effectivenessId');
    if (seenIds.has(id)) throw new Error(`doors-license-effectiveness-duplicate-id:${id}`);
    seenIds.add(id);
    if (!KINDS.has(entry.kind)) throw new Error(`doors-license-effectiveness-bad-kind:${id}:${entry.kind}`);
    if (!SEVERITIES.has(entry.severity))
      throw new Error(`doors-license-effectiveness-bad-severity:${id}:${entry.severity}`);
    if (!STATUSES.has(entry.status))
      throw new Error(`doors-license-effectiveness-bad-status:${id}:${entry.status}`);
    if (!(entry.metricKind in METRIC_DIRECTION))
      throw new Error(`doors-license-effectiveness-bad-metric:${id}:${entry.metricKind}`);
    if (!DIRECTIONS.has(entry.direction))
      throw new Error(`doors-license-effectiveness-bad-direction:${id}:${entry.direction}`);
    if (entry.guardrailDirection !== undefined && !DIRECTIONS.has(entry.guardrailDirection))
      throw new Error(
        `doors-license-effectiveness-bad-guardrailDirection:${id}:${entry.guardrailDirection}`,
      );
    if (!OBLIGORS.has(entry.obligorType))
      throw new Error(`doors-license-effectiveness-bad-obligor:${id}:${entry.obligorType}`);
    for (const [field, value] of [
      ['baselineValue', entry.baselineValue],
      ['targetValue', entry.targetValue],
      ['baselineSampleSize', entry.baselineSampleSize],
    ] as const) {
      if (!Number.isFinite(value)) throw new Error(`doors-license-effectiveness-bad-${field}:${id}`);
    }
    if (entry.baselineSampleSize < 0 || (entry.observedSampleSize ?? 0) < 0)
      throw new Error(`doors-license-effectiveness-bad-sampleSize:${id}`);
    if ((entry.recurrenceCount ?? 0) < 0)
      throw new Error(`doors-license-effectiveness-bad-recurrenceCount:${id}`);
    if (RATE_METRICS.has(entry.metricKind)) {
      for (const value of [entry.baselineValue, entry.targetValue, entry.observedValue]) {
        if (value !== undefined && (value < 0 || value > 1))
          throw new Error(`doors-license-effectiveness-rate-out-of-range:${id}:${value}`);
      }
    }

    bump(verdict.byKind, entry.kind);
    bump(verdict.bySeverity, entry.severity);
    bump(verdict.byOwner, entry.ownerSeat);
    bump(verdict.byStatus, entry.status);
    bump(verdict.byMetric, entry.metricKind);

    const baselineStartMs = parseRequired(entry.baselineWindowStartAt, id, 'baselineWindowStartAt');
    const baselineEndMs = parseRequired(entry.baselineWindowEndAt, id, 'baselineWindowEndAt');
    const targetRegisteredMs = parseOptional(entry.targetRegisteredAt, id, 'targetRegisteredAt');
    const observationStartMs = parseOptional(entry.observationStartedAt, id, 'observationStartedAt');
    const observationUntilMs = parseOptional(entry.observationUntilAt, id, 'observationUntilAt');
    const verifiedMs = parseOptional(entry.verifiedAt, id, 'verifiedAt');

    let blocked = false;
    const block = (list: string[]) => {
      push(list, id);
      blocked = true;
    };

    if (entry.status === 'planned') push(verdict.plannedEntries, id);
    if (entry.status === 'measuring') push(verdict.measuringEntries, id);
    if (entry.status === 'met') push(verdict.metEntries, id);
    if (entry.status === 'not-met') push(verdict.notMetEntries, id);
    if (entry.status === 'inconclusive') push(verdict.inconclusiveEntries, id);
    if (entry.status === 'expired') push(verdict.expiredEntries, id);
    if (entry.status !== 'met') blocked = true;
    if (entry.status === 'planned' || entry.status === 'measuring') {
      push(verdict.openEntries, id);
      openByOwner.set(entry.ownerSeat, (openByOwner.get(entry.ownerSeat) ?? 0) + 1);
    }
    if (entry.status === 'planned' || entry.status === 'measuring' || entry.status === 'met') {
      const key = `${entry.doorId}:${entry.metricRef}`;
      activeKeys.set(key, (activeKeys.get(key) ?? 0) + 1);
    }

    // 席位账
    for (const seat of [entry.ownerSeat, entry.verifierSeat, entry.targetRegisteredBySeat, entry.verifiedBySeat]) {
      if (!seat) continue;
      if (seat === 'james') block(verdict.jamesRoutineEntries);
      else if (!SEATS.has(seat)) block(verdict.unknownSeatEntries);
    }
    if (entry.ownerSeat === entry.verifierSeat) block(verdict.inconsistentEntries);

    // 当事人双明
    if (!entry.obligeeRef?.trim() || !entry.licenseRef?.trim() || !entry.clauseRef?.trim())
      block(verdict.missingPartyEntries);
    if (entry.obligorType !== 'team' && !entry.disclosureRef?.trim())
      block(verdict.undisclosedEntries);

    // 指标极性写死
    if (METRIC_DIRECTION[entry.metricKind] !== entry.direction)
      block(verdict.inconsistentEntries);
    if (entry.baselineValue === entry.targetValue) block(verdict.inconsistentEntries);

    // 测量实证
    if (
      !entry.metricRef?.trim() ||
      !entry.methodRef?.trim() ||
      !entry.dataSourceRef?.trim() ||
      !entry.measurementEvidenceRef?.trim()
    )
      block(verdict.missingMeasurementEntries);

    // 目标事前登记
    if (targetRegisteredMs === null || !entry.targetRegisteredBySeat?.trim())
      block(verdict.missingTargetEntries);
    if (
      targetRegisteredMs !== null &&
      observationStartMs !== null &&
      targetRegisteredMs > observationStartMs
    )
      block(verdict.postHocTargetEntries);
    if (entry.targetRegisteredBySeat && entry.targetRegisteredBySeat === entry.ownerSeat)
      block(verdict.inconsistentEntries);
    if (
      (entry.severity === 'high' || entry.severity === 'critical') &&
      entry.targetRegisteredBySeat &&
      entry.targetRegisteredBySeat !== 'commander'
    )
      block(verdict.inconsistentEntries);

    // 时序与两窗不重叠
    if (baselineStartMs > baselineEndMs) block(verdict.inconsistentEntries);
    if (observationStartMs !== null && baselineEndMs > observationStartMs)
      block(verdict.inconsistentEntries);
    if (
      observationStartMs !== null &&
      observationUntilMs !== null &&
      observationStartMs > observationUntilMs
    )
      block(verdict.inconsistentEntries);
    if (verifiedMs !== null && observationUntilMs !== null && verifiedMs < observationUntilMs)
      block(verdict.inconsistentEntries);
    for (const ms of [baselineStartMs, baselineEndMs, targetRegisteredMs, observationStartMs, verifiedMs]) {
      if (ms !== null && ms > nowMs) block(verdict.inconsistentEntries);
    }

    // 样本量
    const sampleInsufficient =
      entry.baselineSampleSize < minSampleSize ||
      (entry.observedSampleSize ?? 0) < minSampleSize;
    if (entry.status === 'met' || entry.status === 'not-met' || entry.status === 'inconclusive') {
      if (sampleInsufficient) {
        block(verdict.insufficientSampleEntries);
        if (entry.status !== 'inconclusive') block(verdict.inconsistentEntries);
      }
    }

    // 观察时长与新鲜度
    if (observationStartMs !== null && observationUntilMs !== null) {
      if (observationUntilMs - observationStartMs < minObservationDays * DAY_MS)
        block(verdict.observationTooShortEntries);
    } else if (entry.status === 'met' || entry.status === 'not-met') {
      block(verdict.missingMeasurementEntries);
    }
    if (entry.status === 'met' && observationUntilMs !== null && observationUntilMs > nowMs)
      block(verdict.inconsistentEntries);
    if (verifiedMs !== null && nowMs - verifiedMs > maxVerificationAgeDays * DAY_MS)
      block(verdict.staleEntries);

    // 达标与改善分开判
    if (entry.status === 'met' || entry.status === 'not-met') {
      if (entry.observedValue === undefined || !Number.isFinite(entry.observedValue)) {
        block(verdict.missingMeasurementEntries);
      } else {
        const lower = entry.direction === 'lower-is-better';
        const metTarget = lower
          ? entry.observedValue <= entry.targetValue
          : entry.observedValue >= entry.targetValue;
        const improved = lower
          ? entry.observedValue < entry.baselineValue
          : entry.observedValue > entry.baselineValue;
        if (!metTarget) block(verdict.targetNotMetEntries);
        if (!improved) block(verdict.noImprovementEntries);
        if (entry.status === 'met' && (!metTarget || !improved))
          block(verdict.inconsistentEntries);
        if (entry.status === 'not-met' && metTarget && improved)
          block(verdict.inconsistentEntries);
      }
    }

    // 护栏指标
    if (entry.status === 'met') {
      if (
        !entry.guardrailMetricRef?.trim() ||
        !entry.guardrailDirection ||
        entry.guardrailBaselineValue === undefined ||
        entry.guardrailObservedValue === undefined
      ) {
        block(verdict.missingGuardrailEntries);
      } else {
        const degradation =
          entry.guardrailDirection === 'lower-is-better'
            ? entry.guardrailObservedValue - entry.guardrailBaselineValue
            : entry.guardrailBaselineValue - entry.guardrailObservedValue;
        if (degradation > guardrailTolerance) block(verdict.guardrailDegradedEntries);
      }
    }

    // 复发一票否决
    if ((entry.recurrenceCount ?? 0) > 0) {
      block(verdict.recurrenceEntries);
      if (entry.status === 'met') block(verdict.inconsistentEntries);
    }

    // 独立核验
    if (entry.status === 'met') {
      if (!entry.verifiedBySeat?.trim() || verifiedMs === null || !entry.verificationEvidenceRef?.trim())
        block(verdict.missingVerificationEntries);
      if (entry.verifiedBySeat && entry.verifiedBySeat !== entry.verifierSeat)
        block(verdict.inconsistentEntries);
      if (entry.verifiedBySeat && entry.verifiedBySeat === entry.ownerSeat)
        block(verdict.inconsistentEntries);
      if (
        (entry.severity === 'high' || entry.severity === 'critical') &&
        entry.verifiedBySeat &&
        entry.verifiedBySeat !== 'commander'
      )
        block(verdict.inconsistentEntries);
    }

    // 付费停报
    if (entry.paymentExecuted || entry.purchaseExecuted) block(verdict.purchaseForbiddenEntries);
    if (entry.kind === 'fee') {
      block(verdict.feePendingEntries);
      if (entry.amount !== null && entry.amount !== undefined)
        block(verdict.inconsistentEntries);
      if (entry.status === 'met') block(verdict.inconsistentEntries);
    }
    if (entry.sellableClaimed && entry.status !== 'met') block(verdict.sellableUnprovenEntries);

    if (entry.status === 'met' && !blocked) covered.add(entry.doorId);
  }

  for (const [key, count] of activeKeys) {
    if (count > 1) verdict.duplicateActiveKeys.push(key);
  }
  for (const [owner, count] of openByOwner) {
    if (count > maxOpenPerOwner) verdict.overloadedOwners.push(owner);
  }

  verdict.coveredDoors = covered.size;
  verdict.doorDelta = expectedDoors - covered.size;

  const blockingLists = [
    verdict.plannedEntries,
    verdict.measuringEntries,
    verdict.notMetEntries,
    verdict.inconclusiveEntries,
    verdict.expiredEntries,
    verdict.postHocTargetEntries,
    verdict.insufficientSampleEntries,
    verdict.targetNotMetEntries,
    verdict.noImprovementEntries,
    verdict.observationTooShortEntries,
    verdict.staleEntries,
    verdict.guardrailDegradedEntries,
    verdict.recurrenceEntries,
    verdict.feePendingEntries,
    verdict.sellableUnprovenEntries,
    verdict.inconsistentEntries,
    verdict.missingMeasurementEntries,
    verdict.missingTargetEntries,
    verdict.missingGuardrailEntries,
    verdict.missingVerificationEntries,
    verdict.missingPartyEntries,
    verdict.undisclosedEntries,
    verdict.jamesRoutineEntries,
    verdict.unknownSeatEntries,
    verdict.purchaseForbiddenEntries,
  ];
  verdict.passed =
    entries.length > 0 &&
    verdict.metEntries.length === entries.length &&
    blockingLists.every((list) => list.length === 0) &&
    verdict.duplicateActiveKeys.length === 0 &&
    verdict.overloadedOwners.length === 0;
  return verdict;
}

export function assertLicenseEffectivenessClean(
  effectiveness: LicenseEffectiveness,
  entries: readonly LicenseEffectivenessEntry[],
  options: LicenseEffectivenessOptions,
): LicenseEffectivenessVerdict {
  const verdict = judgeLicenseEffectiveness(effectiveness, entries, options);
  if (!verdict.passed) {
    throw new Error(
      `doors-license-effectiveness-not-clean:met=${verdict.metEntries.length}/${verdict.entries}` +
        `:notMet=${verdict.targetNotMetEntries.length}` +
        `:inconsistent=${verdict.inconsistentEntries.length}` +
        `:covered=${verdict.coveredDoors}/${verdict.expectedDoors}`,
    );
  }
  return verdict;
}

export function assertLicenseEffectivenessSendAllowed(
  _effectiveness: LicenseEffectiveness,
  id: string,
): never {
  throw new Error(`doors-license-effectiveness-send-disabled:${id}`);
}

export function assertLicenseEffectivenessPurchaseAllowed(
  _effectiveness: LicenseEffectiveness,
  id: string,
): never {
  throw new Error(`doors-license-effectiveness-purchase-disabled:price=null:${id}`);
}
