// 意义引擎源几何均值口径 · 真接线新功能片 (liudi-new-s2w167-1225, 2026-12-25)
//
// 管"源报的一组正数的几何均值(geometric mean,对数均值
// 的指数)算不算数":与调和片分工——调和管速率倒数平均,
// 本片管增长因子/比率连乘的平均(复合增长、平均倍率须用
// 几何,算术平均会高估)。核心防假:把算术均值/调和均值/
// 中位数冒充几何均值、零或负值混入还报几何(对数无定义)、
// 权重偷换、单件极端对数主导全账藏报、声称对数和对不上。
// - 正值先行:values 须有限数;含零或负值判
//   non-positive 不计有效,几何/调和恒 null 不垫数——
//   零与负值对数无定义,不许剔掉非正件再报几何冒充全样本。
// - 逐件重算:无权重 GM=exp(Σlnx/n);有 weights(与
//   values 等长、正有限)加权 GM=exp(Σw·lnx/Σw),权重和/
//   对数和 Σw·lnx 逐件登记。声称 claimedGeometricMean/
//   claimedLogSum/claimedWeightSum 与重算不符
//   判 geometric-mismatch;声称值等于算术均值/调和
//   均值/中位数而与重算几何不等时 detail 点名冒充。
// - 序关系:正数恒 HM≤GM≤AM,比值 gmAmRatio=GM/AM、
//   gmHmRatio=GM/HM 逐件登记;全等判 zero-range 不
//   计有效(三均值重合,几何无区分信息)。
// - 主导账:单件绝对对数占比 maxAbsLogShare=
//   max|w_i·lnx_i|/Σ|w·lnx| 逐件登记(分母零恒 null),
//   极端倍率一件撑起全账须露出;maxDominanceShare/
//   minGmAmRatio 注入才判定,未注入不判定不垫。
// - 样本先行:低于 minSamples(可配,默认 4)判
//   too-few-samples;空 values、声明样本数不符、
//   weights 长度不符/非正直接抛。
// - 独立与方法:calculator 与 sourceOwner/collector
//   同体判 self-calculated;须 methodRef。
// - 量覆盖:requiredMetrics 未注入 insufficient-data;
//   有效件 metric 并集缺一逐类点名 metric-gap。
// - 效力:expired 不计有效,过期占比分母零恒 null,超
//   maxExpiredRatio 注入才判;suspended/withdrawn 须
//   依据指针;active 须 reportRef。摘要 64 位十六进制,
//   不符 compromised 优先一切。声明对账注入逐数对版,
//   未注入恒 null。issuedAt 未来、异源、重复、未知
//   metric/status、坏数值直接抛。
// - 默认关 fail-closed:enabled 默认 false,fetchAllowed
//   恒 false、passed 恒 false、断言恒抛。不真抓不碰
//   D1;delivered=false accepted=false price=null
//   chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数未独立核验,不进账。

export type SourceGeometricMetric =
  | 'latency' | 'throughput' | 'price' | 'count' | 'ratio' | 'score';
export type SourceGeometricStatus = 'active' | 'suspended' | 'withdrawn';

export interface SourceGeometricUnit {
  seriesId: string;
  sourceId: string;
  collectorId: string;
  calculatorId: string;
  methodRef?: string;
  metric: SourceGeometricMetric;
  values: number[];
  weights?: number[];
  declaredSampleCount?: number;
  claimedGeometricMean?: number;
  claimedLogSum?: number;
  claimedWeightSum?: number;
  claimedStatus: SourceGeometricStatus;
  subjectDigest: string;
  observedSubjectDigest: string;
  reportRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  issuedAt: string;
  expiresAt: string;
}

export interface SourceGeometricInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceGeometricUnit[];
  requiredMetrics?: readonly SourceGeometricMetric[];
  now: string;
  declaredValidTotal?: number;
  declaredSampleTotal?: number;
}

