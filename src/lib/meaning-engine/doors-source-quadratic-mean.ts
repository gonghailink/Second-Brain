// 意义引擎源二次均值口径 · 真接线新功能片 (liudi-new-s2w168-1225, 2026-12-25)
//
// 管"源报的一组数的二次均值(quadratic mean / RMS,平方
// 均值的平方根)算不算数":与几何/调和片分工——几何管
// 连乘平均、调和管速率倒数平均,本片管能量/幅度类量
// (误差幅度、波动、功率须用 RMS,算术平均会正负抵消
// 低估幅度)。核心防假:把算术均值/平均绝对值/中位数/
// 最大绝对值冒充 RMS、含负值却藏报符号丢失(平方抹掉
// 方向,RMS 只报幅度不报方向)、权重偷换、单件大平方
// 主导全账藏报、声称平方和/方差对不上。
// - 符号先行:values 须有限数,负值可算(平方),但含负值
//   须 claimedSignLossAcknowledged 明认符号丢失,否则判
//   sign-loss-hidden 不计有效——RMS 不冒充带方向均值。
// - 逐件重算:无权重 QM=sqrt(Σx²/n);有 weights(等长、
//   正有限)加权 QM=sqrt(Σw·x²/Σw),权重和/平方和
//   Σw·x²/加权总体方差逐件登记,且 QM²=AM²+方差恒等
//   可核。声称 claimedQuadraticMean/claimedSquareSum/
//   claimedVariance/claimedWeightSum 不符判
//   quadratic-mismatch;声称值等于算术均值/平均绝对值/
//   中位数/最大绝对值而与重算不等时 detail 点名冒充。
// - 序关系:恒 QM≥平均绝对值≥|AM|,比值 qmAmRatio=
//   QM/|AM|(AM 零恒 null)、qmAbsAmRatio=QM/平均绝对值
//   逐件登记;全等判 zero-range 不计有效(方差零,QM 只
//   等于该常数绝对值,无幅度区分信息);全零同归此判。
// - 主导账:单件平方占比 maxSquareShare=
//   max(w_i·x_i²)/Σw·x² 逐件登记(平方和零恒 null),
//   一件极端值撑起全账须露出;maxDominanceShare/
//   minQmAbsAmRatio 注入才判定,未注入不判定不垫。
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

export type SourceQuadraticMetric =
  | 'latency' | 'throughput' | 'price' | 'count' | 'ratio' | 'score';
export type SourceQuadraticStatus = 'active' | 'suspended' | 'withdrawn';

export interface SourceQuadraticUnit {
  seriesId: string;
  sourceId: string;
  collectorId: string;
  calculatorId: string;
  methodRef?: string;
  metric: SourceQuadraticMetric;
  values: number[];
  weights?: number[];
  declaredSampleCount?: number;
  claimedQuadraticMean?: number;
  claimedSquareSum?: number;
  claimedVariance?: number;
  claimedSignLossAcknowledged?: boolean;
  claimedWeightSum?: number;
  claimedStatus: SourceQuadraticStatus;
  subjectDigest: string;
  observedSubjectDigest: string;
  reportRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  issuedAt: string;
  expiresAt: string;
}

export interface SourceQuadraticInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceQuadraticUnit[];
  requiredMetrics?: readonly SourceQuadraticMetric[];
  now: string;
  declaredValidTotal?: number;
  declaredSampleTotal?: number;
}

export interface SourceQuadraticConfig {
  enabled?: boolean;
  minUnits?: number;
  minSamples?: number;
  mismatchTolerance?: number;
  maxDominanceShare?: number;
  minQmAbsAmRatio?: number;
  maxExpiredRatio?: number;
}

export type SourceQuadraticVerdict =
  | 'clean' | 'compromised' | 'insufficient-data' | 'self-calculated'
  | 'no-method' | 'invalid-report' | 'too-few-samples'
  | 'sign-loss-hidden' | 'zero-range' | 'quadratic-mismatch'
  | 'dominance-excess' | 'ratio-too-low'
  | 'suspended' | 'withdrawn' | 'metric-gap'
  | 'expired-excess' | 'total-mismatch';

