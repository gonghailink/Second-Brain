// 意义引擎源 Gini 均值口径 · 真接线新功能片
// (liudi-new-s2w176-1225, 2026-12-25)
//
// 管"源报的一组正数的 Gini 双参均值
// G_{r,s}=[Σw·x^r/Σw·x^s]^(1/(r-s))(r≠s),
// r=s 时取极限 exp(Σw·x^r·lnx/Σw·x^r) 算不算数":
// 与幂/Lehmer/Stolarsky 片分工——幂均值管单参
// M_p=G_{p,0},Lehmer 管 L_p=G_{p,p-1},本片管
// 双参 (r,s) 本身:G_{1,0}=算术、G_{0,-1}=调和、
// G_{2,1}=反调和、G_{2,0}=二次、G_{0,0}=几何,
// 两参同增 G 单调增,不许拿别的参对的均值冒充。
// 核心防假:参没注入垫默认、含非正还报、r=s
// 奇点硬套通式除零、大参贴极端藏报、单件
// 分子项主导藏报、声称分子/分母和对不上。
// - 双参先行:exponentR/exponentS 必须逐件注入,
//   缺一判 exponent-missing、G 恒 null,不垫默认。
// - 正值先行:含零或负值判 non-positive 不计
//   有效,G/几何/调和恒 null,不许剔除非正件
//   冒充全样本;全等判 zero-range。
// - 逐件重算:以对数和指数形式算分子/分母和
//   防溢出,r=s 走极限式;登记 G_{r-1,s-1}/
//   G_{r+1,s+1} 单调夹逼、算术/几何/调和/反
//   调和/二次/中位数、G/AM、G/GM 比、单件
//   分子项占比 maxNumeratorShare。
// - 声称对版:claimedGiniMean/claimedNumeratorSum/
//   claimedDenominatorSum 逐件重算,不符判
//   gini-mismatch;声称值等于算术(G_{1,0})/
//   调和(G_{0,-1})/反调和(G_{2,1})/二次
//   (G_{2,0})/几何(G_{0,0})/中位数/最大/最小
//   而与当前参对重算不等时 detail 点名冒充
//   对象与参对(参对恰为该特殊对时合法)。
// - 大参与主导:maxAbsExponent/maxDominanceShare
//   注入才判定(大参 G 贴极端须露出),未注入
//   只登记不垫门槛。
// - 其余口径同 Stolarsky 片:自算、无 methodRef、
//   量覆盖、效力/摘要/声明对账、坏形直接抛。
// - 默认关 fail-closed:enabled 默认 false,fetchAllowed
//   恒 false、passed 恒 false、断言恒抛。不真抓不碰
//   D1;delivered=false accepted=false price=null
//   chainClosed=false,真数未翻。

export type SourceGiniMetric =
  | 'latency' | 'throughput' | 'price' | 'count' | 'ratio' | 'score';
export type SourceGiniStatus = 'active' | 'suspended' | 'withdrawn';

export interface SourceGiniUnit {
  seriesId: string;
  sourceId: string;
  collectorId: string;
  calculatorId: string;
  methodRef?: string;
  metric: SourceGiniMetric;
  values: number[];
  weights?: number[];
  exponentR?: number;
  exponentS?: number;
  declaredSampleCount?: number;
  claimedGiniMean?: number;
  claimedNumeratorSum?: number;
  claimedDenominatorSum?: number;
  claimedStatus: SourceGiniStatus;
  subjectDigest: string;
  observedSubjectDigest: string;
  reportRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  issuedAt: string;
  expiresAt: string;
}

export interface SourceGiniInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceGiniUnit[];
  requiredMetrics?: readonly SourceGiniMetric[];
  now: string;
  declaredValidTotal?: number;
  declaredSampleTotal?: number;
}

export interface SourceGiniConfig {
  enabled?: boolean;
  minUnits?: number;
  mismatchTolerance?: number;
  maxAbsExponent?: number;
  maxDominanceShare?: number;
  maxExpiredRatio?: number;
}

export type SourceGiniVerdict =
  | 'clean' | 'compromised' | 'insufficient-data' | 'self-calculated'
  | 'no-method' | 'invalid-report' | 'exponent-missing' | 'non-positive'
  | 'zero-range' | 'gini-mismatch' | 'exponent-excess'
  | 'dominance-excess' | 'suspended' | 'withdrawn'
  | 'metric-gap' | 'expired-excess' | 'total-mismatch';

export interface SourceGiniFinding {
  seriesId: string;
  code: string;
  detail: string;
}

