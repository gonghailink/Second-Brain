// 意义引擎源极值口径 · 真接线新功能片 (liudi-new-s2w161-1225, 2026-12-25)
//
// 管"源报的样本极值算不算数":与顺序统计量/分位数
// 分工——顺序统计量管排序后第 k 个值,分位数管给定
// q 求值,本片管极值本身——min/max/range/midrange
// 逐件重算对不对版(拿次小/次大/均值冒充极值、
// min/max 报反、range 拿 max 冒充即点名)、极值
// 并列占几件有没有藏、极值与次极值的间距是不是
// 孤点、单样本/全等样本 range=0 假稳。阈值未注入
// 恒不判定不垫;只登记指针不查外部登记簿。
// - 样本先行:values 须有限数;低于 minSamples(可配,
//   默认 4)判 too-few-samples 不计有效——几个数的
//   极值不许冒充分布边界。空 values、声明样本数与
//   长度对不上直接抛(剔极端值后报极值恒挡)。
// - 逐件重算:min/max/range=max-min/midrange=
//   (min+max)/2;minCount/maxCount 极值并列件数照常
//   登记不藏。声称 claimedMin/claimedMax/claimedRange
//   与重算相对差超 mismatchTolerance 逐件点名
//   min-mismatch/max-mismatch/range-mismatch;
//   claimedMin>claimedMax 判 swapped-extremes。
// - 零极差假稳:n>1 且 range=0 判 zero-range 不计
//   有效——全等样本没有极值信息,不许包装成边界
//   已测;单样本归 too-few 不判零极差。
// - 孤点间距:gapAboveMin=次小-min、gapBelowMax=
//   max-次大(n>=2;并列极值时次极值即极值本身,
//   间距为零照常登记);孤点比=间距/range,range=0
//   恒 null。maxIsolationRatio 注入才判
//   isolated-extreme——任一侧孤点比超注入上限逐件
//   点名(单个孤点撑起极值,边界不稳),未注入不判定。
// - 极差相对:rangeRatio=range/|midrange|,midrange=0
//   恒 null;maxRangeRatio 注入才判 range-excess,
//   未注入不判定不垫。
// - 独立与方法:calculatorId 与 sourceOwnerId 或
//   collectorId 同体判 self-calculated;须 methodRef。
// - 量覆盖:requiredMetrics 未注入 insufficient-data;
//   有效件 metric 并集缺一逐类点名 metric-gap。
// - 效力:expired 不计有效,过期占比分母零恒 null,超
//   maxExpiredRatio 注入才判 expired-excess;suspended/
//   withdrawn 须依据指针;active 须 reportRef。
// - 摘要须 64 位十六进制,不符 compromised 优先一切。
// - 声明对账 declaredValidTotal/declaredSampleTotal
//   注入逐数对版,未注入恒 null。
// - issuedAt 未来、异源、重复 seriesId、未知
//   metric/status、坏数值直接抛。
// - 默认关 fail-closed:enabled 默认 false,fetchAllowed
//   恒 false、passed 恒 false(关时)、断言恒抛。不真抓
//   不碰 D1;delivered=false accepted=false price=null
//   chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数未独立核验,不进账。

export type SourceExtremeValuesMetric =
  | 'latency' | 'throughput' | 'price' | 'count' | 'ratio' | 'score';
export type SourceExtremeValuesStatus = 'active' | 'suspended' | 'withdrawn';

export interface SourceExtremeValuesUnit {
  seriesId: string;
  sourceId: string;
  collectorId: string;
  calculatorId: string;
  methodRef?: string;
  metric: SourceExtremeValuesMetric;
  values: number[];
  declaredSampleCount?: number;
  claimedMin?: number;
  claimedMax?: number;
  claimedRange?: number;
  claimedStatus: SourceExtremeValuesStatus;
  subjectDigest: string;
  observedSubjectDigest: string;
  reportRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  issuedAt: string;
  expiresAt: string;
}

export interface SourceExtremeValuesInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceExtremeValuesUnit[];
  requiredMetrics?: readonly SourceExtremeValuesMetric[];
  now: string;
  declaredValidTotal?: number;
  declaredSampleTotal?: number;
}

