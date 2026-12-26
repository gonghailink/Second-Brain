// 意义引擎源幂均值口径 · 真接线新功能片 (liudi-new-s2w170-1225, 2026-12-25)
//
// 管"源报的一组数的幂均值(广义均值 M_p=(Σw·x^p/Σw)^(1/p),
// p=0 取几何极限)算不算数":与调和(p=-1)/几何(p→0)/
// 算术(p=1)/二次(p=2)/三次(p=3)各片分工——那几片各管
// 一个固定阶,本片管阶 p 本身:阶没注入拿别的阶冒充、
// p 越大越贴最大值(p→+∞ 趋 max、p→-∞ 趋 min)却报成
// 普通平均、非整数/负阶在非正值上硬算、偶阶抹符号/
// 奇阶正负抵消藏报、单件 x^p 主导全账藏报。
// - 阶先行:exponent 必须注入,缺失判 exponent-missing
//   不垫默认 p=1;非有限直接抛。p=0 是几何极限不是
//   "零次幂",按 exp(Σw·lnx/Σw) 重算并登记 logSum。
// - 定义域:p=0、非整数 p 或 p<0 时任一 x≤0 判
//   non-positive 不计有效,M_p 恒 null 不垫数,不许剔除
//   非正件冒充全样本。整数 p>0 可算负值:偶阶含负须
//   claimedSignLossAcknowledged 明认符号丢失,否则
//   sign-loss-hidden;奇阶正负同现须
//   claimedCancellationAcknowledged 明认抵消,否则
//   cancellation-hidden。抵消比逐件登记。
// - 逐件重算:权重等长正有限;powerSum=Σw·x^p(p=0 为
//   logSum=Σw·lnx)、M_p、算术/几何/调和/二次/三次/
//   中位数逐件登记。声称 claimedPowerMean/
//   claimedPowerSum/claimedWeightSum 不符判
//   power-mismatch;声称值等于别的阶均值/中位数/max/
//   min 而 p 不是该阶时 detail 点名冒充对象。
// - 单调性:全正样本恒 M_{p-1}≤M_p≤M_{p+1}(幂均值随
//   阶单调不减),lowerOrderMean/upperOrderMean 逐件
//   登记,非全正恒 null 不冒充验过。极端贴合比
//   extremeRatio:p>0 为 M_p/max、p<0 为 M_p/min、
//   p=0 恒 null,|p| 越大越贴极端须露出。
// - 主导与阶幅:单件 |x^p| 占比 maxPowerShare 逐件
//   登记(p=0/分母零恒 null);maxDominanceShare/
//   maxAbsExponent 注入才判定,未注入不判定不垫——
//   大 |p| 不是普通平均,阶幅上限不默认。
// - 样本先行:低于 minSamples(可配,默认 4)判
//   too-few-samples;全等判 zero-range;空 values、
//   声明样本数不符、weights 坏形直接抛。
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

export type SourcePowerMetric =
  | 'latency' | 'throughput' | 'price' | 'count' | 'ratio' | 'score';
export type SourcePowerStatus = 'active' | 'suspended' | 'withdrawn';

export interface SourcePowerUnit {
  seriesId: string;
  sourceId: string;
  collectorId: string;
  calculatorId: string;
  methodRef?: string;
  metric: SourcePowerMetric;
  values: number[];
  weights?: number[];
  exponent?: number;
  declaredSampleCount?: number;
  claimedPowerMean?: number;
  claimedPowerSum?: number;
  claimedSignLossAcknowledged?: boolean;
  claimedCancellationAcknowledged?: boolean;
  claimedWeightSum?: number;
  claimedStatus: SourcePowerStatus;
  subjectDigest: string;
  observedSubjectDigest: string;
  reportRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  issuedAt: string;
  expiresAt: string;
}

export interface SourcePowerInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourcePowerUnit[];
  requiredMetrics?: readonly SourcePowerMetric[];
  now: string;
  declaredValidTotal?: number;
  declaredSampleTotal?: number;
}

