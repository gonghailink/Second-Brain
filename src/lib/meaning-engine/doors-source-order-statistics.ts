// 意义引擎源顺序统计量口径 · 真接线新功能片 (liudi-new-s2w160-1225, 2026-12-25)
//
// 管"源报的第 k 个顺序统计量算不算数":与分位数/
// 百分位秩分工——分位数管给定 q 求值,百分位秩管
// 给定值求百分位,本片管排序后第 k 个值本身——
// k 是不是 1..n 整数位、声称值与排序重算对不对版
// (拿第 k+1 个/均值/中位数冒充第 k 个即点名)、
// 端点 k=1/n 极值有没有包装成内部分布位置、并列
// 值时该值占了几个名次有没有藏、相邻间距与尾部
// 厚度够不够。阈值未注入恒不判定不垫;只登记指针
// 不查外部登记簿。
// - 样本先行:values 须有限数;k 须整数且 1<=k<=n,
//   越界直接抛(不存在的名次不许垫)。低于
//   minSamples(可配,默认 4)判 too-few-samples 不计
//   有效。空 values、声明样本数与长度对不上直接抛
//   (剔极端值重排冒充原名次恒挡)。
// - 逐件重算:sorted 升序,value=sorted[k-1];
//   plottingPosition=k/(n+1)(期望累积位置,恒在
//   (0,1) 内);below/equal/above 按 value 计数,
//   firstRank=below+1、lastRank=below+equal——并列
//   时 k 落在 [firstRank,lastRank] 内,占名次数
//   equal 照常登记不藏。声称 claimedValue 与重算
//   相对差超 mismatchTolerance 判 value-mismatch。
// - 端点不冒充内部分布位置:k=1 或 k=n 判
//   endpoint-order-statistic 不计有效——样本最小/
//   最大是极值,不许包装成内部顺序结论;重算值与
//   plottingPosition 照常登记。
// - 间距分账:gapBelow=value-sorted[k-2](k=1 恒
//   null)、gapAbove=sorted[k]-value(k=n 恒 null),
//   并列相邻间距为零照常登记只登记不判定;
//   maxGap 注入才判 wide-gap——任一侧间距超注入
//   上限逐件点名(孤点名次不稳),未注入不判定。
// - 尾部厚度:minTailCount 注入才判 thin-tail——
//   tailCount=min(k-1,n-k) 低于注入下限逐件点名
//   (太靠边,名次结论尾部样本太薄),未注入不判定
//   不垫,tailCount 照常登记。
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
//   metric/status、坏 k、坏数值直接抛。
// - 默认关 fail-closed:enabled 默认 false,fetchAllowed
//   恒 false、passed 恒 false、断言恒抛。不真抓不碰
//   D1;delivered=false accepted=false price=null
//   chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数未独立核验,不进账。

export type SourceOrderStatisticsMetric =
  | 'latency' | 'throughput' | 'price' | 'count' | 'ratio' | 'score';
export type SourceOrderStatisticsStatus = 'active' | 'suspended' | 'withdrawn';

export interface SourceOrderStatisticsUnit {
  seriesId: string;
  sourceId: string;
  collectorId: string;
  calculatorId: string;
  methodRef?: string;
  metric: SourceOrderStatisticsMetric;
  k: number;
  values: number[];
  declaredSampleCount?: number;
  claimedValue?: number;
  claimedStatus: SourceOrderStatisticsStatus;
  subjectDigest: string;
  observedSubjectDigest: string;
  reportRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  issuedAt: string;
  expiresAt: string;
}

export interface SourceOrderStatisticsInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceOrderStatisticsUnit[];
  requiredMetrics?: readonly SourceOrderStatisticsMetric[];
  now: string;
  declaredValidTotal?: number;
  declaredSampleTotal?: number;
}

export interface SourceOrderStatisticsConfig {
  enabled?: boolean;
  minUnits?: number;
  minSamples?: number;
  mismatchTolerance?: number;
  maxGap?: number;
  minTailCount?: number;
  maxExpiredRatio?: number;
}

export type SourceOrderStatisticsVerdict =
  | 'clean' | 'compromised' | 'insufficient-data' | 'self-calculated'
  | 'no-method' | 'invalid-report' | 'too-few-samples'
  | 'endpoint-order-statistic' | 'value-mismatch' | 'wide-gap'
  | 'thin-tail' | 'suspended' | 'withdrawn' | 'metric-gap'
  | 'expired-excess' | 'total-mismatch';

export interface SourceOrderStatisticsFinding {
  seriesId: string;
  code: string;
  detail: string;
}

export interface SourceOrderStatisticsStats {
  seriesId: string;
  metric: SourceOrderStatisticsMetric;
  k: number;
  n: number;
  value: number;
  plottingPosition: number;
  below: number;
  equal: number;
  above: number;
  firstRank: number;
  lastRank: number;
  gapBelow: number | null;
  gapAbove: number | null;
  tailCount: number;
  min: number;
  max: number;
  valid: boolean;
}