export interface SourceExtremeValuesConfig {
  enabled?: boolean;
  minUnits?: number;
  minSamples?: number;
  mismatchTolerance?: number;
  maxIsolationRatio?: number;
  maxRangeRatio?: number;
  maxExpiredRatio?: number;
}

export type SourceExtremeValuesVerdict =
  | 'clean' | 'compromised' | 'insufficient-data' | 'self-calculated'
  | 'no-method' | 'invalid-report' | 'too-few-samples' | 'zero-range'
  | 'swapped-extremes' | 'extreme-mismatch' | 'isolated-extreme'
  | 'range-excess' | 'suspended' | 'withdrawn' | 'metric-gap'
  | 'expired-excess' | 'total-mismatch';

export interface SourceExtremeValuesFinding {
  seriesId: string;
  code: string;
  detail: string;
}

export interface SourceExtremeValuesStats {
  seriesId: string;
  metric: SourceExtremeValuesMetric;
  n: number;
  min: number;
  max: number;
  range: number;
  midrange: number;
  minCount: number;
  maxCount: number;
  gapAboveMin: number | null;
  gapBelowMax: number | null;
  minIsolationRatio: number | null;
  maxIsolationRatio: number | null;
  rangeRatio: number | null;
  valid: boolean;
}

export interface SourceExtremeValuesReport {
  sourceId: string;
  verdict: SourceExtremeValuesVerdict;
  unitCount: number;
  validCount: number;
  sampleTotal: number;
  expiredCount: number;
  expiredRatio: number | null;
  selfCalculatedCount: number;
  noMethodCount: number;
  invalidCount: number;
  tooFewCount: number;
  zeroRangeCount: number;
  swappedCount: number;
  mismatchCount: number;
  isolatedCount: number;
  rangeExcessCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  coveredMetrics: SourceExtremeValuesMetric[];
  missingMetrics: SourceExtremeValuesMetric[];
  stats: SourceExtremeValuesStats[];
  findings: SourceExtremeValuesFinding[];
  declaredValidTotalMatches: boolean | null;
  declaredSampleTotalMatches: boolean | null;
  fetchAllowed: false;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const METRICS: readonly string[] = [
  'latency', 'throughput', 'price', 'count', 'ratio', 'score',
];
const DIGEST = /^[0-9a-f]{64}$/;

function relDiff(a: number, b: number): number {
  const denom = Math.max(Math.abs(a), Math.abs(b));
  return denom === 0 ? 0 : Math.abs(a - b) / denom;
}

export function assessSourceExtremeValues(
  input: SourceExtremeValuesInput,
  config: SourceExtremeValuesConfig = {},
): SourceExtremeValuesReport {
  const now = Date.parse(input.now);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const tol = config.mismatchTolerance ?? 1e-9;
  const minSamples = config.minSamples ?? 4;
  if (!(tol >= 0) || !Number.isInteger(minSamples) || minSamples < 1) {
    throw new Error('bad config');
  }
  const findings: SourceExtremeValuesFinding[] = [];
  const stats: SourceExtremeValuesStats[] = [];
  const seen = new Set<string>();
  let validCount = 0;
  let sampleTotal = 0;
  let expiredCount = 0;
  let selfCalculatedCount = 0;
  let noMethodCount = 0;
  let invalidCount = 0;
  let tooFewCount = 0;
  let zeroRangeCount = 0;
  let swappedCount = 0;
  let mismatchCount = 0;
  let isolatedCount = 0;
  let rangeExcessCount = 0;
  let suspendedCount = 0;
  let withdrawnCount = 0;
  let compromised = false;
  const covered = new Set<SourceExtremeValuesMetric>();

  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) throw new Error('foreign source unit');
    if (seen.has(u.seriesId)) throw new Error(`duplicate seriesId ${u.seriesId}`);
    seen.add(u.seriesId);
    if (!METRICS.includes(u.metric)) throw new Error('unknown metric');
    if (!['active', 'suspended', 'withdrawn'].includes(u.claimedStatus)) {
      throw new Error('unknown status');
    }
    if (!DIGEST.test(u.subjectDigest) || !DIGEST.test(u.observedSubjectDigest)) {
      throw new Error('bad digest');
    }
    if (!Array.isArray(u.values) || u.values.length === 0) {
      throw new Error('empty values');
    }
    for (const v of u.values) {
      if (!Number.isFinite(v)) throw new Error('bad value');
    }
    for (const c of [u.claimedMin, u.claimedMax, u.claimedRange]) {
      if (c !== undefined && !Number.isFinite(c)) {
        throw new Error('bad claimed extreme');
      }
    }
    if (
      u.declaredSampleCount !== undefined &&
      u.declaredSampleCount !== u.values.length
    ) {
      throw new Error('declared sample count mismatch');
    }
    const issued = Date.parse(u.issuedAt);
    const expires = Date.parse(u.expiresAt);
    if (!Number.isFinite(issued) || !Number.isFinite(expires)) {
      throw new Error('bad timestamps');
    }
    if (issued > now) throw new Error('issuedAt in future');
    if (expires <= issued) throw new Error('expiresAt <= issuedAt');