export interface SourceGiniStats {
  seriesId: string;
  metric: SourceGiniMetric;
  n: number;
  exponentR: number | null;
  exponentS: number | null;
  giniMean: number | null;
  giniPrevMean: number | null;
  giniNextMean: number | null;
  numeratorSum: number | null;
  denominatorSum: number | null;
  weightSum: number;
  arithmeticMean: number;
  geometricMean: number | null;
  harmonicMean: number | null;
  contraharmonicMean: number | null;
  quadraticMean: number;
  median: number;
  min: number;
  max: number;
  nonPositiveCount: number;
  maxNumeratorShare: number | null;
  giniAmRatio: number | null;
  giniGmRatio: number | null;
  valid: boolean;
}

export interface SourceGiniReport {
  sourceId: string;
  verdict: SourceGiniVerdict;
  unitCount: number;
  validCount: number;
  sampleTotal: number;
  expiredCount: number;
  expiredRatio: number | null;
  selfCalculatedCount: number;
  noMethodCount: number;
  invalidCount: number;
  exponentMissingCount: number;
  nonPositiveUnitCount: number;
  zeroRangeCount: number;
  mismatchCount: number;
  exponentExcessCount: number;
  dominanceExcessCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  coveredMetrics: SourceGiniMetric[];
  missingMetrics: SourceGiniMetric[];
  stats: SourceGiniStats[];
  findings: SourceGiniFinding[];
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
// ln Σ w·x^p,全正样本,对数和指数防溢出。
function logPowerSum(values: number[], weights: number[], p: number): number {
  const terms = values.map((x, i) => Math.log(weights[i]) + p * Math.log(x));
  const m = Math.max(...terms);
  return m + Math.log(terms.reduce((acc, t) => acc + Math.exp(t - m), 0));
}
// G_{r,s},全正样本;r=s 走极限式。
function giniMean(
  values: number[], weights: number[], r: number, s: number,
): number {
  if (r === s) {
    const terms = values.map(
      (x, i) => Math.log(weights[i]) + r * Math.log(x));
    const m = Math.max(...terms);
    let den = 0, num = 0;
    terms.forEach((t, i) => {
      const w = Math.exp(t - m);
      den += w;
      num += w * Math.log(values[i]);
    });
    return Math.exp(num / den);
  }
  return Math.exp(
    (logPowerSum(values, weights, r) - logPowerSum(values, weights, s)) /
      (r - s));
}

export function evaluateSourceGiniMean(
  input: SourceGiniInput,
  config: SourceGiniConfig = {},
): SourceGiniReport {
  const sourceId = reqStr(input.sourceId, 'sourceId');
  const ownerId = reqStr(input.sourceOwnerId, 'sourceOwnerId');
  const now = parseTime(input.now, 'now');
  if (!Array.isArray(input.units)) throw new Error('units 须为数组');
  const tol = config.mismatchTolerance ?? 1e-9;
  if (!Number.isFinite(tol) || tol < 0) throw new Error('mismatchTolerance 须非负有限');
  if (config.minUnits !== undefined &&
    (!Number.isInteger(config.minUnits) || config.minUnits < 0))
    throw new Error('minUnits 须非负整数');
  if (config.maxExpiredRatio !== undefined &&
    (!Number.isFinite(config.maxExpiredRatio) ||
      config.maxExpiredRatio < 0 || config.maxExpiredRatio > 1))
    throw new Error('maxExpiredRatio 须在 0..1');
  if (config.maxAbsExponent !== undefined &&
    (!Number.isFinite(config.maxAbsExponent) || config.maxAbsExponent < 0))
    throw new Error('maxAbsExponent 须非负有限');
  if (config.maxDominanceShare !== undefined &&
    (!Number.isFinite(config.maxDominanceShare) ||
      config.maxDominanceShare < 0 || config.maxDominanceShare > 1))
    throw new Error('maxDominanceShare 须在 0..1');
  if (input.requiredMetrics !== undefined) {
    for (const m of input.requiredMetrics)
      if (!METRICS.includes(m)) throw new Error(`requiredMetrics 未知: ${m}`);
  }

  const findings: SourceGiniFinding[] = [];
  const stats: SourceGiniStats[] = [];
  const seen = new Set<string>();
  let validCount = 0, sampleTotal = 0, expiredCount = 0;
  let selfCount = 0, noMethodCount = 0, invalidCount = 0;
  let exponentMissingCount = 0, nonPositiveUnitCount = 0, zeroRangeCount = 0;
  let mismatchCount = 0, exponentExcessCount = 0, dominanceExcessCount = 0;
  let suspendedCount = 0, withdrawnCount = 0, compromisedCount = 0;
  const covered = new Set<SourceGiniMetric>();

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
      throw new Error(`values 须非空数组: ${seriesId}`);
    for (const v of u.values)
      if (!Number.isFinite(v)) throw new Error(`values 坏数值: ${seriesId}`);
    const weights = u.weights ?? u.values.map(() => 1);
    if (!Array.isArray(weights) || weights.length !== u.values.length)
      throw new Error(`weights 长度须与 values 全等: ${seriesId}`);
    for (const w of weights)
      if (!Number.isFinite(w) || w <= 0)
        throw new Error(`weights 须正有限: ${seriesId}`);
    if (u.exponentR !== undefined && !Number.isFinite(u.exponentR))
      throw new Error(`exponentR 须有限: ${seriesId}`);
    if (u.exponentS !== undefined && !Number.isFinite(u.exponentS))
      throw new Error(`exponentS 须有限: ${seriesId}`);
    if (u.declaredSampleCount !== undefined &&
      u.declaredSampleCount !== u.values.length)
      throw new Error(`声明样本数不符: ${seriesId}`);
    if (!DIGEST.test(u.subjectDigest ?? '') ||
      !DIGEST.test(u.observedSubjectDigest ?? ''))
      throw new Error(`digest 坏形: ${seriesId}`);
    const issued = parseTime(u.issuedAt, 'issuedAt');
    if (issued > now) throw new Error(`issuedAt 未来: ${seriesId}`);
    const expires = parseTime(u.expiresAt, 'expiresAt');
    for (const [name, v] of [
      ['claimedGiniMean', u.claimedGiniMean],
      ['claimedNumeratorSum', u.claimedNumeratorSum],
      ['claimedDenominatorSum', u.claimedDenominatorSum],
    ] as const) {
      if (v !== undefined && !Number.isFinite(v))
        throw new Error(`${name} 须有限: ${seriesId}`);
    }

    const n = u.values.length;
    sampleTotal += n;
    const r = u.exponentR ?? null;
    const s = u.exponentS ?? null;
    const weightSum = weights.reduce((a, b) => a + b, 0);
    const arithmeticMean =
      u.values.reduce((acc, x, i) => acc + weights[i] * x, 0) / weightSum;
    const quadraticMean = Math.sqrt(
      u.values.reduce((acc, x, i) => acc + weights[i] * x * x, 0) / weightSum);
    const sorted = [...u.values].sort((a, b) => a - b);
    const median = n % 2 === 1
      ? sorted[(n - 1) / 2]
      : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
    const min = sorted[0];
    const max = sorted[n - 1];
    const nonPositiveCount = u.values.filter((v) => v <= 0).length;
    const allPositive = nonPositiveCount === 0;

    let gini: number | null = null;
    let giniPrev: number | null = null;
    let giniNext: number | null = null;
    let numeratorSum: number | null = null;
    let denominatorSum: number | null = null;
    let geometricMean: number | null = null;
    let harmonicMean: number | null = null;
    let contraharmonicMean: number | null = null;
    let maxNumeratorShare: number | null = null;
    if (allPositive) {
      geometricMean = giniMean(u.values, weights, 0, 0);
      harmonicMean = giniMean(u.values, weights, 0, -1);
      contraharmonicMean = giniMean(u.values, weights, 2, 1);
      if (r !== null && s !== null) {
        gini = giniMean(u.values, weights, r, s);
        giniPrev = giniMean(u.values, weights, r - 1, s - 1);
        giniNext = giniMean(u.values, weights, r + 1, s + 1);
        const logNum = logPowerSum(u.values, weights, r);
        numeratorSum = Math.exp(logNum);
        denominatorSum = Math.exp(logPowerSum(u.values, weights, s));
        maxNumeratorShare = Math.max(...u.values.map((x, i) =>
          Math.exp(Math.log(weights[i]) + r * Math.log(x) - logNum)));
      }
    }
    const giniAmRatio =
      gini !== null && arithmeticMean !== 0 ? gini / arithmeticMean : null;
    const giniGmRatio =
      gini !== null && geometricMean !== null && geometricMean !== 0
        ? gini / geometricMean : null;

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
    if (r === null || s === null) {
      exponentMissingCount += 1;
      flag('exponent-missing',
        `双参未齐(r=${r},s=${s}),不垫默认参对,G 无定义`);
    }
    if (!allPositive) {
      nonPositiveUnitCount += 1;
      flag('non-positive',
        `含非正值 ${nonPositiveCount} 件,Gini 均值无定义,不许剔除后冒充全样本`);
    } else if (min === max) {
      zeroRangeCount += 1;
      flag('zero-range', '全等样本,G 等于该值,各参对均值重合无区分信息');
    }

    const mismatches: string[] = [];
    if (u.claimedGiniMean !== undefined) {
      if (gini === null) {
        mismatches.push(r === null || s === null
          ? `声称 Gini 均值 ${u.claimedGiniMean} 但双参未齐,G 无定义`
          : `声称 Gini 均值 ${u.claimedGiniMean} 但样本含非正值,G 无定义`);
      } else if (relDiff(u.claimedGiniMean, gini) > tol) {
        let detail =
          `声称 Gini 均值 ${u.claimedGiniMean} 与重算 G_{${r},${s}} ${gini} 不符`;
        const c = u.claimedGiniMean;
        const named: Array<[number | null, string]> = [
          [arithmeticMean, '算术均值(G_{1,0})'],
          [harmonicMean, '调和均值(G_{0,-1})'],
          [contraharmonicMean, '反调和均值(G_{2,1})'],
          [quadraticMean, '二次均值(G_{2,0})'],
          [geometricMean, '几何均值(G_{0,0})'],
          [median, '中位数'],
          [max, '最大值'],
          [min, '最小值'],
        ];
        for (const [v, word] of named) {
          if (v !== null && relDiff(c, v) <= tol) {
            detail += `;声称值等于${word},冒充 G_{${r},${s}}`;
            break;
          }
        }
        mismatches.push(detail);
      }
    }
    if (u.claimedNumeratorSum !== undefined) {
      if (numeratorSum === null)
        mismatches.push('声称分子和但 G 无定义,分子和无定义');
      else if (relDiff(u.claimedNumeratorSum, numeratorSum) > tol)
        mismatches.push(
          `声称分子和 ${u.claimedNumeratorSum} 与重算 ${numeratorSum} 不符`);
    }
    if (u.claimedDenominatorSum !== undefined) {
      if (denominatorSum === null)
        mismatches.push('声称分母和但 G 无定义,分母和无定义');
      else if (relDiff(u.claimedDenominatorSum, denominatorSum) > tol)
        mismatches.push(
          `声称分母和 ${u.claimedDenominatorSum} 与重算 ${denominatorSum} 不符`);
    }
    if (mismatches.length) {
      mismatchCount += 1;
      for (const d of mismatches) flag('gini-mismatch', d);
    }
    if (config.maxAbsExponent !== undefined && r !== null && s !== null &&
      Math.max(Math.abs(r), Math.abs(s)) > config.maxAbsExponent) {
      exponentExcessCount += 1;
      flag('exponent-excess',
        `|参| 最大 ${Math.max(Math.abs(r), Math.abs(s))} 超上限 ` +
        `${config.maxAbsExponent},大参 G 贴极端须露出`);
    }
    if (config.maxDominanceShare !== undefined &&
      maxNumeratorShare !== null &&
      maxNumeratorShare > config.maxDominanceShare) {
      dominanceExcessCount += 1;
      flag('dominance-excess',
        `单件分子项占比 ${maxNumeratorShare} 超上限 ${config.maxDominanceShare}`);
    }

    stats.push({
      seriesId, metric: u.metric, n, exponentR: r, exponentS: s,
      giniMean: gini, giniPrevMean: giniPrev, giniNextMean: giniNext,
      numeratorSum, denominatorSum, weightSum,
      arithmeticMean, geometricMean, harmonicMean, contraharmonicMean,
      quadraticMean, median, min, max,
      nonPositiveCount, maxNumeratorShare, giniAmRatio, giniGmRatio,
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

  let verdict: SourceGiniVerdict = 'clean';
  if (compromisedCount) verdict = 'compromised';
  else if (unitCount === 0 || input.requiredMetrics === undefined ||
    (config.minUnits !== undefined && unitCount < config.minUnits))
    verdict = 'insufficient-data';
  else if (selfCount) verdict = 'self-calculated';
  else if (noMethodCount) verdict = 'no-method';
  else if (invalidCount) verdict = 'invalid-report';
  else if (exponentMissingCount) verdict = 'exponent-missing';
  else if (nonPositiveUnitCount) verdict = 'non-positive';
  else if (zeroRangeCount) verdict = 'zero-range';
  else if (mismatchCount) verdict = 'gini-mismatch';
  else if (exponentExcessCount) verdict = 'exponent-excess';
  else if (dominanceExcessCount) verdict = 'dominance-excess';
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
    invalidCount, exponentMissingCount, nonPositiveUnitCount, zeroRangeCount,
    mismatchCount, exponentExcessCount, dominanceExcessCount,
    suspendedCount, withdrawnCount,
    coveredMetrics: [...covered], missingMetrics,
    stats, findings,
    declaredValidTotalMatches, declaredSampleTotalMatches,
    fetchAllowed: false,
    passed: config.enabled === true && clean,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSourceGiniMeanPassed(report: SourceGiniReport): void {
  if (!report.passed)
    throw new Error(
      `源 Gini 均值未通过: ${report.sourceId} verdict=${report.verdict}`);
}
