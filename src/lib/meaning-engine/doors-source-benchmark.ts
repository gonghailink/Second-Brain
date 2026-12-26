// 意义引擎源基准口径 · 真接线新功能片 (liudi-new-s2w150-1225, 2026-12-25)
//
// 管"拿来比对的那把尺子本身还算不算数":与等效分工
// ——等效管两体系被判等效算不算数、判定有没有基准指
// 针,本片管基准本身——定标方独不独立(不与源主/被测
// 方同体)、参照数据集与方法在不在、声称指标逐项测没
// 测、基线值漂没漂、校准跟没跟上、覆盖指标够不够、
// 有没有被暂停/撤销/缩小范围;不拿自定/无参照/只测一
// 项/基线漂移/过期/暂停的基准冒充有效基准,更不拿基
// 准齐全冒充源为真。数据集与方法只登记指针,本片不查
// 外部登记簿、不冒充已复现基线。
// - 独立与参照先行:setterId 与 sourceOwnerId 或
//   measuredOwnerId 任一相同判 self-set 自定不采信;
//   有效基准须 datasetRef(参照数据集)与 methodRef
//   (测定方法)齐全,缺一判 no-reference,不计入有
//   效基准——没参照的尺子量谁都不算数。
// - 指标必须注入:requiredMetrics 未注入判
//   insufficient-data 不垫判定;有效基准指标并集缺
//   一逐类点名 metric-gap。逐件实测指标须为声称指
//   标子集,声称了却没测的指标逐件点名
//   unmeasured-metric,不计有效——只测一项不许声称
//   全指标基准。
// - 基线漂移重算:baselineValue 与
//   observedBaselineValue 都给时重算漂移率
//   |观测-基线|/|基线|(基线为零恒 null 不除零编
//   造);容差 maxDriftRatio 未注入恒 null 不判定,
//   注入了超容差判 drift-excess 不计有效——尺子自
//   己都量不准,量出的数不算数。只给其一漂移恒
//   null,不垫判定。
// - 逐件效力重算:active 须 definitionRef(基准定
//   义)与 calibrationRef(校准记录)齐全,缺一
//   invalid-benchmark;附条件 conditionsRef 的有效
//   基准判 conditional 不冒充无条件基准;suspended
//   须 suspensionRef、withdrawn 须 withdrawalRef、
//   scope-reduced 须 reductionRef,无依据 invalid,
//   有依据的不计有效并逐件点名;scope-reduced 的现
//   行指标以 reducedMetrics 为准(须为原指标真子
//   集,否则直接抛),缩小后覆盖按缩小指标算。
// - 时效与校准:expiresAt<=issuedAt 直接抛;已过期
//   不计有效逐件点名 expired,过期占比分母零恒
//   null、超 maxExpiredRatio(可配)判
//   expired-excess、未注入不判定;校准间隔
//   calibrationIntervalMs 注入时,有效基准缺
//   lastCalibratedAt 或距 now 超间隔判
//   calibration-overdue,未注入不判定;续标窗
//   renewalWindowMs 注入时临近到期判 renewal-due,
//   未注入不判定。
// - 摘要绑定:subjectDigest/observedSubjectDigest
//   须 64 位十六进制,坏形直接抛;实查与基准绑定
//   摘要不符判 compromised 优先一切——标的是另一
//   件东西,基准作废。
// - 声明对账:declaredValidTotal/
//   declaredMetricTotal 注入时逐数对版(有效件数/
//   有效指标并集数),不等判 total-mismatch,未注入
//   恒 null。
// - issuedAt 未来直接抛;件数低于 minUnits(可配)
//   或空批判 insufficient-data。异源混入/重复
//   benchmarkId/未知指标/未知状态直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常但 fetchAllowed 恒 false、passed 恒
//   false、断言恒抛。
// - 本片只判读基准不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数
//   未翻。220/221/222 为指挥官报数,明标未独立核验,
//   不进基准账冒充实测。

export type SourceBenchmarkMetric =
  | 'accuracy'
  | 'coverage'
  | 'freshness'
  | 'completeness'
  | 'latency'
  | 'stability';