    const n = u.values.length;
    sampleTotal += n;
    const sorted = [...u.values].sort((a, b) => a - b);
    const min = sorted[0];
    const max = sorted[n - 1];
    const range = max - min;
    const midrange = (min + max) / 2;
    let minCount = 0;
    let maxCount = 0;
    for (const v of u.values) {
      if (v === min) minCount += 1;
      if (v === max) maxCount += 1;
    }
    const gapAboveMin = n >= 2 ? sorted[1] - min : null;
    const gapBelowMax = n >= 2 ? max - sorted[n - 2] : null;
    const minIsolationRatio =
      gapAboveMin === null || range === 0 ? null : gapAboveMin / range;
    const maxIsolationRatio =
      gapBelowMax === null || range === 0 ? null : gapBelowMax / range;
    const rangeRatio = midrange === 0 ? null : range / Math.abs(midrange);

    let valid = true;
    const flag = (code: string, detail: string) => {
      findings.push({ seriesId: u.seriesId, code, detail });
      valid = false;
    };

    if (u.subjectDigest !== u.observedSubjectDigest) {
      compromised = true;
      flag('compromised', 'observed digest differs from bound digest');
    }
    if (
      u.calculatorId === input.sourceOwnerId ||
      u.calculatorId === u.collectorId
    ) {
      selfCalculatedCount += 1;
      flag('self-calculated', 'calculator not independent');
    }
    if (!u.methodRef) {
      noMethodCount += 1;
      flag('no-method', 'methodRef missing');
    }
    if (u.claimedStatus === 'active' && !u.reportRef) {
      invalidCount += 1;
      flag('invalid-report', 'active without reportRef');
    }
    if (u.claimedStatus === 'suspended') {
      if (!u.suspensionRef) {
        invalidCount += 1;
        flag('invalid-report', 'suspended without suspensionRef');
      } else {
        suspendedCount += 1;
        flag('suspended', 'suspended with basis, not valid');
      }
    }
    if (u.claimedStatus === 'withdrawn') {
      if (!u.withdrawalRef) {
        invalidCount += 1;
        flag('invalid-report', 'withdrawn without withdrawalRef');
      } else {
        withdrawnCount += 1;
        flag('withdrawn', 'withdrawn with basis, not valid');
      }
    }
    if (expires <= now) {
      expiredCount += 1;
      flag('expired', 'report expired');
    }
    if (n < minSamples) {
      tooFewCount += 1;
      flag('too-few-samples', `n=${n} minSamples=${minSamples}`);
    }
    if (n > 1 && range === 0) {
      zeroRangeCount += 1;
      flag('zero-range', `all ${n} values equal ${min}, no extreme information`);
    }
    if (
      u.claimedMin !== undefined &&
      u.claimedMax !== undefined &&
      u.claimedMin > u.claimedMax
    ) {
      swappedCount += 1;
      flag(
        'swapped-extremes',
        `claimedMin ${u.claimedMin} > claimedMax ${u.claimedMax}`,
      );
    }
    let mismatched = false;
    if (u.claimedMin !== undefined && relDiff(u.claimedMin, min) > tol) {
      mismatched = true;
      flag('min-mismatch', `claimed ${u.claimedMin} vs recomputed ${min}`);
    }
    if (u.claimedMax !== undefined && relDiff(u.claimedMax, max) > tol) {
      mismatched = true;
      flag('max-mismatch', `claimed ${u.claimedMax} vs recomputed ${max}`);
    }
    if (u.claimedRange !== undefined && relDiff(u.claimedRange, range) > tol) {
      mismatched = true;
      flag(
        'range-mismatch',
        `claimed ${u.claimedRange} vs recomputed ${range}`,
      );
    }
    if (mismatched) mismatchCount += 1;
    if (
      config.maxIsolationRatio !== undefined &&
      ((minIsolationRatio !== null &&
        minIsolationRatio > config.maxIsolationRatio) ||
        (maxIsolationRatio !== null &&
          maxIsolationRatio > config.maxIsolationRatio))
    ) {
      isolatedCount += 1;
      flag(
        'isolated-extreme',
        `minIso=${minIsolationRatio} maxIso=${maxIsolationRatio} above ${config.maxIsolationRatio}`,
      );
    }
    if (
      config.maxRangeRatio !== undefined &&
      rangeRatio !== null &&
      rangeRatio > config.maxRangeRatio
    ) {
      rangeExcessCount += 1;
      flag(
        'range-excess',
        `rangeRatio ${rangeRatio} above ${config.maxRangeRatio}`,
      );
    }