export interface SourceQuadraticFinding {
  seriesId: string;
  code: string;
  detail: string;
}

export interface SourceQuadraticStats {
  seriesId: string;
  metric: SourceQuadraticMetric;
  n: number;
  weighted: boolean;
  weightSum: number;
  squareSum: number;
  quadraticMean: number;
  variance: number;
  arithmeticMean: number;
  meanAbsolute: number;
  median: number;
  min: number;
  max: number;
  negativeCount: number;
  qmAmRatio: number | null;
  qmAbsAmRatio: number | null;
  maxSquareShare: number | null;
  valid: boolean;
}

export interface SourceQuadraticReport {
  sourceId: string;
  verdict: SourceQuadraticVerdict;
  unitCount: number;
  validCount: number;
  sampleTotal: number;
  expiredCount: number;
  expiredRatio: number | null;
  selfCalculatedCount: number;
  noMethodCount: number;
  invalidCount: number;
  tooFewCount: number;
  signLossUnitCount: number;
  zeroRangeCount: number;
  mismatchCount: number;
  dominanceExcessCount: number;
  ratioTooLowCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  coveredMetrics: SourceQuadraticMetric[];
  missingMetrics: SourceQuadraticMetric[];
  stats: SourceQuadraticStats[];
  findings: SourceQuadraticFinding[];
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

export function evaluateSourceQuadraticMean(
  input: SourceQuadraticInput,
  config: SourceQuadraticConfig = {},
): SourceQuadraticReport {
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
  if (config.minQmAbsAmRatio !== undefined &&
    (!Number.isFinite(config.minQmAbsAmRatio) || config.minQmAbsAmRatio < 0))
    throw new Error('minQmAbsAmRatio 须非负有限(QM/平均绝对值恒≥1)');
  if (input.requiredMetrics !== undefined) {
    for (const m of input.requiredMetrics)
      if (!METRICS.includes(m)) throw new Error(`requiredMetrics 未知: ${m}`);
  }

  const findings: SourceQuadraticFinding[] = [];
  const stats: SourceQuadraticStats[] = [];
  const seen = new Set<string>();
  let validCount = 0, sampleTotal = 0, expiredCount = 0;
  let selfCount = 0, noMethodCount = 0, invalidCount = 0, tooFewCount = 0;
  let signLossUnitCount = 0, zeroRangeCount = 0, mismatchCount = 0;
  let dominanceExcessCount = 0, ratioTooLowCount = 0;
  let suspendedCount = 0, withdrawnCount = 0, compromisedCount = 0;
  const covered = new Set<SourceQuadraticMetric>();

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
      ['claimedQuadraticMean', u.claimedQuadraticMean],
      ['claimedSquareSum', u.claimedSquareSum],
      ['claimedVariance', u.claimedVariance],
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
    const negativeCount = u.values.filter((v) => v < 0).length;
    const terms = u.values.map((v, i) => weights[i] * v * v);
    const squareSum = terms.reduce((a, b) => a + b, 0);
    const quadraticMean = Math.sqrt(squareSum / weightSum);
    const variance = Math.max(0, squareSum / weightSum - arithmeticMean * arithmeticMean);
    const meanAbsolute =
      u.values.reduce((a, v, i) => a + weights[i] * Math.abs(v), 0) / weightSum;
    const maxSquareShare = squareSum === 0
      ? null : Math.max(...terms) / squareSum;
    const qmAmRatio = arithmeticMean !== 0
      ? quadraticMean / Math.abs(arithmeticMean) : null;
    const qmAbsAmRatio = meanAbsolute !== 0
      ? quadraticMean / meanAbsolute : null;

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
    if (negativeCount > 0 && u.claimedSignLossAcknowledged !== true) {
      signLossUnitCount += 1;
      flag('sign-loss-hidden',
        `含负值 ${negativeCount} 件未明认符号丢失,RMS 只报幅度不冒充带方向均值`);
    }
    if (max - min === 0) {
      zeroRangeCount += 1;
      flag('zero-range', '全等样本,方差为零,QM 无幅度区分信息');
    }

    const mismatches: string[] = [];
    if (u.claimedQuadraticMean !== undefined &&
      relDiff(u.claimedQuadraticMean, quadraticMean) > tol) {
      let detail =
        `声称二次均值 ${u.claimedQuadraticMean} 与重算 ${quadraticMean} 不符`;
      const c = u.claimedQuadraticMean;
      const maxAbs = Math.max(Math.abs(min), Math.abs(max));
      if (relDiff(c, arithmeticMean) <= tol)
        detail += ';声称值等于算术均值,冒充二次均值';
      else if (relDiff(c, meanAbsolute) <= tol)
        detail += ';声称值等于平均绝对值,冒充二次均值';
      else if (relDiff(c, median) <= tol)
        detail += ';声称值等于中位数,冒充二次均值';
      else if (relDiff(c, maxAbs) <= tol)
        detail += ';声称值等于最大绝对值,冒充二次均值';
      mismatches.push(detail);
    }
    if (u.claimedSquareSum !== undefined &&
      relDiff(u.claimedSquareSum, squareSum) > tol)
      mismatches.push(
        `声称平方和 ${u.claimedSquareSum} 与重算 ${squareSum} 不符`);
    if (u.claimedVariance !== undefined &&
      relDiff(u.claimedVariance, variance) > tol)
      mismatches.push(
        `声称方差 ${u.claimedVariance} 与重算 ${variance} 不符(QM²=AM²+方差)`);
    if (u.claimedWeightSum !== undefined &&
      relDiff(u.claimedWeightSum, weightSum) > tol)
      mismatches.push(
        `声称权重和 ${u.claimedWeightSum} 与重算 ${weightSum} 不符`);
    if (mismatches.length) {
      mismatchCount += 1;
      for (const d of mismatches) flag('quadratic-mismatch', d);
    }
    if (config.maxDominanceShare !== undefined &&
      maxSquareShare !== null &&
      maxSquareShare > config.maxDominanceShare) {
      dominanceExcessCount += 1;
      flag('dominance-excess',
        `单件平方占比 ${maxSquareShare} 超上限 ${config.maxDominanceShare},极端值平方主导全账`);
    }
    if (config.minQmAbsAmRatio !== undefined && qmAbsAmRatio !== null &&
      qmAbsAmRatio < config.minQmAbsAmRatio) {
      ratioTooLowCount += 1;
      flag('ratio-too-low',
        `QM/平均绝对值 ${qmAbsAmRatio} 低于下限 ${config.minQmAbsAmRatio}`);
    }

    stats.push({
      seriesId, metric: u.metric, n,
      weighted: u.weights !== undefined,
      weightSum, squareSum, quadraticMean, variance,
      arithmeticMean, meanAbsolute, median, min, max,
      negativeCount, qmAmRatio, qmAbsAmRatio, maxSquareShare,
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

  let verdict: SourceQuadraticVerdict = 'clean';
  if (compromisedCount) verdict = 'compromised';
  else if (unitCount === 0 || input.requiredMetrics === undefined ||
    (config.minUnits !== undefined && unitCount < config.minUnits))
    verdict = 'insufficient-data';
  else if (selfCount) verdict = 'self-calculated';
  else if (noMethodCount) verdict = 'no-method';
  else if (invalidCount) verdict = 'invalid-report';
  else if (tooFewCount) verdict = 'too-few-samples';
  else if (signLossUnitCount) verdict = 'sign-loss-hidden';
  else if (zeroRangeCount) verdict = 'zero-range';
  else if (mismatchCount) verdict = 'quadratic-mismatch';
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
    signLossUnitCount, zeroRangeCount, mismatchCount,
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

export function assertSourceQuadraticMeanPassed(
  report: SourceQuadraticReport,
): void {
  if (!report.passed)
    throw new Error(
      `源二次均值未通过: ${report.sourceId} verdict=${report.verdict}`);
}