export interface SourceGeometricConfig {
  enabled?: boolean;
  minUnits?: number;
  minSamples?: number;
  mismatchTolerance?: number;
  maxDominanceShare?: number;
  minGmAmRatio?: number;
  maxExpiredRatio?: number;
}

export type SourceGeometricVerdict =
  | 'clean' | 'compromised' | 'insufficient-data' | 'self-calculated'
  | 'no-method' | 'invalid-report' | 'too-few-samples'
  | 'non-positive' | 'zero-range' | 'geometric-mismatch'
  | 'dominance-excess' | 'ratio-too-low'
  | 'suspended' | 'withdrawn' | 'metric-gap'
  | 'expired-excess' | 'total-mismatch';

export interface SourceGeometricFinding {
  seriesId: string;
  code: string;
  detail: string;
}

export interface SourceGeometricStats {
  seriesId: string;
  metric: SourceGeometricMetric;
  n: number;
  weighted: boolean;
  weightSum: number;
  logSum: number | null;
  geometricMean: number | null;
  arithmeticMean: number;
  harmonicMean: number | null;
  median: number;
  min: number;
  max: number;
  nonPositiveCount: number;
  gmAmRatio: number | null;
  gmHmRatio: number | null;
  maxAbsLogShare: number | null;
  valid: boolean;
}

export interface SourceGeometricReport {
  sourceId: string;
  verdict: SourceGeometricVerdict;
  unitCount: number;
  validCount: number;
  sampleTotal: number;
  expiredCount: number;
  expiredRatio: number | null;
  selfCalculatedCount: number;
  noMethodCount: number;
  invalidCount: number;
  tooFewCount: number;
  nonPositiveUnitCount: number;
  zeroRangeCount: number;
  mismatchCount: number;
  dominanceExcessCount: number;
  ratioTooLowCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  coveredMetrics: SourceGeometricMetric[];
  missingMetrics: SourceGeometricMetric[];
  stats: SourceGeometricStats[];
  findings: SourceGeometricFinding[];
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
const STATUSES: readonly string[] = ['active', 'suspended', 'withdrawn'];
const DIGEST = /^[0-9a-f]{64}$/;

function relDiff(a: number, b: number): number {
  const denom = Math.max(Math.abs(a), Math.abs(b));
  return denom === 0 ? 0 : Math.abs(a - b) / denom;
}
function reqStr(v: unknown, name: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`${name} 必填`);
  return v;
}
function parseTime(v: string, name: string): number {
  const t = Date.parse(reqStr(v, name));
  if (Number.isNaN(t)) throw new Error(`${name} 时刻不合法`);
  return t;
}