export interface SourcePowerConfig {
  enabled?: boolean;
  minUnits?: number;
  minSamples?: number;
  mismatchTolerance?: number;
  maxDominanceShare?: number;
  maxAbsExponent?: number;
  maxExpiredRatio?: number;
}

export type SourcePowerVerdict =
  | 'clean' | 'compromised' | 'insufficient-data' | 'self-calculated'
  | 'no-method' | 'invalid-report' | 'too-few-samples'
  | 'exponent-missing' | 'non-positive' | 'sign-loss-hidden'
  | 'cancellation-hidden' | 'zero-range' | 'power-mismatch'
  | 'dominance-excess' | 'exponent-excess'
  | 'suspended' | 'withdrawn' | 'metric-gap'
  | 'expired-excess' | 'total-mismatch';

export interface SourcePowerFinding {
  seriesId: string;
  code: string;
  detail: string;
}

export interface SourcePowerStats {
  seriesId: string;
  metric: SourcePowerMetric;
  n: number;
  weighted: boolean;
  exponent: number | null;
  weightSum: number;
  powerSum: number | null;
  powerMean: number | null;
  arithmeticMean: number;
  geometricMean: number | null;
  harmonicMean: number | null;
  quadraticMean: number;
  cubicMean: number;
  median: number;
  min: number;
  max: number;
  positiveCount: number;
  negativeCount: number;
  lowerOrderMean: number | null;
  upperOrderMean: number | null;
  extremeRatio: number | null;
  cancellationRatio: number | null;
  maxPowerShare: number | null;
  valid: boolean;
}

