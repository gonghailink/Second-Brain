// 意义引擎源离散度口径 · 真接线新功能片 (liudi-new-s2w154-1225, 2026-12-25)
//
// 管"源报的一组数散得算不算数":与不确定度分工——不确定度
// 管评定本身(独立/预算/合成扩展),本片管样本离散本身——
// 样本够不够、均值中位极差四分位距标准差变异系数逐件重算
// 对不对版、零离散(全等)是不是假稳、离群占比超没超、
// 估计量(总体/样本)有没有混用冒充。阈值未注入恒不判定不
// 垫;分母为零恒 null 不冒充零。只登记指针不查外部登记簿。
// - 样本先行:每件 values 须有限数;件数低于 minSamples
//   (可配,默认 3)判 too-few-samples 不计有效——两个数
//   算出的标准差不许冒充离散度。空 values 直接抛。
// - 逐件重算:mean/median/min/max/range/q1/q3/iqr/mad/
//   variance/std 全部由 values 重算(分位数线性插值);
//   variance 按 estimator:population 除 n、sample 除
//   n-1(n=1 时 sample 方差恒 null);声称 claimedMean/
//   claimedStd/claimedIqr 给了与重算相对差超
//   mismatchTolerance(可配)逐件点名 *-mismatch 不计
//   有效——报的散布与样本对不上不算数。
// - 零离散:n>1 且全等(range=0)判 zero-dispersion 不
//   计有效——真源不会纹丝不动,假稳不采信;单样本不判
//   零离散(归 too-few)。
// - 相对离散:cv=std/|mean|,mean=0 恒 null;iqrRatio=
//   iqr/|median|,median=0 恒 null;上限 maxCv/
//   maxIqrRatio 注入才判 cv-excess/iqr-excess,未注入
//   不判定不垫。
// - 离群:1.5·IQR 篱笆外逐件计数 outlierCount,占比
//   outlierRatio;上限 maxOutlierRatio 注入才判
//   outlier-excess;IQR=0 时偏离中位者计离群。离群只
//   点名不自动剔除——剔了重算冒充原散布恒挡(声明样本
//   数与 values 长度对不上直接抛)。
// - 独立与方法:calculatorId 与 sourceOwnerId 或
//   collectorId 同体判 self-calculated 不计有效;有效
//   件须 methodRef 齐全,缺判 no-method。
// - 量覆盖:requiredMetrics 未注入判 insufficient-data
//   不垫;有效件 metric 并集缺一逐类点名 metric-gap;
//   声称 metric 与 values 口径只登记不验真。
// - 效力:expired 不计有效逐件点名,过期占比分母零恒
//   null,超 maxExpiredRatio 注入才判 expired-excess;
//   suspended/withdrawn 须依据指针,无依据 invalid,有
//   依据不计有效逐件点名;active 须 reportRef,缺
//   invalid-report。
// - 摘要:subjectDigest/observedSubjectDigest 须 64 位
//   十六进制,坏形直接抛;不符判 compromised 优先一切。
// - 声明对账:declaredValidTotal/declaredSampleTotal
//   注入逐数对版,不等 total-mismatch,未注入恒 null。
// - issuedAt 未来、异源混入、重复 seriesId、未知
//   metric/estimator/status、坏数值直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着判读照
//   常但 fetchAllowed 恒 false、passed 恒 false、断言
//   恒抛。本片不真抓不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数
//   未翻。220/221/222 为指挥官报数未独立核验,不进账。

export type SourceDispersionMetric =
  | 'latency'
  | 'throughput'
  | 'price'
  | 'count'
  | 'ratio'
  | 'score';

export type SourceDispersionEstimator = 'population' | 'sample';
export type SourceDispersionStatus = 'active' | 'suspended' | 'withdrawn';

export interface SourceDispersionUnit {
  seriesId: string;
  sourceId: string;
  collectorId: string;
  calculatorId: string;
  methodRef?: string;
  metric: SourceDispersionMetric;
  estimator: SourceDispersionEstimator;
  values: number[];
  declaredSampleCount?: number;
  claimedMean?: number;
  claimedStd?: number;
  claimedIqr?: number;
  claimedStatus: SourceDispersionStatus;
  subjectDigest: string;
  observedSubjectDigest: string;
  reportRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  issuedAt: string;
  expiresAt: string;
}

