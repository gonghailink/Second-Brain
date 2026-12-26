// 意义引擎源反调和均值口径 · 真接线新功能片 (liudi-new-s2w171-1225, 2026-12-25)
//
// 管"源报的一组正数的反调和均值(contraharmonic mean,
// Σx²/Σx)算不算数":与调和片分工——调和管速率倒数
// 平均、极小值主导,本片管平方加权平均、极大值主导
// (Lehmer 均值 L2,信号/负载幅度类量)。核心防假:把
// 算术均值/二次均值/最大值/中位数冒充反调和、零或负
// 值混入还报、权重偷换、单个极大值平方主导全账藏报、
// 声称平方和对不上。
// - 正值先行:含零或负值判 non-positive 不计有效,反
//   调和/几何恒 null 不垫数,不许剔除非正件冒充全样本。
// - 逐件重算:无权重 CHM=Σx²/Σx;有 weights 加权
//   CHM=Σw·x²/Σw·x,平方和/加权和/权重和逐件登记,
//   恒等式 CHM=AM+方差/AM 可核。声称不符判
//   contraharmonic-mismatch;声称值等于算术/二次/最大/
//   中位数而与重算不等时 detail 点名冒充。
// - 序关系:正数恒 CHM≥AM,比值 cchmAmRatio 逐件登记;
//   全等判 zero-range(三均值重合无区分信息)。
// - 主导账:单件平方占比 maxSquareShare 逐件登记,极大
//   值一件撑起全账须露出;maxDominanceShare/
//   maxCchmAmRatio 注入才判定,未注入不判定不垫。
// - 其余口径同调和片:样本下限、自算、无 methodRef、
//   量覆盖、效力/摘要/声明对账、坏形直接抛。
// - 默认关 fail-closed:enabled 默认 false,fetchAllowed
//   恒 false、passed 恒 false、断言恒抛。不真抓不碰
//   D1;delivered=false accepted=false price=null
//   chainClosed=false,真数未翻。

export type SourceContraharmonicMetric =
  | 'latency' | 'throughput' | 'price' | 'count' | 'ratio' | 'score';
export type SourceContraharmonicStatus = 'active' | 'suspended' | 'withdrawn';

export interface SourceContraharmonicUnit {
  seriesId: string;
  sourceId: string;
  collectorId: string;
  calculatorId: string;
  methodRef?: string;
  metric: SourceContraharmonicMetric;
  values: number[];
  weights?: number[];
  declaredSampleCount?: number;
  claimedContraharmonicMean?: number;
  claimedSquareSum?: number;
  claimedWeightedSum?: number;
  claimedWeightSum?: number;
  claimedStatus: SourceContraharmonicStatus;
  subjectDigest: string;
  observedSubjectDigest: string;
  reportRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  issuedAt: string;
  expiresAt: string;
}

export interface SourceContraharmonicInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceContraharmonicUnit[];
  requiredMetrics?: readonly SourceContraharmonicMetric[];
  now: string;
  declaredValidTotal?: number;
  declaredSampleTotal?: number;
}

export interface SourceContraharmonicConfig {
  enabled?: boolean;
  minUnits?: number;
  minSamples?: number;
  mismatchTolerance?: number;
  maxDominanceShare?: number;
  maxChmAmRatio?: number;
  maxExpiredRatio?: number;
}

export type SourceContraharmonicVerdict =
  | 'clean' | 'compromised' | 'insufficient-data' | 'self-calculated'
  | 'no-method' | 'invalid-report' | 'too-few-samples'
  | 'non-positive' | 'zero-range' | 'contraharmonic-mismatch'
  | 'dominance-excess' | 'ratio-too-high'
  | 'suspended' | 'withdrawn' | 'metric-gap'
  | 'expired-excess' | 'total-mismatch';

export interface SourceContraharmonicFinding {
  seriesId: string;
  code: string;
  detail: string;
}