export type SourceBenchmarkStatus =
  | 'active'
  | 'suspended'
  | 'withdrawn'
  | 'scope-reduced';

export interface SourceBenchmarkUnit {
  benchmarkId: string;
  sourceId: string;
  /** 被测方,定标方不得与之同体。 */
  measuredOwnerId: string;
  /** 定标方。 */
  setterId: string;
  /** 参照数据集指针;只登记不查登记簿。 */
  datasetRef?: string;
  /** 测定方法指针;只登记不查登记簿。 */
  methodRef?: string;
  /** 声称覆盖的指标。 */
  metrics: SourceBenchmarkMetric[];
  /** 实际逐项测过的指标,须为 metrics 子集。 */
  measuredMetrics: SourceBenchmarkMetric[];
  /** scope-reduced 时的现行指标,须为 metrics 真子集。 */
  reducedMetrics?: SourceBenchmarkMetric[];
  claimedStatus: SourceBenchmarkStatus;
  /** 基准绑定的被标对象摘要。 */
  subjectDigest: string;
  observedSubjectDigest?: string;
  /** 基准定义指针。 */
  definitionRef?: string;
  /** 校准记录指针。 */
  calibrationRef?: string;
  /** 基线值;与观测值都给才重算漂移。 */
  baselineValue?: number;
  observedBaselineValue?: number;
  conditionsRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  reductionRef?: string;
  issuedAt: string;
  expiresAt: string;
  lastCalibratedAt?: string;
}

export interface SourceBenchmarkInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceBenchmarkUnit[];
  requiredMetrics?: SourceBenchmarkMetric[];
  declaredValidTotal?: number;
  declaredMetricTotal?: number;
  now: string;
}

export interface SourceBenchmarkConfig {
  calibrationIntervalMs?: number;
  renewalWindowMs?: number;
  maxExpiredRatio?: number;
  /** 基线漂移容差;未注入不判定漂移。 */
  maxDriftRatio?: number;
  minUnits?: number;
  enabled?: boolean;
}

export type SourceBenchmarkVerdict =
  | 'compromised'
  | 'insufficient-data'
  | 'self-set'
  | 'no-reference'
  | 'invalid-benchmark'
  | 'unmeasured-metric'
  | 'drift-excess'
  | 'suspended'
  | 'withdrawn'
  | 'metric-gap'
  | 'scope-reduced'
  | 'calibration-overdue'
  | 'expired-excess'
  | 'conditional'
  | 'renewal-due'
  | 'total-mismatch'
  | 'clean';

export interface SourceBenchmarkFinding {
  benchmarkId: string;
  setterId: string;
  measuredOwnerId: string;
  claimedStatus: SourceBenchmarkStatus;
  countsAsValid: boolean;
  effectiveMetrics: SourceBenchmarkMetric[];
  unmeasuredMetrics: SourceBenchmarkMetric[];
  /** 基线漂移率;未给全或基线为零恒 null。 */
  driftRatio: number | null;
  issues: string[];
}