    if (valid) {
      validCount += 1;
      covered.add(u.metric);
    }
    stats.push({
      seriesId: u.seriesId,
      metric: u.metric,
      n,
      min,
      max,
      range,
      midrange,
      minCount,
      maxCount,
      gapAboveMin,
      gapBelowMax,
      minIsolationRatio,
      maxIsolationRatio,
      rangeRatio,
      valid,
    });
  }

  const unitCount = input.units.length;
  const expiredRatio = unitCount === 0 ? null : expiredCount / unitCount;
  const coveredMetrics = [...covered];
  const missingMetrics =
    input.requiredMetrics === undefined
      ? []
      : input.requiredMetrics.filter((m) => !covered.has(m));
  for (const m of missingMetrics) {
    findings.push({ seriesId: '-', code: 'metric-gap', detail: m });
  }
  const declaredValidTotalMatches =
    input.declaredValidTotal === undefined
      ? null
      : input.declaredValidTotal === validCount;
  const declaredSampleTotalMatches =
    input.declaredSampleTotal === undefined
      ? null
      : input.declaredSampleTotal === sampleTotal;
  const insufficient =
    unitCount < (config.minUnits ?? 1) || input.requiredMetrics === undefined;
  const expiredExcess =
    config.maxExpiredRatio !== undefined &&
    expiredRatio !== null &&
    expiredRatio > config.maxExpiredRatio;

  let verdict: SourceExtremeValuesVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (selfCalculatedCount > 0) verdict = 'self-calculated';
  else if (noMethodCount > 0) verdict = 'no-method';
  else if (invalidCount > 0) verdict = 'invalid-report';
  else if (tooFewCount > 0) verdict = 'too-few-samples';
  else if (zeroRangeCount > 0) verdict = 'zero-range';
  else if (swappedCount > 0) verdict = 'swapped-extremes';
  else if (mismatchCount > 0) verdict = 'extreme-mismatch';
  else if (isolatedCount > 0) verdict = 'isolated-extreme';
  else if (rangeExcessCount > 0) verdict = 'range-excess';
  else if (suspendedCount > 0) verdict = 'suspended';
  else if (withdrawnCount > 0) verdict = 'withdrawn';
  else if (missingMetrics.length > 0) verdict = 'metric-gap';
  else if (expiredExcess) verdict = 'expired-excess';
  else if (
    declaredValidTotalMatches === false ||
    declaredSampleTotalMatches === false
  ) {
    verdict = 'total-mismatch';
  }

  const enabled = config.enabled === true;
  return {
    sourceId: input.sourceId,
    verdict,
    unitCount,
    validCount,
    sampleTotal,
    expiredCount,
    expiredRatio,
    selfCalculatedCount,
    noMethodCount,
    invalidCount,
    tooFewCount,
    zeroRangeCount,
    swappedCount,
    mismatchCount,
    isolatedCount,
    rangeExcessCount,
    suspendedCount,
    withdrawnCount,
    coveredMetrics,
    missingMetrics,
    stats,
    findings,
    declaredValidTotalMatches,
    declaredSampleTotalMatches,
    fetchAllowed: false,
    passed: enabled && verdict === 'clean',
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceExtremeValuesClean(
  report: SourceExtremeValuesReport,
): void {
  if (!report.passed) {
    throw new Error(`source extreme values not clean: ${report.verdict}`);
  }
}