export interface SourceOrderStatisticsReport {
  sourceId: string;
  verdict: SourceOrderStatisticsVerdict;
  unitCount: number;
  validCount: number;
  sampleTotal: number;
  expiredCount: number;
  expiredRatio: number | null;
  selfCalculatedCount: number;
  noMethodCount: number;
  invalidCount: number;
  tooFewCount: number;
  endpointCount: number;
  mismatchCount: number;
  wideGapCount: number;
  thinTailCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  coveredMetrics: SourceOrderStatisticsMetric[];
  missingMetrics: SourceOrderStatisticsMetric[];
  stats: SourceOrderStatisticsStats[];
  findings: SourceOrderStatisticsFinding[];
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

export function assessSourceOrderStatistics(
  input: SourceOrderStatisticsInput,
  config: SourceOrderStatisticsConfig = {},
): SourceOrderStatisticsReport {
  const now = Date.parse(input.now);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const tol = config.mismatchTolerance ?? 1e-9;
  const minSamples = config.minSamples ?? 4;
  if (!(tol >= 0) || !Number.isInteger(minSamples) || minSamples < 1) {
    throw new Error('bad config');
  }
  const findings: SourceOrderStatisticsFinding[] = [];
  const stats: SourceOrderStatisticsStats[] = [];
  const seen = new Set<string>();
  let validCount = 0;
  let sampleTotal = 0;
  let expiredCount = 0;
  let selfCalculatedCount = 0;
  let noMethodCount = 0;
  let invalidCount = 0;
  let tooFewCount = 0;
  let endpointCount = 0;
  let mismatchCount = 0;
  let wideGapCount = 0;
  let thinTailCount = 0;
  let suspendedCount = 0;
  let withdrawnCount = 0;
  let compromised = false;
  const covered = new Set<SourceOrderStatisticsMetric>();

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
    if (!Number.isInteger(u.k) || u.k < 1 || u.k > u.values.length) {
      throw new Error('bad k');
    }
    if (u.claimedValue !== undefined && !Number.isFinite(u.claimedValue)) {
      throw new Error('bad claimed value');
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
    const value = sorted[u.k - 1];
    const plottingPosition = u.k / (n + 1);
    let below = 0;
    let equal = 0;
    for (const v of u.values) {
      if (v < value) below += 1;
      else if (v === value) equal += 1;
    }
    const above = n - below - equal;
    const gapBelow = u.k === 1 ? null : value - sorted[u.k - 2];
    const gapAbove = u.k === n ? null : sorted[u.k] - value;
    const tailCount = Math.min(u.k - 1, n - u.k);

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
    if (u.k === 1 || u.k === n) {
      endpointCount += 1;
      flag(
        'endpoint-order-statistic',
        `k=${u.k} of n=${n} is sample extreme, not an interior position`,
      );
    }
    if (u.claimedValue !== undefined && relDiff(u.claimedValue, value) > tol) {
      mismatchCount += 1;
      flag(
        'value-mismatch',
        `claimed ${u.claimedValue} vs recomputed ${value} (k=${u.k} n=${n})`,
      );
    }
    if (
      config.maxGap !== undefined &&
      ((gapBelow !== null && gapBelow > config.maxGap) ||
        (gapAbove !== null && gapAbove > config.maxGap))
    ) {
      wideGapCount += 1;
      flag(
        'wide-gap',
        `gapBelow=${gapBelow} gapAbove=${gapAbove} above ${config.maxGap}`,
      );
    }
    if (
      config.minTailCount !== undefined &&
      tailCount < config.minTailCount
    ) {
      thinTailCount += 1;
      flag(
        'thin-tail',
        `tailCount ${tailCount} below ${config.minTailCount} (k=${u.k} n=${n})`,
      );
    }

    if (valid) {
      validCount += 1;
      covered.add(u.metric);
    }
    stats.push({
      seriesId: u.seriesId,
      metric: u.metric,
      k: u.k,
      n,
      value,
      plottingPosition,
      below,
      equal,
      above,
      firstRank: below + 1,
      lastRank: below + equal,
      gapBelow,
      gapAbove,
      tailCount,
      min: sorted[0],
      max: sorted[n - 1],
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

  let verdict: SourceOrderStatisticsVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (selfCalculatedCount > 0) verdict = 'self-calculated';
  else if (noMethodCount > 0) verdict = 'no-method';
  else if (invalidCount > 0) verdict = 'invalid-report';
  else if (tooFewCount > 0) verdict = 'too-few-samples';
  else if (endpointCount > 0) verdict = 'endpoint-order-statistic';
  else if (mismatchCount > 0) verdict = 'value-mismatch';
  else if (wideGapCount > 0) verdict = 'wide-gap';
  else if (thinTailCount > 0) verdict = 'thin-tail';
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
    endpointCount,
    mismatchCount,
    wideGapCount,
    thinTailCount,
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

export function assertSourceOrderStatisticsClean(
  report: SourceOrderStatisticsReport,
): void {
  if (!report.passed) {
    throw new Error(`source order statistics not clean: ${report.verdict}`);
  }
}