export interface SourceBenchmarkReport {
  sourceId: string;
  verdict: SourceBenchmarkVerdict;
  unitCount: number;
  validCount: number;
  expiredCount: number;
  selfSetCount: number;
  noReferenceCount: number;
  invalidCount: number;
  unmeasuredCount: number;
  driftExcessCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  scopeReducedCount: number;
  conditionalCount: number;
  calibrationOverdueCount: number;
  renewalDueCount: number;
  expiredRatio: number | null;
  coveredMetrics: SourceBenchmarkMetric[];
  missingMetrics: SourceBenchmarkMetric[];
  findings: SourceBenchmarkFinding[];
  declaredValidTotalMatches: boolean | null;
  declaredMetricTotalMatches: boolean | null;
  fetchAllowed: false;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/i;
const METRICS: SourceBenchmarkMetric[] = [
  'accuracy',
  'coverage',
  'freshness',
  'completeness',
  'latency',
  'stability',
];
const STATUSES: SourceBenchmarkStatus[] = [
  'active',
  'suspended',
  'withdrawn',
  'scope-reduced',
];

function checkMetrics(metrics: SourceBenchmarkMetric[], id: string): void {
  if (metrics.length === 0) throw new Error(`empty metrics: ${id}`);
  for (const m of metrics) {
    if (!METRICS.includes(m)) throw new Error(`unknown metric: ${id}`);
  }
  if (new Set(metrics).size !== metrics.length) {
    throw new Error(`duplicate metric: ${id}`);
  }
}

export function assessSourceBenchmark(
  input: SourceBenchmarkInput,
  config: SourceBenchmarkConfig = {},
): SourceBenchmarkReport {
  if (
    config.maxExpiredRatio !== undefined &&
    !(config.maxExpiredRatio >= 0 && config.maxExpiredRatio <= 1)
  ) {
    throw new Error('maxExpiredRatio must be in [0,1]');
  }
  if (
    config.maxDriftRatio !== undefined &&
    !(config.maxDriftRatio >= 0)
  ) {
    throw new Error('maxDriftRatio must be >= 0');
  }
  if (input.requiredMetrics !== undefined) {
    checkMetrics(input.requiredMetrics, 'requiredMetrics');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) throw new Error('now must be a valid timestamp');

  const seenIds = new Set<string>();
  let compromised = false;
  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) {
      throw new Error(`foreign source unit: ${u.benchmarkId}`);
    }
    if (seenIds.has(u.benchmarkId)) {
      throw new Error(`duplicate benchmarkId: ${u.benchmarkId}`);
    }
    seenIds.add(u.benchmarkId);
    if (!STATUSES.includes(u.claimedStatus)) {
      throw new Error(`unknown claimedStatus: ${u.benchmarkId}`);
    }
    checkMetrics(u.metrics, u.benchmarkId);
    checkMetrics(u.measuredMetrics, u.benchmarkId);
    for (const m of u.measuredMetrics) {
      if (!u.metrics.includes(m)) {
        throw new Error(
          `measured metric outside claimed metrics: ${u.benchmarkId}`,
        );
      }
    }
    if (u.reducedMetrics !== undefined) {
      checkMetrics(u.reducedMetrics, u.benchmarkId);
      for (const m of u.reducedMetrics) {
        if (!u.metrics.includes(m)) {
          throw new Error(
            `reduced metric outside original metrics: ${u.benchmarkId}`,
          );
        }
      }
      if (u.reducedMetrics.length >= u.metrics.length) {
        throw new Error(
          `reduced metrics not smaller than original: ${u.benchmarkId}`,
        );
      }
    }
    if (
      u.baselineValue !== undefined &&
      !Number.isFinite(u.baselineValue)
    ) {
      throw new Error(`bad baselineValue: ${u.benchmarkId}`);
    }
    if (
      u.observedBaselineValue !== undefined &&
      !Number.isFinite(u.observedBaselineValue)
    ) {
      throw new Error(`bad observedBaselineValue: ${u.benchmarkId}`);
    }
    if (!DIGEST_RE.test(u.subjectDigest)) {
      throw new Error(`bad subject digest: ${u.benchmarkId}`);
    }
    if (u.observedSubjectDigest !== undefined) {
      if (!DIGEST_RE.test(u.observedSubjectDigest)) {
        throw new Error(`bad observed subject digest: ${u.benchmarkId}`);
      }
      if (
        u.observedSubjectDigest.toLowerCase() !==
        u.subjectDigest.toLowerCase()
      ) {
        compromised = true;
      }
    }
    const issued = Date.parse(u.issuedAt);
    const expires = Date.parse(u.expiresAt);
    if (!Number.isFinite(issued)) {
      throw new Error(`bad issuedAt: ${u.benchmarkId}`);
    }
    if (!Number.isFinite(expires)) {
      throw new Error(`bad expiresAt: ${u.benchmarkId}`);
    }
    if (issued > nowMs) {
      throw new Error(`issuedAt in future: ${u.benchmarkId}`);
    }
    if (expires <= issued) {
      throw new Error(`expiresAt not after issuedAt: ${u.benchmarkId}`);
    }
    if (u.lastCalibratedAt !== undefined) {
      const c = Date.parse(u.lastCalibratedAt);
      if (!Number.isFinite(c)) {
        throw new Error(`bad lastCalibratedAt: ${u.benchmarkId}`);
      }
      if (c > nowMs) {
        throw new Error(`lastCalibratedAt in future: ${u.benchmarkId}`);
      }
      if (c < issued) {
        throw new Error(`lastCalibratedAt before issuedAt: ${u.benchmarkId}`);
      }
    }
  }

  let validCount = 0;
  let expiredCount = 0;
  let selfSetCount = 0;
  let noReferenceCount = 0;
  let invalidCount = 0;
  let unmeasuredCount = 0;
  let driftExcessCount = 0;
  let suspendedCount = 0;
  let withdrawnCount = 0;
  let scopeReducedCount = 0;
  let conditionalCount = 0;
  let calibrationOverdueCount = 0;
  let renewalDueCount = 0;
  const findings: SourceBenchmarkFinding[] = [];
  const covered = new Set<SourceBenchmarkMetric>();

  for (const u of input.units) {
    const issues: string[] = [];
    const self =
      u.setterId === input.sourceOwnerId ||
      u.setterId === u.measuredOwnerId;
    const hasReference = !!u.datasetRef && !!u.methodRef;
    const expired = Date.parse(u.expiresAt) <= nowMs;
    const effectiveMetrics =
      u.claimedStatus === 'scope-reduced' && u.reducedMetrics
        ? u.reducedMetrics
        : u.metrics;
    const unmeasuredMetrics = effectiveMetrics.filter(
      (m) => !u.measuredMetrics.includes(m),
    );
    const driftRatio =
      u.baselineValue !== undefined &&
      u.observedBaselineValue !== undefined &&
      u.baselineValue !== 0
        ? Math.abs(u.observedBaselineValue - u.baselineValue) /
          Math.abs(u.baselineValue)
        : null;
    const driftExcess =
      config.maxDriftRatio !== undefined &&
      driftRatio !== null &&
      driftRatio > config.maxDriftRatio &&
      (u.claimedStatus === 'active' || u.claimedStatus === 'scope-reduced');

    let invalid = false;
    if (u.claimedStatus === 'active' || u.claimedStatus === 'scope-reduced') {
      if (!u.definitionRef || !u.calibrationRef) invalid = true;
      if (
        u.claimedStatus === 'scope-reduced' &&
        (!u.reductionRef || !u.reducedMetrics)
      ) {
        invalid = true;
      }
    } else if (u.claimedStatus === 'suspended') {
      if (!u.suspensionRef) invalid = true;
    } else if (!u.withdrawalRef) {
      invalid = true;
    }

    if (self) {
      issues.push('self-set');
      selfSetCount += 1;
    }
    if (!hasReference) {
      issues.push('no-reference');
      noReferenceCount += 1;
    }
    if (expired) {
      issues.push('expired');
      expiredCount += 1;
    }
    if (invalid) {
      issues.push('invalid-benchmark');
      invalidCount += 1;
    }
    if (
      (u.claimedStatus === 'active' || u.claimedStatus === 'scope-reduced') &&
      unmeasuredMetrics.length > 0
    ) {
      issues.push('unmeasured-metric');
      unmeasuredCount += 1;
    }
    if (driftExcess) {
      issues.push('drift-excess');
      driftExcessCount += 1;
    }
    if (!invalid && u.claimedStatus === 'suspended') {
      issues.push('suspended');
      suspendedCount += 1;
    }
    if (!invalid && u.claimedStatus === 'withdrawn') {
      issues.push('withdrawn');
      withdrawnCount += 1;
    }
    if (!invalid && u.claimedStatus === 'scope-reduced') {
      issues.push('scope-reduced');
      scopeReducedCount += 1;
    }

    const counts =
      !self &&
      hasReference &&
      !expired &&
      !invalid &&
      unmeasuredMetrics.length === 0 &&
      !driftExcess &&
      (u.claimedStatus === 'active' || u.claimedStatus === 'scope-reduced');
    if (counts) {
      validCount += 1;
      for (const m of effectiveMetrics) covered.add(m);
      if (u.conditionsRef) {
        issues.push('conditional');
        conditionalCount += 1;
      }
      if (config.calibrationIntervalMs !== undefined) {
        const overdue =
          u.lastCalibratedAt === undefined ||
          nowMs - Date.parse(u.lastCalibratedAt) >
            config.calibrationIntervalMs;
        if (overdue) {
          issues.push('calibration-overdue');
          calibrationOverdueCount += 1;
        }
      }
      if (
        config.renewalWindowMs !== undefined &&
        Date.parse(u.expiresAt) - nowMs <= config.renewalWindowMs
      ) {
        issues.push('renewal-due');
        renewalDueCount += 1;
      }
    }
    findings.push({
      benchmarkId: u.benchmarkId,
      setterId: u.setterId,
      measuredOwnerId: u.measuredOwnerId,
      claimedStatus: u.claimedStatus,
      countsAsValid: counts,
      effectiveMetrics,
      unmeasuredMetrics,
      driftRatio,
      issues,
    });
  }

  const unitCount = input.units.length;
  const coveredMetrics = METRICS.filter((m) => covered.has(m));
  const missingMetrics = (input.requiredMetrics ?? []).filter(
    (m) => !covered.has(m),
  );
  const expiredRatio = unitCount === 0 ? null : expiredCount / unitCount;
  const declaredValidTotalMatches =
    input.declaredValidTotal === undefined
      ? null
      : input.declaredValidTotal === validCount;
  const declaredMetricTotalMatches =
    input.declaredMetricTotal === undefined
      ? null
      : input.declaredMetricTotal === coveredMetrics.length;

  const minUnits = config.minUnits ?? 1;
  const insufficient =
    unitCount < minUnits || input.requiredMetrics === undefined;
  const expiredExcess =
    config.maxExpiredRatio !== undefined &&
    expiredRatio !== null &&
    expiredRatio > config.maxExpiredRatio;

  let verdict: SourceBenchmarkVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (selfSetCount > 0) verdict = 'self-set';
  else if (noReferenceCount > 0) verdict = 'no-reference';
  else if (invalidCount > 0) verdict = 'invalid-benchmark';
  else if (unmeasuredCount > 0) verdict = 'unmeasured-metric';
  else if (driftExcessCount > 0) verdict = 'drift-excess';
  else if (suspendedCount > 0) verdict = 'suspended';
  else if (withdrawnCount > 0) verdict = 'withdrawn';
  else if (missingMetrics.length > 0) verdict = 'metric-gap';
  else if (scopeReducedCount > 0) verdict = 'scope-reduced';
  else if (calibrationOverdueCount > 0) verdict = 'calibration-overdue';
  else if (expiredExcess) verdict = 'expired-excess';
  else if (conditionalCount > 0) verdict = 'conditional';
  else if (renewalDueCount > 0) verdict = 'renewal-due';
  else if (
    declaredValidTotalMatches === false ||
    declaredMetricTotalMatches === false
  ) {
    verdict = 'total-mismatch';
  }

  const enabled = config.enabled === true;
  return {
    sourceId: input.sourceId,
    verdict,
    unitCount,
    validCount,
    expiredCount,
    selfSetCount,
    noReferenceCount,
    invalidCount,
    unmeasuredCount,
    driftExcessCount,
    suspendedCount,
    withdrawnCount,
    scopeReducedCount,
    conditionalCount,
    calibrationOverdueCount,
    renewalDueCount,
    expiredRatio,
    coveredMetrics,
    missingMetrics,
    findings,
    declaredValidTotalMatches,
    declaredMetricTotalMatches,
    fetchAllowed: false,
    passed: enabled && verdict === 'clean',
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceBenchmarkClean(
  report: SourceBenchmarkReport,
): void {
  if (!report.passed) {
    throw new Error(`source benchmark not clean: ${report.verdict}`);
  }
}