export interface SourcePowerReport {
  sourceId: string;
  verdict: SourcePowerVerdict;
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
  nonPositiveCount: number;
  signLossHiddenCount: number;
  cancellationHiddenCount: number;
  zeroRangeCount: number;
  mismatchCount: number;
  dominanceExcessCount: number;
  exponentExcessCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  coveredMetrics: SourcePowerMetric[];
  missingMetrics: SourcePowerMetric[];
  stats: SourcePowerStats[];
  findings: SourcePowerFinding[];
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
// 广义均值 M_q;调用方保证定义域(非整数/负/零阶须全正)。
function powerMeanOf(
  values: number[], weights: number[], weightSum: number, q: number,
): number {
  if (q === 0) {
    const logSum = values.reduce(
      (a, v, i) => a + weights[i] * Math.log(v), 0);
    return Math.exp(logSum / weightSum);
  }
  const meanPow = values.reduce(
    (a, v, i) => a + weights[i] * v ** q, 0) / weightSum;
  if (Number.isInteger(q) && q % 2 !== 0 && q > 0)
    return Math.sign(meanPow) * Math.abs(meanPow) ** (1 / q);
  return meanPow ** (1 / q);
}

export function evaluateSourcePowerMean(
  input: SourcePowerInput,
  config: SourcePowerConfig = {},
): SourcePowerReport {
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

  const findings: SourcePowerFinding[] = [];
  const stats: SourcePowerStats[] = [];
  const seen = new Set<string>();
  let validCount = 0, sampleTotal = 0, expiredCount = 0;
  let selfCount = 0, noMethodCount = 0, invalidCount = 0, tooFewCount = 0;
  let exponentMissingCount = 0, nonPositiveCount = 0;
  let signLossHiddenCount = 0, cancellationHiddenCount = 0;
  let zeroRangeCount = 0, mismatchCount = 0;
  let dominanceExcessCount = 0, exponentExcessCount = 0;
  let suspendedCount = 0, withdrawnCount = 0, compromisedCount = 0;
  const covered = new Set<SourcePowerMetric>();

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
      ['claimedPowerMean', u.claimedPowerMean],
      ['claimedPowerSum', u.claimedPowerSum],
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
    const positiveCount = u.values.filter((v) => v > 0).length;
    const negativeCount = u.values.filter((v) => v < 0).length;
    const allPositive = positiveCount === n;
    const arithmeticMean = powerMeanOf(u.values, weights, weightSum, 1);
    const geometricMean = allPositive
      ? powerMeanOf(u.values, weights, weightSum, 0) : null;
    const harmonicMean = allPositive
      ? powerMeanOf(u.values, weights, weightSum, -1) : null;
    const quadraticMean = powerMeanOf(u.values, weights, weightSum, 2);
    const cubicMean = powerMeanOf(u.values, weights, weightSum, 3);

    const p = u.exponent ?? null;
    const domainOk = p !== null &&
      (allPositive || (Number.isInteger(p) && p > 0));
    let powerSum: number | null = null;
    let powerMean: number | null = null;
    let maxPowerShare: number | null = null;
    let cancellationRatio: number | null = null;
    if (p !== null && domainOk) {
      if (p === 0) {
        powerSum = u.values.reduce(
          (a, v, i) => a + weights[i] * Math.log(v), 0);
      } else {
        const terms = u.values.map((v, i) => weights[i] * v ** p);
        powerSum = terms.reduce((a, b) => a + b, 0);
        const absTerms = terms.map((t) => Math.abs(t));
        const absSum = absTerms.reduce((a, b) => a + b, 0);
        maxPowerShare = absSum === 0
          ? null : Math.max(...absTerms) / absSum;
        cancellationRatio = absSum === 0
          ? null : Math.abs(powerSum) / absSum;
      }
      powerMean = powerMeanOf(u.values, weights, weightSum, p);
    }
    const lowerOrderMean = p !== null && allPositive
      ? powerMeanOf(u.values, weights, weightSum, p - 1) : null;
    const upperOrderMean = p !== null && allPositive
      ? powerMeanOf(u.values, weights, weightSum, p + 1) : null;
    const extremeRatio = powerMean === null || p === null || p === 0
      ? null
      : p > 0
        ? (max !== 0 ? powerMean / max : null)
        : (min !== 0 ? powerMean / min : null);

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
    if (p === null) {
      exponentMissingCount += 1;
      flag('exponent-missing', '阶 p 未注入,不垫默认 p=1,幂均值无定义');
    } else if (!domainOk) {
      nonPositiveCount += 1;
      flag('non-positive',
        `p=${p} 为零/非整数/负阶须全正,样本含非正件(正 ${positiveCount}/${n}),M_p 恒 null 不剔除冒充`);
    } else if (Number.isInteger(p) && p > 0 && p % 2 === 0 &&
      negativeCount > 0 && u.claimedSignLossAcknowledged !== true) {
      signLossHiddenCount += 1;
      flag('sign-loss-hidden',
        `偶阶 p=${p} 抹符号,含负件 ${negativeCount} 未明认符号丢失`);
    } else if (Number.isInteger(p) && p > 0 && p % 2 !== 0 &&
      positiveCount > 0 && negativeCount > 0 &&
      u.claimedCancellationAcknowledged !== true) {
      cancellationHiddenCount += 1;
      flag('cancellation-hidden',
        `奇阶 p=${p} 正负同现(正 ${positiveCount}/负 ${negativeCount})未明认抵消,抵消比 ${cancellationRatio}`);
    }
    if (max - min === 0) {
      zeroRangeCount += 1;
      flag('zero-range', '全等样本,各阶均值全等,无阶区分信息');
    }

    const mismatches: string[] = [];
    if (u.claimedPowerMean !== undefined) {
      if (powerMean === null) {
        mismatches.push(
          `声称幂均值 ${u.claimedPowerMean} 但阶缺失/定义域不合,M_p 无定义不冒充`);
      } else if (relDiff(u.claimedPowerMean, powerMean) > tol) {
        let detail =
          `声称幂均值 ${u.claimedPowerMean} 与重算 M_${p}=${powerMean} 不符`;
        const c = u.claimedPowerMean;
        const named: Array<[number, number | null, string]> = [
          [-1, harmonicMean, '调和均值(p=-1)'],
          [0, geometricMean, '几何均值(p=0 极限)'],
          [1, arithmeticMean, '算术均值(p=1)'],
          [2, quadraticMean, '二次均值(p=2)'],
          [3, cubicMean, '三次均值(p=3)'],
        ];
        const hit = named.find(([q, v]) =>
          q !== p && v !== null && relDiff(c, v) <= tol);
        if (hit) detail += `;声称值等于${hit[2]},冒充 M_${p}`;
        else if (relDiff(c, median) <= tol)
          detail += ';声称值等于中位数,冒充幂均值';
        else if (relDiff(c, max) <= tol)
          detail += ';声称值等于最大值(p→+∞ 极限),冒充有限阶幂均值';
        else if (relDiff(c, min) <= tol)
          detail += ';声称值等于最小值(p→-∞ 极限),冒充有限阶幂均值';
        mismatches.push(detail);
      }
    }
    if (u.claimedPowerSum !== undefined) {
      if (powerSum === null)
        mismatches.push(
          `声称幂和 ${u.claimedPowerSum} 但阶缺失/定义域不合,幂和无定义`);
      else if (relDiff(u.claimedPowerSum, powerSum) > tol)
        mismatches.push(
          `声称幂和 ${u.claimedPowerSum} 与重算 ${powerSum} 不符${p === 0 ? '(p=0 为 logSum)' : ''}`);
    }
    if (u.claimedWeightSum !== undefined &&
      relDiff(u.claimedWeightSum, weightSum) > tol)
      mismatches.push(
        `声称权重和 ${u.claimedWeightSum} 与重算 ${weightSum} 不符`);
    if (mismatches.length) {
      mismatchCount += 1;
      for (const d of mismatches) flag('power-mismatch', d);
    }
    if (config.maxDominanceShare !== undefined &&
      maxPowerShare !== null &&
      maxPowerShare > config.maxDominanceShare) {
      dominanceExcessCount += 1;
      flag('dominance-excess',
        `单件 |x^p| 占比 ${maxPowerShare} 超上限 ${config.maxDominanceShare},极端值主导全账`);
    }
    if (config.maxAbsExponent !== undefined && p !== null &&
      Math.abs(p) > config.maxAbsExponent) {
      exponentExcessCount += 1;
      flag('exponent-excess',
        `|p|=${Math.abs(p)} 超上限 ${config.maxAbsExponent},大阶贴极端不冒充普通平均,极端贴合比 ${extremeRatio}`);
    }

    stats.push({
      seriesId, metric: u.metric, n,
      weighted: u.weights !== undefined,
      exponent: p, weightSum, powerSum, powerMean,
      arithmeticMean, geometricMean, harmonicMean,
      quadraticMean, cubicMean, median, min, max,
      positiveCount, negativeCount,
      lowerOrderMean, upperOrderMean, extremeRatio,
      cancellationRatio, maxPowerShare,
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

  let verdict: SourcePowerVerdict = 'clean';
  if (compromisedCount) verdict = 'compromised';
  else if (unitCount === 0 || input.requiredMetrics === undefined ||
    (config.minUnits !== undefined && unitCount < config.minUnits))
    verdict = 'insufficient-data';
  else if (selfCount) verdict = 'self-calculated';
  else if (noMethodCount) verdict = 'no-method';
  else if (invalidCount) verdict = 'invalid-report';
  else if (tooFewCount) verdict = 'too-few-samples';
  else if (exponentMissingCount) verdict = 'exponent-missing';
  else if (nonPositiveCount) verdict = 'non-positive';
  else if (signLossHiddenCount) verdict = 'sign-loss-hidden';
  else if (cancellationHiddenCount) verdict = 'cancellation-hidden';
  else if (zeroRangeCount) verdict = 'zero-range';
  else if (mismatchCount) verdict = 'power-mismatch';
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
    exponentMissingCount, nonPositiveCount,
    signLossHiddenCount, cancellationHiddenCount,
    zeroRangeCount, mismatchCount,
    dominanceExcessCount, exponentExcessCount,
    suspendedCount, withdrawnCount,
    coveredMetrics: [...covered], missingMetrics,
    stats, findings,
    declaredValidTotalMatches, declaredSampleTotalMatches,
    fetchAllowed: false,
    passed: config.enabled === true && clean,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSourcePowerMeanPassed(
  report: SourcePowerReport,
): void {
  if (!report.passed)
    throw new Error(
      `源幂均值未通过: ${report.sourceId} verdict=${report.verdict}`);
}
