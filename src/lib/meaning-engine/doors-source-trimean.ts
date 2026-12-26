// 意义引擎源三均值口径 · 真接线新功能片 (liudi-new-s2w163-1225, 2026-12-25)
//
// 管"源报的一组数的三均值(trimean=(Q1+2·median+Q3)/4,
// Tukey)算不算数":与中枢/分位数分工——中枢管中间一半
// 的中心 (Q1+Q3)/2、分位数管给定 q 求值,本片管中位数
// 双权重的位置估计本身——四分位定义有没有混用冒充
// (线性插值/Tukey 铰链/Moore-McCabe/最近秩四定义同样本
// 不同 Q1/Q3)、权重有没有偷换(等权 (Q1+median+Q3)/3
// 冒充 1-2-1)、三均值有没有拿算术均值/中位数/中枢
// 冒充、中间一半塌陷(IQR=0)有没有冒充稳定、声称值与
// 样本重算对不对版。阈值未注入恒不判定不垫;只登记
// 指针不查外部登记簿。
// - 样本先行:values 须有限数;低于 minSamples(可配,
//   默认 4)判 too-few-samples 不计有效。空 values、
//   声明样本数与长度对不上直接抛(剔极端值重算冒充
//   原三均值恒挡)。
// - 四定义逐件重算,方法混用恒挡:linear 为 type-7
//   线性插值分位;tukey 为 Tukey 铰链(n 奇数时中位
//   数同时进上下两半);moore-mccabe 为 Moore-McCabe
//   (n 奇数时中位数不进任一半);nearest-rank 为最近
//   秩 ceil(q·n)。声称 claimedTrimean/claimedQ1/
//   claimedMedian/claimedQ3 与所声明定义重算相对差超
//   mismatchTolerance 判 trimean-mismatch——拿别的
//   定义的 Q1/Q3 拼三均值对不上即点名。
// - 权重与冒充恒挡:声称值与等权平均 (Q1+median+Q3)/3
//   全等而与重算三均值不等、或与算术均值/中位数/中枢
//   (Q1+Q3)/2 全等而与重算不等,同归 trimean-mismatch
//   并在 detail 点名冒充对象——三均值是 1-2-1 加权,
//   不是等权、不是均值、不是中位数也不是中枢。
// - 中间一半塌陷:IQR=0 判 zero-iqr 不计有效——中间
//   一半挤在一点不许包装成分布稳定;此时 Bowley 偏度
//   恒 null 不垫。重算值照常登记。
// - 偏向分账:mean、median、midhinge、gap=trimean-
//   median(恒等于 (midhinge-median)/2)、bowley=
//   (Q3+Q1-2·median)/IQR(IQR=0 恒 null)、spreadRatio=
//   IQR/range(range=0 恒 null)逐件重算登记;声称方向
//   claimedDirection 与 gap 符号(容差内 symmetric)
//   报反判 direction-mismatch。maxAbsBowley 注入才判
//   bowley-excess,未注入不判定不垫,bowley 照常登记。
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
//   metric/method/status/direction、坏数值直接抛。
// - 默认关 fail-closed:enabled 默认 false,fetchAllowed
//   恒 false、passed 恒 false、断言恒抛。不真抓不碰
//   D1;delivered=false accepted=false price=null
//   chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数未独立核验,不进账。

export type SourceTrimeanMetric =
  | 'latency' | 'throughput' | 'price' | 'count' | 'ratio' | 'score';
export type SourceTrimeanMethod =
  | 'linear' | 'tukey' | 'moore-mccabe' | 'nearest-rank';
export type SourceTrimeanStatus = 'active' | 'suspended' | 'withdrawn';
export type SourceTrimeanDirection = 'above-median' | 'below-median' | 'symmetric';

export interface SourceTrimeanUnit {
  seriesId: string;
  sourceId: string;
  collectorId: string;
  calculatorId: string;
  methodRef?: string;
  metric: SourceTrimeanMetric;
  method: SourceTrimeanMethod;
  values: number[];
  declaredSampleCount?: number;
  claimedTrimean?: number;
  claimedQ1?: number;
  claimedMedian?: number;
  claimedQ3?: number;
  claimedDirection?: SourceTrimeanDirection;
  claimedStatus: SourceTrimeanStatus;
  subjectDigest: string;
  observedSubjectDigest: string;
  reportRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  issuedAt: string;
  expiresAt: string;
}

export interface SourceTrimeanInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceTrimeanUnit[];
  requiredMetrics?: readonly SourceTrimeanMetric[];
  now: string;
  declaredValidTotal?: number;
  declaredSampleTotal?: number;
}

export interface SourceTrimeanConfig {
  enabled?: boolean;
  minUnits?: number;
  minSamples?: number;
  mismatchTolerance?: number;
  maxAbsBowley?: number;
  maxExpiredRatio?: number;
}

