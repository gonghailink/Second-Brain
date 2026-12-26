// 意义引擎源三次均值口径 · 真接线新功能片 (liudi-new-s2w169-1225, 2026-12-25)
//
// 管"源报的一组数的三次均值(cubic mean,立方均值的带符号
// 立方根 M3)算不算数":与二次/几何/调和片分工——二次管
// 能量幅度(RMS 平方抹符号)、几何管连乘、调和管速率,
// 本片管体积/三阶量与极端值权重更高一阶的平均。核心
// 防假:把算术均值/二次均值/中位数/最大绝对值冒充 M3、
// 正负立方互相抵消却藏报(立方保符号,正负件可抵消把
// M3 拉向零,幅度被藏)、权重偷换、单件大立方主导全账
// 藏报、声称立方和/三阶中心矩对不上。
// - 抵消先行:values 须有限数,正负可算(立方保符号),
//   但正负同现须 claimedCancellationAcknowledged 明认
//   抵消,否则判 cancellation-hidden 不计有效——M3 带
//   方向但不冒充幅度均值,抵消比逐件登记。
// - 逐件重算:无权重 M3=cbrt(Σx³/n);有 weights(等长、
//   正有限)加权 M3=cbrt(Σw·x³/Σw),权重和/立方和
//   Σw·x³/绝对立方和 Σw·|x³|/方差/三阶中心矩 μ3 逐件
//   登记,且 M3³=AM³+3·AM·方差+μ3 恒等可核。声称
//   claimedCubicMean/claimedCubeSum/claimedThirdMoment/
//   claimedWeightSum 不符判 cubic-mismatch;声称值等于
//   算术均值/二次均值/中位数/最大绝对值而与重算不等时
//   detail 点名冒充。声称符号与立方和符号相反亦点名。
// - 序关系:非负样本恒 M3≥M2≥AM,比值 cmQmRatio=M3/M2
//   (M2 零恒 null,带符号)、抵消比 cancellationRatio=
//   |Σw·x³|/Σw·|x³|(绝对立方和零恒 null,1=无抵消)
//   逐件登记;全等判 zero-range 不计有效(方差零,M3 只
//   等于该常数,无三阶区分信息);全零同归此判。
// - 主导账:单件绝对立方占比 maxAbsCubeShare=
//   max(w_i·|x_i³|)/Σw·|x³| 逐件登记(分母零恒 null),
//   一件极端值立方撑起全账须露出;maxDominanceShare/
//   minCancellationRatio 注入才判定,未注入不判定不垫。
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

export type SourceCubicMetric =
  | 'latency' | 'throughput' | 'price' | 'count' | 'ratio' | 'score';
export type SourceCubicStatus = 'active' | 'suspended' | 'withdrawn';

export interface SourceCubicUnit {
  seriesId: string;
  sourceId: string;
  collectorId: string;
  calculatorId: string;
  methodRef?: string;
  metric: SourceCubicMetric;
  values: number[];
  weights?: number[];
  declaredSampleCount?: number;
  claimedCubicMean?: number;
  claimedCubeSum?: number;
  claimedThirdMoment?: number;
  claimedCancellationAcknowledged?: boolean;
  claimedWeightSum?: number;
  claimedStatus: SourceCubicStatus;
  subjectDigest: string;
  observedSubjectDigest: string;
  reportRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  issuedAt: string;
  expiresAt: string;
}

export interface SourceCubicInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceCubicUnit[];
  requiredMetrics?: readonly SourceCubicMetric[];
  now: string;
  declaredValidTotal?: number;
  declaredSampleTotal?: number;
}

export interface SourceCubicConfig {
  enabled?: boolean;
  minUnits?: number;
  minSamples?: number;
  mismatchTolerance?: number;
  maxDominanceShare?: number;
  minCancellationRatio?: number;
  maxExpiredRatio?: number;
}

export type SourceCubicVerdict =
  | 'clean' | 'compromised' | 'insufficient-data' | 'self-calculated'
  | 'no-method' | 'invalid-report' | 'too-few-samples'
  | 'cancellation-hidden' | 'zero-range' | 'cubic-mismatch'
  | 'dominance-excess' | 'cancellation-excess'
  | 'suspended' | 'withdrawn' | 'metric-gap'
  | 'expired-excess' | 'total-mismatch';

export interface SourceCubicFinding {
  seriesId: string;
  code: string;
  detail: string;
}

