// 意义引擎源 Lehmer 均值口径 · 真接线新功能片 (liudi-new-s2w172-1225, 2026-12-25)
//
// 管"源报的一组正数的 Lehmer 均值 L_p=Σx^p/Σx^(p-1)
// 算不算数":与反调和/幂均值片分工——反调和是固定
// L_2、幂均值管 M_p=(Σx^p/n)^(1/p),本片管阶 p 本身
// 的 Lehmer 家族:L_0=调和、L_1=算术、L_2=反调和,
// p→+∞ 趋最大值、p→-∞ 趋最小值,L_p 随 p 单调不减。
// 核心防假:阶没报偷换默认、把算术/调和/反调和/中位/
// 极值冒充当前阶 Lehmer、零或负值混入还报、大阶贴
// 极端冒充均值、单件分子项主导全账藏报、分子分母和
// 声称对不上。
// - 阶先行:exponent 必须逐件注入,缺失判
//   exponent-missing,L_p 恒 null,不垫默认 p=1。
// - 正值先行:含零或负值判 non-positive 不计有效,
//   Lehmer/调和/几何恒 null 不垫数,不许剔除非正件
//   冒充全样本(分母含 x^(p-1),非正件无定义)。
// - 逐件重算:无权重 L_p=Σx^p/Σx^(p-1);有 weights
//   加权 L_p=Σw·x^p/Σw·x^(p-1),分子和/分母和/权重和
//   逐件登记。声称不符判 lehmer-mismatch;声称值等于
//   算术(p=1)/调和(p=0)/反调和(p=2)/中位/最大/最小
//   而与当前阶重算不等时 detail 点名冒充对象与阶。
// - 单调与序:登记 L_(p-1)/L_(p+1) 夹逼
//   L_(p-1)≤L_p≤L_(p+1);p>1 时 L_p≥AM、p<1 时
//   L_p≤AM,比值 lehmerAmRatio 逐件登记;全等判
//   zero-range(各阶重合无区分信息)。
// - 主导与大阶:单件分子项占比 maxNumeratorShare 逐件
//   登记;maxDominanceShare/maxAbsExponent 注入才判定
//   (大阶贴极端须露出),未注入不判定不垫。
// - 其余口径同反调和片:样本下限、自算、无 methodRef、
//   量覆盖、效力/摘要/声明对账、坏形直接抛。
// - 默认关 fail-closed:enabled 默认 false,fetchAllowed
//   恒 false、passed 恒 false、断言恒抛。不真抓不碰
//   D1;delivered=false accepted=false price=null
//   chainClosed=false,真数未翻。

export type SourceLehmerMetric =
  | 'latency' | 'throughput' | 'price' | 'count' | 'ratio' | 'score';
export type SourceLehmerStatus = 'active' | 'suspended' | 'withdrawn';

export interface SourceLehmerUnit {
  seriesId: string;
  sourceId: string;
  collectorId: string;
  calculatorId: string;
  methodRef?: string;
  metric: SourceLehmerMetric;
  values: number[];
  weights?: number[];
  exponent?: number;
  declaredSampleCount?: number;
  claimedLehmerMean?: number;
  claimedNumeratorSum?: number;
  claimedDenominatorSum?: number;
  claimedWeightSum?: number;
  claimedStatus: SourceLehmerStatus;
  subjectDigest: string;
  observedSubjectDigest: string;
  reportRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  issuedAt: string;
  expiresAt: string;
}

export interface SourceLehmerInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceLehmerUnit[];
  requiredMetrics?: readonly SourceLehmerMetric[];
  now: string;
  declaredValidTotal?: number;
  declaredSampleTotal?: number;
}

export interface SourceLehmerConfig {
  enabled?: boolean;
  minUnits?: number;
  minSamples?: number;
  mismatchTolerance?: number;
  maxDominanceShare?: number;
  maxAbsExponent?: number;
  maxExpiredRatio?: number;
}