export type SourceTrimeanVerdict =
  | 'clean' | 'compromised' | 'insufficient-data' | 'self-calculated'
  | 'no-method' | 'invalid-report' | 'too-few-samples'
  | 'zero-iqr' | 'trimean-mismatch' | 'direction-mismatch'
  | 'bowley-excess' | 'suspended' | 'withdrawn' | 'metric-gap'
  | 'expired-excess' | 'total-mismatch';

export interface SourceTrimeanFinding {
  seriesId: string;
  code: string;
  detail: string;
}

export interface SourceTrimeanStats {
  seriesId: string;
  metric: SourceTrimeanMetric;
  method: SourceTrimeanMethod;
  n: number;
  q1: number;
  median: number;
  q3: number;
  iqr: number;
  trimean: number;
  mean: number;
  midhinge: number;
  equalWeight: number;
  gap: number;
  bowley: number | null;
  spreadRatio: number | null;
  direction: SourceTrimeanDirection;
  valid: boolean;
}

export interface SourceTrimeanReport {
  sourceId: string;
  verdict: SourceTrimeanVerdict;
  unitCount: number;
  validCount: number;
  sampleTotal: number;
  expiredCount: number;
  expiredRatio: number | null;
  selfCalculatedCount: number;
  noMethodCount: number;
  invalidCount: number;
  tooFewCount: number;
  zeroIqrCount: number;
  mismatchCount: number;
  directionMismatchCount: number;
  bowleyExcessCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  coveredMetrics: SourceTrimeanMetric[];
  missingMetrics: SourceTrimeanMetric[];
  stats: SourceTrimeanStats[];
  findings: SourceTrimeanFinding[];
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
const METHODS: readonly string[] = [
  'linear', 'tukey', 'moore-mccabe', 'nearest-rank',
];
const DIRECTIONS: readonly string[] = [
  'above-median', 'below-median', 'symmetric',
];
const DIGEST = /^[0-9a-f]{64}$/;

function relDiff(a: number, b: number): number {
  const denom = Math.max(Math.abs(a), Math.abs(b));
  return denom === 0 ? 0 : Math.abs(a - b) / denom;
}

function medianOf(sorted: number[]): number {
  const n = sorted.length;
  const mid = Math.floor(n / 2);
  return n % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function quartiles(
  sorted: number[],
  method: SourceTrimeanMethod,
): { q1: number; q3: number } {
  const n = sorted.length;
  if (method === 'linear') {
    const at = (q: number) => {
      const h = (n - 1) * q;
      const lo = Math.floor(h);
      const hi = Math.ceil(h);
      return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
    };
    return { q1: at(0.25), q3: at(0.75) };
  }
  if (method === 'nearest-rank') {
    const at = (q: number) => sorted[Math.max(1, Math.ceil(q * n)) - 1];
    return { q1: at(0.25), q3: at(0.75) };
  }
  const mid = Math.floor(n / 2);
  let lower: number[];
  let upper: number[];
  if (n % 2 === 1 && method === 'tukey') {
    lower = sorted.slice(0, mid + 1);
    upper = sorted.slice(mid);
  } else if (n % 2 === 1) {
    lower = sorted.slice(0, mid);
    upper = sorted.slice(mid + 1);
  } else {
    lower = sorted.slice(0, mid);
    upper = sorted.slice(mid);
  }
  return { q1: medianOf(lower), q3: medianOf(upper) };
}

export function assessSourceTrimean(
  input: SourceTrimeanInput,
  config: SourceTrimeanConfig = {},
): SourceTrimeanReport {
  const now = Date.parse(input.now);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const tol = config.mismatchTolerance ?? 1e-9;
  const minSamples = config.minSamples ?? 4;
  if (!(tol >= 0) || !Number.isInteger(minSamples) || minSamples < 1) {
    throw new Error('bad config');
  }
  const findings: SourceTrimeanFinding[] = [];
  const stats: SourceTrimeanStats[] = [];
  const seen = new Set<string>();
  let validCount = 0;
  let sampleTotal = 0;
  let expiredCount = 0;
  let selfCalculatedCount = 0;
  let noMethodCount = 0;
  let invalidCount = 0;
  let tooFewCount = 0;
  let zeroIqrCount = 0;
  let mismatchCount = 0;
  let directionMismatchCount = 0;
  let bowleyExcessCount = 0;
  let suspendedCount = 0;
  let withdrawnCount = 0;
  let compromised = false;
  const covered = new Set<SourceTrimeanMetric>();

  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) throw new Error('foreign source unit');
    if (seen.has(u.seriesId)) throw new Error(`duplicate seriesId ${u.seriesId}`);
    seen.add(u.seriesId);
    if (!METRICS.includes(u.metric)) throw new Error('unknown metric');
    if (!METHODS.includes(u.method)) throw new Error('unknown method');
    if (
      u.claimedDirection !== undefined &&
      !DIRECTIONS.includes(u.claimedDirection)
    ) {
      throw new Error('unknown direction');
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
    for (const c of [u.claimedTrimean, u.claimedQ1, u.claimedMedian, u.claimedQ3]) {
      if (c !== undefined && !Number.isFinite(c)) {
        throw new Error('bad claimed value');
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
    const { q1, q3 } = quartiles(sorted, u.method);
    const iqr = q3 - q1;
    const median = medianOf(sorted);
    const trimean = (q1 + 2 * median + q3) / 4;
    const mean = sorted.reduce((s, v) => s + v, 0) / n;
    const midhinge = (q1 + q3) / 2;
    const equalWeight = (q1 + median + q3) / 3;
    const gap = trimean - median;
    const bowley = iqr === 0 ? null : (q3 + q1 - 2 * median) / iqr;
    const range = sorted[n - 1] - sorted[0];
    const spreadRatio = range === 0 ? null : iqr / range;
    const gapTol = tol * Math.max(1, Math.abs(trimean), Math.abs(median));
    const direction: SourceTrimeanDirection =
      Math.abs(gap) <= gapTol
        ? 'symmetric'
        : gap > 0
          ? 'above-median'
          : 'below-median';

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
    if (iqr === 0) {
      zeroIqrCount += 1;
      flag('zero-iqr', `q1=q3=${q1}, middle half collapsed`);
    }
    const mismatches: string[] = [];
    if (
      u.claimedTrimean !== undefined &&
      relDiff(u.claimedTrimean, trimean) > tol
    ) {
      let note = `claimed trimean ${u.claimedTrimean} vs recomputed ${trimean} (${u.method})`;
      if (relDiff(u.claimedTrimean, equalWeight) <= tol) {
        note += '; claimed value is the equal-weight average, not the 1-2-1 trimean';
      } else if (relDiff(u.claimedTrimean, mean) <= tol) {
        note += '; claimed value is the arithmetic mean, not the trimean';
      } else if (relDiff(u.claimedTrimean, median) <= tol) {
        note += '; claimed value is the median, not the trimean';
      } else if (relDiff(u.claimedTrimean, midhinge) <= tol) {
        note += '; claimed value is the midhinge, not the trimean';
      }
      mismatches.push(note);
    }
    if (u.claimedQ1 !== undefined && relDiff(u.claimedQ1, q1) > tol) {
      mismatches.push(
        `claimed q1 ${u.claimedQ1} vs recomputed ${q1} (${u.method})`,
      );
    }
    if (
      u.claimedMedian !== undefined &&
      relDiff(u.claimedMedian, median) > tol
    ) {
      mismatches.push(
        `claimed median ${u.claimedMedian} vs recomputed ${median}`,
      );
    }
    if (u.claimedQ3 !== undefined && relDiff(u.claimedQ3, q3) > tol) {
      mismatches.push(
        `claimed q3 ${u.claimedQ3} vs recomputed ${q3} (${u.method})`,
      );
    }
    if (mismatches.length > 0) {
      mismatchCount += 1;
      flag('trimean-mismatch', mismatches.join('; '));
    }
    if (
      u.claimedDirection !== undefined &&
      u.claimedDirection !== direction
    ) {
      directionMismatchCount += 1;
      flag(
        'direction-mismatch',
        `claimed ${u.claimedDirection} vs recomputed ${direction} (gap=${gap})`,
      );
    }
    if (
      config.maxAbsBowley !== undefined &&
      bowley !== null &&
      Math.abs(bowley) > config.maxAbsBowley
    ) {
      bowleyExcessCount += 1;
      flag(
        'bowley-excess',
        `|bowley| ${Math.abs(bowley)} above ${config.maxAbsBowley}`,
      );
    }

    if (valid) {
      validCount += 1;
      covered.add(u.metric);
    }
    stats.push({
      seriesId: u.seriesId,
      metric: u.metric,
      method: u.method,
      n,
      q1,
      median,
      q3,
      iqr,
      trimean,
      mean,
      midhinge,
      equalWeight,
      gap,
      bowley,
      spreadRatio,
      direction,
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

  let verdict: SourceTrimeanVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (selfCalculatedCount > 0) verdict = 'self-calculated';
  else if (noMethodCount > 0) verdict = 'no-method';
  else if (invalidCount > 0) verdict = 'invalid-report';
  else if (tooFewCount > 0) verdict = 'too-few-samples';
  else if (zeroIqrCount > 0) verdict = 'zero-iqr';
  else if (mismatchCount > 0) verdict = 'trimean-mismatch';
  else if (directionMismatchCount > 0) verdict = 'direction-mismatch';
  else if (bowleyExcessCount > 0) verdict = 'bowley-excess';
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
    zeroIqrCount,
    mismatchCount,
    directionMismatchCount,
    bowleyExcessCount,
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

export function assertSourceTrimeanClean(report: SourceTrimeanReport): void {
  if (!report.passed) {
    throw new Error(`source trimean not clean: ${report.verdict}`);
  }
}