export function evaluateSourceGeometricMean(
  input: SourceGeometricInput,
  config: SourceGeometricConfig = {},
): SourceGeometricReport {
  const sourceId = reqStr(input.sourceId, 'sourceId');
  const ownerId = reqStr(input.sourceOwnerId, 'sourceOwnerId');
  const now = parseTime(input.now, 'now');
  if (!Array.isArray(input.units)) throw new Error('units 须为数组');
  const tol = config.mismatchTolerance ?? 1e-9;
  if (!Number.isFinite(tol) || tol < 0) throw new Error('mismatchTolerance 须非负有限');
  const minSamples = config.minSamples ?? 4;
  if (!Number.isInteger(minSamples) || minSamples < 1)
    throw new Error('minSamples 须正整数');
  if (config.minUnits !== undefined &&
    (!Number.isInteger(config.minUnits) || config.minUnits < 0))
    throw new Error('minUnits 须非负整数');
  for (const [name, v] of [
    ['maxDominanceShare', config.maxDominanceShare],
    ['minGmAmRatio', config.minGmAmRatio],
    ['maxExpiredRatio', config.maxExpiredRatio],
  ] as const) {
    if (v !== undefined && (!Number.isFinite(v) || v < 0 || v > 1))
      throw new Error(`${name} 须在 0..1`);
  }
  if (input.requiredMetrics !== undefined) {
    for (const m of input.requiredMetrics)
      if (!METRICS.includes(m)) throw new Error(`requiredMetrics 未知: ${m}`);
  }

  const findings: SourceGeometricFinding[] = [];
  const stats: SourceGeometricStats[] = [];
  const seen = new Set<string>();
  let validCount = 0, sampleTotal = 0, expiredCount = 0;
  let selfCount = 0, noMethodCount = 0, invalidCount = 0, tooFewCount = 0;
  let nonPositiveUnitCount = 0, zeroRangeCount = 0, mismatchCount = 0;
  let dominanceExcessCount = 0, ratioTooLowCount = 0;
  let suspendedCount = 0, withdrawnCount = 0, compromisedCount = 0;
  const covered = new Set<SourceGeometricMetric>();

  for (const u of input.units) {
    const seriesId = reqStr(u.seriesId, 'seriesId');
    if (seen.has(seriesId)) throw new Error(`seriesId 重复: ${seriesId}`);
    seen.add(seriesId);
    if (reqStr(u.sourceId, 'unit.sourceId') !== sourceId)
      throw new Error(`异源混入: ${seriesId}`);
    reqStr(u.collectorId, 'collectorId');
    reqStr(u.calculatorId, 'calculatorId');
    if (!METRICS.includes(u.metric)) throw new Error(`metric 未知: ${seriesId}`);
    if (!STATUSES.includes(u.claimedStatus))
      throw new Error(`status 未知: ${seriesId}`);
    if (!Array.isArray(u.values) || u.values.length === 0)
      throw new Error(`values 空: ${seriesId}`);
    for (const v of u.values)
      if (!Number.isFinite(v)) throw new Error(`values 坏数值: ${seriesId}`);
    if (u.declaredSampleCount !== undefined &&
      u.declaredSampleCount !== u.values.length)
      throw new Error(`声明样本数不符: ${seriesId}`);
    if (u.weights !== undefined) {
      if (!Array.isArray(u.weights) || u.weights.length !== u.values.length)
        throw new Error(`weights 长度须与 values 等长: ${seriesId}`);
      for (const w of u.weights)
        if (!Number.isFinite(w) || w <= 0)
          throw new Error(`weights 须正有限: ${seriesId}`);
    }
    if (!DIGEST.test(u.subjectDigest ?? '') ||
      !DIGEST.test(u.observedSubjectDigest ?? ''))
      throw new Error(`digest 坏形: ${seriesId}`);
    const issued = parseTime(u.issuedAt, 'issuedAt');
    if (issued > now) throw new Error(`issuedAt 未来: ${seriesId}`);
    const expires = parseTime(u.expiresAt, 'expiresAt');
    for (const [name, v] of [
      ['claimedGeometricMean', u.claimedGeometricMean],
      ['claimedLogSum', u.claimedLogSum],
      ['claimedWeightSum', u.claimedWeightSum],
    ] as const) {
      if (v !== undefined && !Number.isFinite(v))
        throw new Error(`${name} 须有限: ${seriesId}`);
    }

    const n = u.values.length;
    sampleTotal += n;
    const sorted = [...u.values].sort((a, b) => a - b);
    const min = sorted[0];
    const max = sorted[n - 1];
    const mid = Math.floor(n / 2);
    const median = n % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    const weights = u.weights ?? u.values.map(() => 1);
    const weightSum = weights.reduce((a, b) => a + b, 0);
    const arithmeticMean =
      u.values.reduce((a, v, i) => a + weights[i] * v, 0) / weightSum;
    const nonPositiveCount = u.values.filter((v) => v <= 0).length;
    const allPositive = nonPositiveCount === 0;

    let logSum: number | null = null;
    let geometricMean: number | null = null;
    let harmonicMean: number | null = null;
    let maxAbsLogShare: number | null = null;
    if (allPositive) {
      const terms = u.values.map((v, i) => weights[i] * Math.log(v));
      logSum = terms.reduce((a, b) => a + b, 0);
      geometricMean = Math.exp(logSum / weightSum);
      const absSum = terms.reduce((a, b) => a + Math.abs(b), 0);
      maxAbsLogShare = absSum === 0
        ? null : Math.max(...terms.map(Math.abs)) / absSum;
      harmonicMean = weightSum /
        u.values.reduce((a, v, i) => a + weights[i] / v, 0);
    }
    const gmAmRatio =
      geometricMean !== null && arithmeticMean !== 0
        ? geometricMean / arithmeticMean : null;
    const gmHmRatio =
      geometricMean !== null && harmonicMean !== null && harmonicMean !== 0
        ? geometricMean / harmonicMean : null;

    let valid = true;
    const flag = (code: string, detail: string) => {
      valid = false;
      findings.push({ seriesId, code, detail });
    };

    if (u.subjectDigest !== u.observedSubjectDigest) {
      compromisedCount += 1;
      flag('compromised', '摘要不符');
    }
    if (u.calculatorId === ownerId || u.calculatorId === u.collectorId) {
      selfCount += 1; flag('self-calculated', '计算方与源主/采集方同体');
    }
    if (!u.methodRef || u.methodRef.trim() === '') {
      noMethodCount += 1; flag('no-method', '无 methodRef');
    }
    if (u.claimedStatus === 'active' &&
      (!u.reportRef || u.reportRef.trim() === '')) {
      invalidCount += 1; flag('invalid-report', 'active 无 reportRef');
    }
    if (u.claimedStatus === 'suspended') {
      suspendedCount += 1;
      if (!u.suspensionRef || u.suspensionRef.trim() === '') {
        invalidCount += 1; flag('invalid-report', 'suspended 无依据指针');
      } else flag('suspended', '暂停中不计有效');
    }
    if (u.claimedStatus === 'withdrawn') {
      withdrawnCount += 1;
      if (!u.withdrawalRef || u.withdrawalRef.trim() === '') {
        invalidCount += 1; flag('invalid-report', 'withdrawn 无依据指针');
      } else flag('withdrawn', '已撤销不计有效');
    }
    if (expires <= now) { expiredCount += 1; flag('expired', '已过期不计有效'); }
    if (n < minSamples) {
      tooFewCount += 1; flag('too-few-samples', `样本 ${n} 低于下限 ${minSamples}`);
    }
    if (!allPositive) {
      nonPositiveUnitCount += 1;
      flag('non-positive',
        `含非正值 ${nonPositiveCount} 件,几何无定义,不许剔除后冒充全样本`);
    } else if (max - min === 0) {
      zeroRangeCount += 1;
      flag('zero-range', '全等样本,三均值重合,几何无区分信息');
    }

    const mismatches: string[] = [];
    if (u.claimedGeometricMean !== undefined) {
      if (geometricMean === null) {
        mismatches.push(
          `声称几何均值 ${u.claimedGeometricMean} 但样本含非正值,几何无定义`);
      } else if (relDiff(u.claimedGeometricMean, geometricMean) > tol) {
        let detail =
          `声称几何均值 ${u.claimedGeometricMean} 与重算 ${geometricMean} 不符`;
        const c = u.claimedGeometricMean;
        if (relDiff(c, arithmeticMean) <= tol)
          detail += ';声称值等于算术均值,冒充几何均值';
        else if (harmonicMean !== null && relDiff(c, harmonicMean) <= tol)
          detail += ';声称值等于调和均值,冒充几何均值';
        else if (relDiff(c, median) <= tol)
          detail += ';声称值等于中位数,冒充几何均值';
        mismatches.push(detail);
      }
    }
    if (u.claimedLogSum !== undefined) {
      if (logSum === null)
        mismatches.push('声称对数和但样本含非正值,对数和无定义');
      else if (relDiff(u.claimedLogSum, logSum) > tol)
        mismatches.push(
          `声称对数和 ${u.claimedLogSum} 与重算 ${logSum} 不符`);
    }
    if (u.claimedWeightSum !== undefined &&
      relDiff(u.claimedWeightSum, weightSum) > tol)
      mismatches.push(
        `声称权重和 ${u.claimedWeightSum} 与重算 ${weightSum} 不符`);
    if (mismatches.length) {
      mismatchCount += 1;
      for (const d of mismatches) flag('geometric-mismatch', d);
    }
    if (config.maxDominanceShare !== undefined &&
      maxAbsLogShare !== null &&
      maxAbsLogShare > config.maxDominanceShare) {
      dominanceExcessCount += 1;
      flag('dominance-excess',
        `单件绝对对数占比 ${maxAbsLogShare} 超上限 ${config.maxDominanceShare},极端倍率主导全账`);
    }
    if (config.minGmAmRatio !== undefined && gmAmRatio !== null &&
      gmAmRatio < config.minGmAmRatio) {
      ratioTooLowCount += 1;
      flag('ratio-too-low',
        `GM/AM ${gmAmRatio} 低于下限 ${config.minGmAmRatio}`);
    }

    stats.push({
      seriesId, metric: u.metric, n,
      weighted: u.weights !== undefined,
      weightSum, logSum, geometricMean,
      arithmeticMean, harmonicMean, median, min, max,
      nonPositiveCount, gmAmRatio, gmHmRatio, maxAbsLogShare,
      valid,
    });
    if (valid) { validCount += 1; covered.add(u.metric); }
  }

  const unitCount = input.units.length;
  const expiredRatio = unitCount > 0 ? expiredCount / unitCount : null;
  const missingMetrics = (input.requiredMetrics ?? []).filter(
    (m) => !covered.has(m));
  const declaredValidTotalMatches =
    input.declaredValidTotal === undefined
      ? null : input.declaredValidTotal === validCount;
  const declaredSampleTotalMatches =
    input.declaredSampleTotal === undefined
      ? null : input.declaredSampleTotal === sampleTotal;

  let verdict: SourceGeometricVerdict = 'clean';
  if (compromisedCount) verdict = 'compromised';
  else if (unitCount === 0 || input.requiredMetrics === undefined ||
    (config.minUnits !== undefined && unitCount < config.minUnits))
    verdict = 'insufficient-data';
  else if (selfCount) verdict = 'self-calculated';
  else if (noMethodCount) verdict = 'no-method';
  else if (invalidCount) verdict = 'invalid-report';
  else if (tooFewCount) verdict = 'too-few-samples';
  else if (nonPositiveUnitCount) verdict = 'non-positive';
  else if (zeroRangeCount) verdict = 'zero-range';
  else if (mismatchCount) verdict = 'geometric-mismatch';
  else if (dominanceExcessCount) verdict = 'dominance-excess';
  else if (ratioTooLowCount) verdict = 'ratio-too-low';
  else if (suspendedCount) verdict = 'suspended';
  else if (withdrawnCount) verdict = 'withdrawn';
  else if (missingMetrics.length) verdict = 'metric-gap';
  else if (config.maxExpiredRatio !== undefined && expiredRatio !== null &&
    expiredRatio > config.maxExpiredRatio) verdict = 'expired-excess';
  else if (declaredValidTotalMatches === false ||
    declaredSampleTotalMatches === false) verdict = 'total-mismatch';

  const clean = verdict === 'clean' && validCount > 0;
  return {
    sourceId, verdict, unitCount, validCount, sampleTotal,
    expiredCount, expiredRatio,
    selfCalculatedCount: selfCount, noMethodCount,
    invalidCount, tooFewCount,
    nonPositiveUnitCount, zeroRangeCount, mismatchCount,
    dominanceExcessCount, ratioTooLowCount,
    suspendedCount, withdrawnCount,
    coveredMetrics: [...covered], missingMetrics,
    stats, findings,
    declaredValidTotalMatches, declaredSampleTotalMatches,
    fetchAllowed: false,
    passed: config.enabled === true && clean,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSourceGeometricMeanPassed(
  report: SourceGeometricReport,
): void {
  if (!report.passed)
    throw new Error(
      `源几何均值未通过: ${report.sourceId} verdict=${report.verdict}`);
}