export type SourceLehmerVerdict =
  | 'clean' | 'compromised' | 'insufficient-data' | 'self-calculated'
  | 'no-method' | 'invalid-report' | 'too-few-samples'
  | 'exponent-missing' | 'non-positive' | 'zero-range'
  | 'lehmer-mismatch' | 'dominance-excess' | 'exponent-excess'
  | 'suspended' | 'withdrawn' | 'metric-gap'
  | 'expired-excess' | 'total-mismatch';

export interface SourceLehmerFinding {
  seriesId: string;
  code: string;
  detail: string;
}

export interface SourceLehmerStats {
  seriesId: string;
  metric: SourceLehmerMetric;
  n: number;
  weighted: boolean;
  exponent: number | null;
  weightSum: number;
  numeratorSum: number | null;
  denominatorSum: number | null;
  lehmerMean: number | null;
  lehmerPrev: number | null;
  lehmerNext: number | null;
  arithmeticMean: number;
  harmonicMean: number | null;
  contraharmonicMean: number | null;
  geometricMean: number | null;
  median: number;
  min: number;
  max: number;
  nonPositiveCount: number;
  lehmerAmRatio: number | null;
  lehmerMaxRatio: number | null;
  lehmerMinRatio: number | null;
  maxNumeratorShare: number | null;
  valid: boolean;
}