export interface SourceCubicStats {
  seriesId: string;
  metric: SourceCubicMetric;
  n: number;
  weighted: boolean;
  weightSum: number;
  cubeSum: number;
  absCubeSum: number;
  cubicMean: number;
  quadraticMean: number;
  arithmeticMean: number;
  median: number;
  variance: number;
  thirdCentralMoment: number;
  min: number;
  max: number;
  positiveCount: number;
  negativeCount: number;
  cmQmRatio: number | null;
  cancellationRatio: number | null;
  maxAbsCubeShare: number | null;
  valid: boolean;
}

export interface SourceCubicReport {
  sourceId: string;
  verdict: SourceCubicVerdict;
  unitCount: number;
  validCount: number;
  sampleTotal: number;
  expiredCount: number;
  expiredRatio: number | null;
  selfCalculatedCount: number;
  noMethodCount: number;
  invalidCount: number;
  tooFewCount: number;
  cancellationHiddenCount: number;
  zeroRangeCount: number;
  mismatchCount: number;
  dominanceExcessCount: number;
  cancellationExcessCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  coveredMetrics: SourceCubicMetric[];
  missingMetrics: SourceCubicMetric[];
  stats: SourceCubicStats[];
  findings: SourceCubicFinding[];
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

export function evaluateSourceCubicMean(
  input: SourceCubicInput,
  config: SourceCubicConfig = {},
): SourceCubicReport {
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
    ['minCancellationRatio', config.minCancellationRatio],
    ['maxExpiredRatio', config.maxExpiredRatio],
  ] as const) {
    if (v !== undefined && (!Number.isFinite(v) || v < 0 || v > 1))
      throw new Error(`${name} 须在 0..1`);
  }
  if (input.requiredMetrics !== undefined) {
    for (const m of input.requiredMetrics)
      if (!METRICS.includes(m)) throw new Error(`requiredMetrics 未知: ${m}`);
  }

  const findings: SourceCubicFinding[] = [];
  const stats: SourceCubicStats[] = [];
  const seen = new Set<string>();
  let validCount = 0, sampleTotal = 0, expiredCount = 0;
  let selfCount = 0, noMethodCount = 0, invalidCount = 0, tooFewCount = 0;
  let cancellationHiddenCount = 0, zeroRangeCount = 0, mismatchCount = 0;
  let dominanceExcessCount = 0, cancellationExcessCount = 0;
  let suspendedCount = 0, withdrawnCount = 0, compromisedCount = 0;
  const covered = new Set<SourceCubicMetric>();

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
      ['claimedCubicMean', u.claimedCubicMean],
      ['claimedCubeSum', u.claimedCubeSum],
      ['claimedThirdMoment', u.claimedThirdMoment],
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
    const positiveCount = u.values.filter((v) => v > 0).length;
    const negativeCount = u.values.filter((v) => v < 0).length;
    const terms = u.values.map((v, i) => weights[i] * v * v * v);
    const cubeSum = terms.reduce((a, b) => a + b, 0);
    const absTerms = terms.map((t) => Math.abs(t));
    const absCubeSum = absTerms.reduce((a, b) => a + b, 0);
    const cubicMean = Math.cbrt(cubeSum / weightSum);
    const squareSum = u.values.reduce(
      (a, v, i) => a + weights[i] * v * v, 0);
    const quadraticMean = Math.sqrt(squareSum / weightSum);
    const variance = u.values.reduce(
      (a, v, i) => a + weights[i] * (v - arithmeticMean) ** 2, 0) / weightSum;
    const thirdCentralMoment = u.values.reduce(
      (a, v, i) => a + weights[i] * (v - arithmeticMean) ** 3, 0) / weightSum;
    const maxAbsCubeShare = absCubeSum === 0
      ? null : Math.max(...absTerms) / absCubeSum;
    const cancellationRatio = absCubeSum === 0
      ? null : Math.abs(cubeSum) / absCubeSum;
    const cmQmRatio = quadraticMean !== 0
      ? cubicMean / quadraticMean : null;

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
    if (positiveCount > 0 && negativeCount > 0 &&
      u.claimedCancellationAcknowledged !== true) {
      cancellationHiddenCount += 1;
      flag('cancellation-hidden',
        `正负同现(正 ${positiveCount}/负 ${negativeCount})未明认立方抵消,M3 带方向不冒充幅度均值,抵消比 ${cancellationRatio}`);
    }
    if (max - min === 0) {
      zeroRangeCount += 1;
      flag('zero-range', '全等样本,方差为零,M3 无三阶区分信息');
    }

    const mismatches: string[] = [];
    if (u.claimedCubicMean !== undefined &&
      relDiff(u.claimedCubicMean, cubicMean) > tol) {
      let detail =
        `声称三次均值 ${u.claimedCubicMean} 与重算 ${cubicMean} 不符`;
      const c = u.claimedCubicMean;
      const maxAbs = Math.max(Math.abs(min), Math.abs(max));
      if (c !== 0 && cubicMean !== 0 && Math.sign(c) !== Math.sign(cubicMean))
        detail += ';声称符号与立方和符号相反';
      else if (relDiff(c, arithmeticMean) <= tol)
        detail += ';声称值等于算术均值,冒充三次均值';
      else if (relDiff(c, quadraticMean) <= tol)
        detail += ';声称值等于二次均值,冒充三次均值';
      else if (relDiff(c, median) <= tol)
        detail += ';声称值等于中位数,冒充三次均值';
      else if (relDiff(c, maxAbs) <= tol)
        detail += ';声称值等于最大绝对值,冒充三次均值';
      mismatches.push(detail);
    }
    if (u.claimedCubeSum !== undefined &&
      relDiff(u.claimedCubeSum, cubeSum) > tol)
      mismatches.push(
        `声称立方和 ${u.claimedCubeSum} 与重算 ${cubeSum} 不符`);
    if (u.claimedThirdMoment !== undefined &&
      relDiff(u.claimedThirdMoment, thirdCentralMoment) > tol)
      mismatches.push(
        `声称三阶中心矩 ${u.claimedThirdMoment} 与重算 ${thirdCentralMoment} 不符(M3³=AM³+3·AM·方差+μ3)`);
    if (u.claimedWeightSum !== undefined &&
      relDiff(u.claimedWeightSum, weightSum) > tol)
      mismatches.push(
        `声称权重和 ${u.claimedWeightSum} 与重算 ${weightSum} 不符`);
    if (mismatches.length) {
      mismatchCount += 1;
      for (const d of mismatches) flag('cubic-mismatch', d);
    }
    if (config.maxDominanceShare !== undefined &&
      maxAbsCubeShare !== null &&
      maxAbsCubeShare > config.maxDominanceShare) {
      dominanceExcessCount += 1;
      flag('dominance-excess',
        `单件绝对立方占比 ${maxAbsCubeShare} 超上限 ${config.maxDominanceShare},极端值立方主导全账`);
    }
    if (config.minCancellationRatio !== undefined &&
      cancellationRatio !== null &&
      cancellationRatio < config.minCancellationRatio) {
      cancellationExcessCount += 1;
      flag('cancellation-excess',
        `抵消比 ${cancellationRatio} 低于下限 ${config.minCancellationRatio},正负立方抵消藏幅度`);
    }

    stats.push({
      seriesId, metric: u.metric, n,
      weighted: u.weights !== undefined,
      weightSum, cubeSum, absCubeSum, cubicMean, quadraticMean,
      arithmeticMean, median, variance, thirdCentralMoment,
      min, max, positiveCount, negativeCount,
      cmQmRatio, cancellationRatio, maxAbsCubeShare,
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

  let verdict: SourceCubicVerdict = 'clean';
  if (compromisedCount) verdict = 'compromised';
  else if (unitCount === 0 || input.requiredMetrics === undefined ||
    (config.minUnits !== undefined && unitCount < config.minUnits))
    verdict = 'insufficient-data';
  else if (selfCount) verdict = 'self-calculated';
  else if (noMethodCount) verdict = 'no-method';
  else if (invalidCount) verdict = 'invalid-report';
  else if (tooFewCount) verdict = 'too-few-samples';
  else if (cancellationHiddenCount) verdict = 'cancellation-hidden';
  else if (zeroRangeCount) verdict = 'zero-range';
  else if (mismatchCount) verdict = 'cubic-mismatch';
  else if (dominanceExcessCount) verdict = 'dominance-excess';
  else if (cancellationExcessCount) verdict = 'cancellation-excess';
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
    cancellationHiddenCount, zeroRangeCount, mismatchCount,
    dominanceExcessCount, cancellationExcessCount,
    suspendedCount, withdrawnCount,
    coveredMetrics: [...covered], missingMetrics,
    stats, findings,
    declaredValidTotalMatches, declaredSampleTotalMatches,
    fetchAllowed: false,
    passed: config.enabled === true && clean,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSourceCubicMeanPassed(
  report: SourceCubicReport,
): void {
  if (!report.passed)
    throw new Error(
      `源三次均值未通过: ${report.sourceId} verdict=${report.verdict}`);
}