export interface SourceDispersionInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceDispersionUnit[];
  requiredMetrics?: readonly SourceDispersionMetric[];
  now: string;
  declaredValidTotal?: number;
  declaredSampleTotal?: number;
}

export interface SourceDispersionConfig {
  enabled?: boolean;
  minUnits?: number;
  minSamples?: number;
  mismatchTolerance?: number;
  maxCv?: number;
  maxIqrRatio?: number;
  maxOutlierRatio?: number;
  maxExpiredRatio?: number;
}

export type SourceDispersionVerdict =
  | 'clean'
  | 'compromised'
  | 'insufficient-data'
  | 'self-calculated'
  | 'no-method'
  | 'invalid-report'
  | 'too-few-samples'
  | 'zero-dispersion'
  | 'mean-mismatch'
  | 'std-mismatch'
  | 'iqr-mismatch'
  | 'cv-excess'
  | 'iqr-excess'
  | 'outlier-excess'
  | 'suspended'
  | 'withdrawn'
  | 'metric-gap'
  | 'expired-excess'
  | 'total-mismatch';

export interface SourceDispersionFinding {
  seriesId: string;
  code: string;
  detail: string;
}

export interface SourceDispersionStats {
  seriesId: string;
  metric: SourceDispersionMetric;
  n: number;
  mean: number;
  median: number;
  min: number;
  max: number;
  range: number;
  q1: number;
  q3: number;
  iqr: number;
  mad: number;
  variance: number | null;
  std: number | null;
  cv: number | null;
  iqrRatio: number | null;
  outlierCount: number;
  outlierRatio: number;
  valid: boolean;
}

export interface SourceDispersionReport {
  sourceId: string;
  verdict: SourceDispersionVerdict;
  unitCount: number;
  validCount: number;
  sampleTotal: number;
  expiredCount: number;
  expiredRatio: number | null;
  selfCalculatedCount: number;
  noMethodCount: number;
  invalidCount: number;
  tooFewCount: number;
  zeroDispersionCount: number;
  mismatchCount: number;
  cvExcessCount: number;
  iqrExcessCount: number;
  outlierExcessCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  coveredMetrics: SourceDispersionMetric[];
  missingMetrics: SourceDispersionMetric[];
  stats: SourceDispersionStats[];
  findings: SourceDispersionFinding[];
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

function quantile(sorted: number[], p: number): number {
  const pos = (sorted.length - 1) * p;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

function relDiff(a: number, b: number): number {
  const denom = Math.max(Math.abs(a), Math.abs(b));
  return denom === 0 ? 0 : Math.abs(a - b) / denom;
}

export function assessSourceDispersion(
  input: SourceDispersionInput,
  config: SourceDispersionConfig = {},
): SourceDispersionReport {
  const now = Date.parse(input.now);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const tol = config.mismatchTolerance ?? 1e-9;
  const minSamples = config.minSamples ?? 3;
  if (!(tol >= 0) || !Number.isInteger(minSamples) || minSamples < 1) {
    throw new Error('bad config');
  }
  const findings: SourceDispersionFinding[] = [];
  const stats: SourceDispersionStats[] = [];
  const seen = new Set<string>();
  let validCount = 0;
  let sampleTotal = 0;
  let expiredCount = 0;
  let selfCalculatedCount = 0;
  let noMethodCount = 0;
  let invalidCount = 0;
  let tooFewCount = 0;
  let zeroDispersionCount = 0;
  let mismatchCount = 0;
  let cvExcessCount = 0;
  let iqrExcessCount = 0;
  let outlierExcessCount = 0;
  let suspendedCount = 0;
  let withdrawnCount = 0;
  let compromised = false;
  const covered = new Set<SourceDispersionMetric>();

  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) throw new Error('foreign source unit');
    if (seen.has(u.seriesId)) throw new Error(`duplicate seriesId ${u.seriesId}`);
    seen.add(u.seriesId);
    if (!METRICS.includes(u.metric)) throw new Error('unknown metric');
    if (u.estimator !== 'population' && u.estimator !== 'sample') {
      throw new Error('unknown estimator');
    }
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

    const sorted = [...u.values].sort((a, b) => a - b);
    const n = sorted.length;
    sampleTotal += n;
    const mean = sorted.reduce((s, v) => s + v, 0) / n;
    const median = quantile(sorted, 0.5);
    const q1 = quantile(sorted, 0.25);
    const q3 = quantile(sorted, 0.75);
    const iqr = q3 - q1;
    const absDev = sorted.map((v) => Math.abs(v - median)).sort((a, b) => a - b);
    const mad = quantile(absDev, 0.5);
    const ss = sorted.reduce((s, v) => s + (v - mean) ** 2, 0);
    const variance =
      u.estimator === 'population' ? ss / n : n > 1 ? ss / (n - 1) : null;
    const std = variance === null ? null : Math.sqrt(variance);
    const cv = std === null || mean === 0 ? null : std / Math.abs(mean);
    const iqrRatio = median === 0 ? null : iqr / Math.abs(median);
    const loFence = q1 - 1.5 * iqr;
    const hiFence = q3 + 1.5 * iqr;
    const outlierCount = sorted.filter(
      (v) => (iqr === 0 ? v !== median : v < loFence || v > hiFence),
    ).length;
    const outlierRatio = outlierCount / n;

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
      flag('too-few-samples', `n=${n} below minSamples=${minSamples}`);
    }
    if (n > 1 && sorted[n - 1] - sorted[0] === 0) {
      zeroDispersionCount += 1;
      flag('zero-dispersion', 'all values identical');
    }
    if (u.claimedMean !== undefined && relDiff(u.claimedMean, mean) > tol) {
      mismatchCount += 1;
      flag('mean-mismatch', `claimed ${u.claimedMean} vs recomputed ${mean}`);
    }
    if (
      u.claimedStd !== undefined &&
      (std === null || relDiff(u.claimedStd, std) > tol)
    ) {
      mismatchCount += 1;
      flag('std-mismatch', `claimed ${u.claimedStd} vs recomputed ${std}`);
    }
    if (u.claimedIqr !== undefined && relDiff(u.claimedIqr, iqr) > tol) {
      mismatchCount += 1;
      flag('iqr-mismatch', `claimed ${u.claimedIqr} vs recomputed ${iqr}`);
    }
    if (config.maxCv !== undefined && cv !== null && cv > config.maxCv) {
      cvExcessCount += 1;
      flag('cv-excess', `cv ${cv} over ${config.maxCv}`);
    }
    if (
      config.maxIqrRatio !== undefined &&
      iqrRatio !== null &&
      iqrRatio > config.maxIqrRatio
    ) {
      iqrExcessCount += 1;
      flag('iqr-excess', `iqrRatio ${iqrRatio} over ${config.maxIqrRatio}`);
    }
    if (
      config.maxOutlierRatio !== undefined &&
      outlierRatio > config.maxOutlierRatio
    ) {
      outlierExcessCount += 1;
      flag('outlier-excess', `outlierRatio ${outlierRatio} over ${config.maxOutlierRatio}`);
    }