export interface SourceContraharmonicStats {
  seriesId: string;
  metric: SourceContraharmonicMetric;
  n: number;
  weighted: boolean;
  weightSum: number;
  squareSum: number | null;
  weightedSum: number | null;
  variance: number | null;
  quadraticMean: number | null;
  contraharmonicMean: number | null;
  arithmeticMean: number;
  geometricMean: number | null;
  median: number;
  min: number;
  max: number;
  nonPositiveCount: number;
  chmAmRatio: number | null;
  chmQmRatio: number | null;
  maxSquareShare: number | null;
  valid: boolean;
}

export interface SourceContraharmonicReport {
  sourceId: string;
  verdict: SourceContraharmonicVerdict;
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
  ratioTooHighCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  coveredMetrics: SourceContraharmonicMetric[];
  missingMetrics: SourceContraharmonicMetric[];
  stats: SourceContraharmonicStats[];
  findings: SourceContraharmonicFinding[];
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

export function evaluateSourceContraharmonicMean(
  input: SourceContraharmonicInput,
  config: SourceContraharmonicConfig = {},
): SourceContraharmonicReport {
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
    ['maxExpiredRatio', config.maxExpiredRatio],
  ] as const) {
    if (v !== undefined && (!Number.isFinite(v) || v < 0 || v > 1))
      throw new Error(`${name} 须在 0..1`);
  }
  if (config.maxChmAmRatio !== undefined &&
    (!Number.isFinite(config.maxChmAmRatio) || config.maxChmAmRatio < 1))
    throw new Error('maxChmAmRatio 须不小于 1');
  if (input.requiredMetrics !== undefined) {
    for (const m of input.requiredMetrics)
      if (!METRICS.includes(m)) throw new Error(`requiredMetrics 未知: ${m}`);
  }

  const findings: SourceContraharmonicFinding[] = [];
  const stats: SourceContraharmonicStats[] = [];
  const seen = new Set<string>();
  let validCount = 0, sampleTotal = 0, expiredCount = 0;
  let selfCount = 0, noMethodCount = 0, invalidCount = 0, tooFewCount = 0;
  let nonPositiveUnitCount = 0, zeroRangeCount = 0, mismatchCount = 0;
  let dominanceExcessCount = 0, ratioTooHighCount = 0;
  let suspendedCount = 0, withdrawnCount = 0, compromisedCount = 0;
  const covered = new Set<SourceContraharmonicMetric>();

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
      ['claimedContraharmonicMean', u.claimedContraharmonicMean],
      ['claimedSquareSum', u.claimedSquareSum],
      ['claimedWeightedSum', u.claimedWeightedSum],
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

    let squareSum: number | null = null;
    let weightedSum: number | null = null;
    let variance: number | null = null;
    let quadraticMean: number | null = null;
    let contraharmonicMean: number | null = null;
    let geometricMean: number | null = null;
    let maxSquareShare: number | null = null;
    if (allPositive) {
      const terms = u.values.map((v, i) => weights[i] * v * v);
      squareSum = terms.reduce((a, b) => a + b, 0);
      weightedSum = u.values.reduce((a, v, i) => a + weights[i] * v, 0);
      contraharmonicMean = squareSum / weightedSum;
      maxSquareShare = Math.max(...terms) / squareSum;
      quadraticMean = Math.sqrt(squareSum / weightSum);
      variance = squareSum / weightSum - arithmeticMean * arithmeticMean;
      geometricMean = Math.exp(
        u.values.reduce((a, v, i) => a + weights[i] * Math.log(v), 0) /
          weightSum);
    }
    const chmAmRatio =
      contraharmonicMean !== null && arithmeticMean !== 0
        ? contraharmonicMean / arithmeticMean : null;
    const chmQmRatio =
      contraharmonicMean !== null && quadraticMean !== null && quadraticMean !== 0
        ? contraharmonicMean / quadraticMean : null;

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
        `含非正值 ${nonPositiveCount} 件,反调和无定义,不许剔除后冒充全样本`);
    } else if (max - min === 0) {
      zeroRangeCount += 1;
      flag('zero-range', '全等样本,均值重合,反调和无区分信息');
    }

    const mismatches: string[] = [];
    if (u.claimedContraharmonicMean !== undefined) {
      if (contraharmonicMean === null) {
        mismatches.push(
          `声称反调和均值 ${u.claimedContraharmonicMean} 但样本含非正值,反调和无定义`);
      } else if (relDiff(u.claimedContraharmonicMean, contraharmonicMean) > tol) {
        let detail =
          `声称反调和均值 ${u.claimedContraharmonicMean} 与重算 ${contraharmonicMean} 不符`;
        const c = u.claimedContraharmonicMean;
        if (relDiff(c, arithmeticMean) <= tol)
          detail += ';声称值等于算术均值,冒充反调和均值';
        else if (quadraticMean !== null && relDiff(c, quadraticMean) <= tol)
          detail += ';声称值等于二次均值,冒充反调和均值';
        else if (relDiff(c, max) <= tol)
          detail += ';声称值等于最大值,冒充反调和均值';
        else if (relDiff(c, median) <= tol)
          detail += ';声称值等于中位数,冒充反调和均值';
        mismatches.push(detail);
      }
    }
    if (u.claimedSquareSum !== undefined) {
      if (squareSum === null)
        mismatches.push('声称平方和但样本含非正值,平方和口径无定义');
      else if (relDiff(u.claimedSquareSum, squareSum) > tol)
        mismatches.push(
          `声称平方和 ${u.claimedSquareSum} 与重算 ${squareSum} 不符`);
    }
    if (u.claimedWeightedSum !== undefined) {
      if (weightedSum === null)
        mismatches.push('声称加权和但样本含非正值,口径无定义');
      else if (relDiff(u.claimedWeightedSum, weightedSum) > tol)
        mismatches.push(
          `声称加权和 ${u.claimedWeightedSum} 与重算 ${weightedSum} 不符`);
    }
    if (u.claimedWeightSum !== undefined &&
      relDiff(u.claimedWeightSum, weightSum) > tol)
      mismatches.push(
        `声称权重和 ${u.claimedWeightSum} 与重算 ${weightSum} 不符`);
    if (mismatches.length) {
      mismatchCount += 1;
      for (const d of mismatches) flag('contraharmonic-mismatch', d);
    }
    if (config.maxDominanceShare !== undefined &&
      maxSquareShare !== null &&
      maxSquareShare > config.maxDominanceShare) {
      dominanceExcessCount += 1;
      flag('dominance-excess',
        `单件平方占比 ${maxSquareShare} 超上限 ${config.maxDominanceShare},极大值主导全账`);
    }
    if (config.maxChmAmRatio !== undefined && chmAmRatio !== null &&
      chmAmRatio > config.maxChmAmRatio) {
      ratioTooHighCount += 1;
      flag('ratio-too-high',
        `CHM/AM ${chmAmRatio} 超上限 ${config.maxChmAmRatio}`);
    }

    stats.push({
      seriesId, metric: u.metric, n,
      weighted: u.weights !== undefined,
      weightSum, squareSum, weightedSum, variance, quadraticMean,
      contraharmonicMean,
      arithmeticMean, geometricMean, median, min, max,
      nonPositiveCount, chmAmRatio, chmQmRatio, maxSquareShare,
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

  let verdict: SourceContraharmonicVerdict = 'clean';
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
  else if (mismatchCount) verdict = 'contraharmonic-mismatch';
  else if (dominanceExcessCount) verdict = 'dominance-excess';
  else if (ratioTooHighCount) verdict = 'ratio-too-high';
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
    dominanceExcessCount, ratioTooHighCount,
    suspendedCount, withdrawnCount,
    coveredMetrics: [...covered], missingMetrics,
    stats, findings,
    declaredValidTotalMatches, declaredSampleTotalMatches,
    fetchAllowed: false,
    passed: config.enabled === true && clean,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSourceContraharmonicMeanPassed(
  report: SourceContraharmonicReport,
): void {
  if (!report.passed)
    throw new Error(
      `源反调和均值未通过: ${report.sourceId} verdict=${report.verdict}`);
}