export interface SourceLehmerReport {
  sourceId: string;
  verdict: SourceLehmerVerdict;
  unitCount: number;
  validCount: number;
  sampleTotal: number;
  expiredCount: number;
  expiredRatio: number | null;
  selfCalculatedCount: number;
  noMethodCount: number;
  invalidCount: number;
  tooFewCount: number;
  exponentMissingCount: number;
  nonPositiveUnitCount: number;
  zeroRangeCount: number;
  mismatchCount: number;
  dominanceExcessCount: number;
  exponentExcessCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  coveredMetrics: SourceLehmerMetric[];
  missingMetrics: SourceLehmerMetric[];
  stats: SourceLehmerStats[];
  findings: SourceLehmerFinding[];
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
function lehmerAt(
  values: number[], weights: number[], p: number,
): { num: number; den: number; mean: number; maxShare: number } {
  const numTerms = values.map((v, i) => weights[i] * Math.pow(v, p));
  const num = numTerms.reduce((a, b) => a + b, 0);
  const den = values.reduce(
    (a, v, i) => a + weights[i] * Math.pow(v, p - 1), 0);
  return { num, den, mean: num / den, maxShare: Math.max(...numTerms) / num };
}

export function evaluateSourceLehmerMean(
  input: SourceLehmerInput,
  config: SourceLehmerConfig = {},
): SourceLehmerReport {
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
  if (config.maxAbsExponent !== undefined &&
    (!Number.isFinite(config.maxAbsExponent) || config.maxAbsExponent < 0))
    throw new Error('maxAbsExponent 须非负有限');
  if (input.requiredMetrics !== undefined) {
    for (const m of input.requiredMetrics)
      if (!METRICS.includes(m)) throw new Error(`requiredMetrics 未知: ${m}`);
  }

  const findings: SourceLehmerFinding[] = [];
  const stats: SourceLehmerStats[] = [];
  const seen = new Set<string>();
  let validCount = 0, sampleTotal = 0, expiredCount = 0;
  let selfCount = 0, noMethodCount = 0, invalidCount = 0, tooFewCount = 0;
  let exponentMissingCount = 0, nonPositiveUnitCount = 0, zeroRangeCount = 0;
  let mismatchCount = 0, dominanceExcessCount = 0, exponentExcessCount = 0;
  let suspendedCount = 0, withdrawnCount = 0, compromisedCount = 0;
  const covered = new Set<SourceLehmerMetric>();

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
    if (u.exponent !== undefined && !Number.isFinite(u.exponent))
      throw new Error(`exponent 须有限: ${seriesId}`);
    if (!DIGEST.test(u.subjectDigest ?? '') ||
      !DIGEST.test(u.observedSubjectDigest ?? ''))
      throw new Error(`digest 坏形: ${seriesId}`);
    const issued = parseTime(u.issuedAt, 'issuedAt');
    if (issued > now) throw new Error(`issuedAt 未来: ${seriesId}`);
    const expires = parseTime(u.expiresAt, 'expiresAt');
    for (const [name, v] of [
      ['claimedLehmerMean', u.claimedLehmerMean],
      ['claimedNumeratorSum', u.claimedNumeratorSum],
      ['claimedDenominatorSum', u.claimedDenominatorSum],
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
    const exponent = u.exponent ?? null;

    let numeratorSum: number | null = null;
    let denominatorSum: number | null = null;
    let lehmerMean: number | null = null;
    let lehmerPrev: number | null = null;
    let lehmerNext: number | null = null;
    let harmonicMean: number | null = null;
    let contraharmonicMean: number | null = null;
    let geometricMean: number | null = null;
    let maxNumeratorShare: number | null = null;
    if (allPositive) {
      harmonicMean = lehmerAt(u.values, weights, 0).mean;
      contraharmonicMean = lehmerAt(u.values, weights, 2).mean;
      geometricMean = Math.exp(
        u.values.reduce((a, v, i) => a + weights[i] * Math.log(v), 0) /
          weightSum);
      if (exponent !== null) {
        const cur = lehmerAt(u.values, weights, exponent);
        numeratorSum = cur.num;
        denominatorSum = cur.den;
        lehmerMean = cur.mean;
        maxNumeratorShare = cur.maxShare;
        lehmerPrev = lehmerAt(u.values, weights, exponent - 1).mean;
        lehmerNext = lehmerAt(u.values, weights, exponent + 1).mean;
      }
    }
    const lehmerAmRatio =
      lehmerMean !== null && arithmeticMean !== 0
        ? lehmerMean / arithmeticMean : null;
    const lehmerMaxRatio =
      lehmerMean !== null && max !== 0 ? lehmerMean / max : null;
    const lehmerMinRatio =
      lehmerMean !== null && min !== 0 ? lehmerMean / min : null;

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
    if (exponent === null) {
      exponentMissingCount += 1;
      flag('exponent-missing', '阶 exponent 未注入,不垫默认 p=1,Lehmer 恒 null');
    }
    if (!allPositive) {
      nonPositiveUnitCount += 1;
      flag('non-positive',
        `含非正值 ${nonPositiveCount} 件,Lehmer 无定义,不许剔除后冒充全样本`);
    } else if (max - min === 0) {
      zeroRangeCount += 1;
      flag('zero-range', '全等样本,各阶均值重合,Lehmer 无区分信息');
    }

    const mismatches: string[] = [];
    if (u.claimedLehmerMean !== undefined) {
      if (lehmerMean === null) {
        mismatches.push(exponent === null
          ? `声称 Lehmer 均值 ${u.claimedLehmerMean} 但阶未注入,无从对版`
          : `声称 Lehmer 均值 ${u.claimedLehmerMean} 但样本含非正值,Lehmer 无定义`);
      } else if (relDiff(u.claimedLehmerMean, lehmerMean) > tol) {
        let detail =
          `声称 L_${exponent} ${u.claimedLehmerMean} 与重算 ${lehmerMean} 不符`;
        const c = u.claimedLehmerMean;
        if (relDiff(c, arithmeticMean) <= tol)
          detail += ';声称值等于算术均值(L_1),冒充当前阶 Lehmer';
        else if (harmonicMean !== null && relDiff(c, harmonicMean) <= tol)
          detail += ';声称值等于调和均值(L_0),冒充当前阶 Lehmer';
        else if (contraharmonicMean !== null &&
          relDiff(c, contraharmonicMean) <= tol)
          detail += ';声称值等于反调和均值(L_2),冒充当前阶 Lehmer';
        else if (geometricMean !== null && relDiff(c, geometricMean) <= tol)
          detail += ';声称值等于几何均值,冒充当前阶 Lehmer';
        else if (relDiff(c, max) <= tol)
          detail += ';声称值等于最大值(p→+∞ 极限),冒充当前阶 Lehmer';
        else if (relDiff(c, min) <= tol)
          detail += ';声称值等于最小值(p→-∞ 极限),冒充当前阶 Lehmer';
        else if (relDiff(c, median) <= tol)
          detail += ';声称值等于中位数,冒充当前阶 Lehmer';
        mismatches.push(detail);
      }
    }
    if (u.claimedNumeratorSum !== undefined) {
      if (numeratorSum === null)
        mismatches.push('声称分子和但阶未注入或样本含非正值,口径无定义');
      else if (relDiff(u.claimedNumeratorSum, numeratorSum) > tol)
        mismatches.push(
          `声称分子和 ${u.claimedNumeratorSum} 与重算 ${numeratorSum} 不符`);
    }
    if (u.claimedDenominatorSum !== undefined) {
      if (denominatorSum === null)
        mismatches.push('声称分母和但阶未注入或样本含非正值,口径无定义');
      else if (relDiff(u.claimedDenominatorSum, denominatorSum) > tol)
        mismatches.push(
          `声称分母和 ${u.claimedDenominatorSum} 与重算 ${denominatorSum} 不符`);
    }
    if (u.claimedWeightSum !== undefined &&
      relDiff(u.claimedWeightSum, weightSum) > tol)
      mismatches.push(
        `声称权重和 ${u.claimedWeightSum} 与重算 ${weightSum} 不符`);
    if (mismatches.length) {
      mismatchCount += 1;
      for (const d of mismatches) flag('lehmer-mismatch', d);
    }
    if (config.maxDominanceShare !== undefined &&
      maxNumeratorShare !== null &&
      maxNumeratorShare > config.maxDominanceShare) {
      dominanceExcessCount += 1;
      flag('dominance-excess',
        `单件分子项占比 ${maxNumeratorShare} 超上限 ${config.maxDominanceShare},单件主导全账`);
    }
    if (config.maxAbsExponent !== undefined && exponent !== null &&
      Math.abs(exponent) > config.maxAbsExponent) {
      exponentExcessCount += 1;
      flag('exponent-excess',
        `|p|=${Math.abs(exponent)} 超上限 ${config.maxAbsExponent},大阶贴极端冒充均值`);
    }

    stats.push({
      seriesId, metric: u.metric, n,
      weighted: u.weights !== undefined,
      exponent, weightSum, numeratorSum, denominatorSum,
      lehmerMean, lehmerPrev, lehmerNext,
      arithmeticMean, harmonicMean, contraharmonicMean, geometricMean,
      median, min, max, nonPositiveCount,
      lehmerAmRatio, lehmerMaxRatio, lehmerMinRatio, maxNumeratorShare,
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

  let verdict: SourceLehmerVerdict = 'clean';
  if (compromisedCount) verdict = 'compromised';
  else if (unitCount === 0 || input.requiredMetrics === undefined ||
    (config.minUnits !== undefined && unitCount < config.minUnits))
    verdict = 'insufficient-data';
  else if (selfCount) verdict = 'self-calculated';
  else if (noMethodCount) verdict = 'no-method';
  else if (invalidCount) verdict = 'invalid-report';
  else if (tooFewCount) verdict = 'too-few-samples';
  else if (exponentMissingCount) verdict = 'exponent-missing';
  else if (nonPositiveUnitCount) verdict = 'non-positive';
  else if (zeroRangeCount) verdict = 'zero-range';
  else if (mismatchCount) verdict = 'lehmer-mismatch';
  else if (dominanceExcessCount) verdict = 'dominance-excess';
  else if (exponentExcessCount) verdict = 'exponent-excess';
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
    exponentMissingCount, nonPositiveUnitCount, zeroRangeCount,
    mismatchCount, dominanceExcessCount, exponentExcessCount,
    suspendedCount, withdrawnCount,
    coveredMetrics: [...covered], missingMetrics,
    stats, findings,
    declaredValidTotalMatches, declaredSampleTotalMatches,
    fetchAllowed: false,
    passed: config.enabled === true && clean,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSourceLehmerMeanPassed(
  report: SourceLehmerReport,
): void {
  if (!report.passed)
    throw new Error(
      `源 Lehmer 均值未通过: ${report.sourceId} verdict=${report.verdict}`);
}