    if (valid) {
      validCount += 1;
      covered.add(u.metric);
    }
    stats.push({
      seriesId: u.seriesId,
      metric: u.metric,
      n,
      mean,
      median,
      min: sorted[0],
      max: sorted[n - 1],
      range: sorted[n - 1] - sorted[0],
      q1,
      q3,
      iqr,
      mad,
      variance,
      std,
      cv,
      iqrRatio,
      outlierCount,
      outlierRatio,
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

  let verdict: SourceDispersionVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (selfCalculatedCount > 0) verdict = 'self-calculated';
  else if (noMethodCount > 0) verdict = 'no-method';
  else if (invalidCount > 0) verdict = 'invalid-report';
  else if (tooFewCount > 0) verdict = 'too-few-samples';
  else if (zeroDispersionCount > 0) verdict = 'zero-dispersion';
  else if (findings.some((f) => f.code === 'mean-mismatch')) verdict = 'mean-mismatch';
  else if (findings.some((f) => f.code === 'std-mismatch')) verdict = 'std-mismatch';
  else if (findings.some((f) => f.code === 'iqr-mismatch')) verdict = 'iqr-mismatch';
  else if (cvExcessCount > 0) verdict = 'cv-excess';
  else if (iqrExcessCount > 0) verdict = 'iqr-excess';
  else if (outlierExcessCount > 0) verdict = 'outlier-excess';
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
    zeroDispersionCount,
    mismatchCount,
    cvExcessCount,
    iqrExcessCount,
    outlierExcessCount,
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

export function assertSourceDispersionClean(
  report: SourceDispersionReport,
): void {
  if (!report.passed) {
    throw new Error(`source dispersion not clean: ${report.verdict}`);
  }
}
