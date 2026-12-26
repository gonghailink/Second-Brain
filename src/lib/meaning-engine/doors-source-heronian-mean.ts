// 意义引擎源 Heronian 均值口径 · 真接线新功能片 (liudi-new-s2w177-1225, 2026-12-25)
//
// 管"源报的一组非负样本的 Heronian 均值算不算数":
// 两数时 H(a,b)=(a+√(ab)+b)/3;n 数时
// H=[2/(n(n+1))]·Σ_{i≤j}√(x_i·x_j),即全部配对
// 几何根的平均。与算术/几何片分工——算术管总和平均、
// 几何管连乘平均,本片管配对根式平均,序关系
// G≤H≤A(G 几何、A 算术),全等时三者重合;不许拿
// 算术/几何/调和/中位数/极值冒充 Heronian 均值。
// 核心防假:负值还报、单件样本冒充配对、只算相邻
// 配对漏掉跨距配对、把两数公式硬套多件样本、极端
// 值主导藏报、声称配对数/根式和对不上。
// - 非负先行:values 须至少两件,单件/空直接抛;
//   含负值判 negative 不计有效,Heronian/几何恒 null
//   不垫数,不许剔除负件冒充全样本。零在定义域内
//   (√0=0),照常计入并登记 zeroCount,几何为 0。
// - 逐件重算:pairCount=n(n+1)/2,配对根式和
//   Σ_{i≤j}√(x_i·x_j)=((Σ√x)²+Σx)/2,H=配对和/
//   pairCount;登记 Σ√x、Σx、A/G/调和(全正才有)/
//   中位数、H/A、H/G 比、最大件占比 maxValueShare。
//   全等判 zero-range(H=A=G,无区分信息)。
// - 声称对版:claimedHeronianMean/claimedPairCount/
//   claimedPairSqrtSum 逐件重算,不符判
//   heronian-mismatch;声称值等于算术/几何/调和/
//   中位数/最大/最小而与重算不等时 detail 点名冒充。
// - 主导与极差:maxDominanceShare/maxValueRatio 注入
//   才判定(单件占比过高/极差比过大须露出),未注入
//   只登记不垫门槛;小端为零时极差比恒 null 不垫。
// - 其余口径同相邻源均值片:自算、无 methodRef、量
//   覆盖、效力/摘要/声明对账、坏形直接抛。
// - 默认关 fail-closed:enabled 默认 false,fetchAllowed
//   恒 false、passed 恒 false、断言恒抛。不真抓不碰
//   D1;delivered=false accepted=false price=null
//   chainClosed=false,真数未翻。

export type SourceHeronianMetric =
  | 'latency' | 'throughput' | 'price' | 'count' | 'ratio' | 'score';
export type SourceHeronianStatus = 'active' | 'suspended' | 'withdrawn';

export interface SourceHeronianUnit {
  seriesId: string;
  sourceId: string;
  collectorId: string;
  calculatorId: string;
  methodRef?: string;
  metric: SourceHeronianMetric;
  values: number[];
  declaredSampleCount?: number;
  claimedHeronianMean?: number;
  claimedPairCount?: number;
  claimedPairSqrtSum?: number;
  claimedStatus: SourceHeronianStatus;
  subjectDigest: string;
  observedSubjectDigest: string;
  reportRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  issuedAt: string;
  expiresAt: string;
}

export interface SourceHeronianInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceHeronianUnit[];
  requiredMetrics?: readonly SourceHeronianMetric[];
  now: string;
  declaredValidTotal?: number;
  declaredSampleTotal?: number;
}

export interface SourceHeronianConfig {
  enabled?: boolean;
  minUnits?: number;
  mismatchTolerance?: number;
  maxDominanceShare?: number;
  maxValueRatio?: number;
  maxExpiredRatio?: number;
}

export type SourceHeronianVerdict =
  | 'clean' | 'compromised' | 'insufficient-data' | 'self-calculated'
  | 'no-method' | 'invalid-report' | 'negative' | 'zero-range'
  | 'heronian-mismatch' | 'dominance-excess' | 'ratio-excess'
  | 'suspended' | 'withdrawn' | 'metric-gap' | 'expired-excess'
  | 'total-mismatch';

export interface SourceHeronianFinding {
  seriesId: string;
  code: string;
  detail: string;
}

export interface SourceHeronianStats {
  seriesId: string;
  metric: SourceHeronianMetric;
  n: number;
  pairCount: number;
  min: number;
  max: number;
  valueRatio: number | null;
  heronianMean: number | null;
  pairSqrtSum: number | null;
  sqrtSum: number | null;
  sum: number;
  arithmeticMean: number;
  geometricMean: number | null;
  harmonicMean: number | null;
  median: number;
  negativeCount: number;
  zeroCount: number;
  heronianAmRatio: number | null;
  heronianGmRatio: number | null;
  maxValueShare: number | null;
  valid: boolean;
}

export interface SourceHeronianReport {
  sourceId: string;
  verdict: SourceHeronianVerdict;
  unitCount: number;
  validCount: number;
  sampleTotal: number;
  expiredCount: number;
  expiredRatio: number | null;
  selfCalculatedCount: number;
  noMethodCount: number;
  invalidCount: number;
  negativeUnitCount: number;
  zeroRangeCount: number;
  mismatchCount: number;
  dominanceExcessCount: number;
  ratioExcessCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  coveredMetrics: SourceHeronianMetric[];
  missingMetrics: SourceHeronianMetric[];
  stats: SourceHeronianStats[];
  findings: SourceHeronianFinding[];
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

export function evaluateSourceHeronianMean(
  input: SourceHeronianInput,
  config: SourceHeronianConfig = {},
): SourceHeronianReport {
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
  if (config.maxDominanceShare !== undefined &&
    (!Number.isFinite(config.maxDominanceShare) ||
      config.maxDominanceShare <= 0 || config.maxDominanceShare > 1))
    throw new Error('maxDominanceShare 须在 (0,1]');
  if (config.maxValueRatio !== undefined &&
    (!Number.isFinite(config.maxValueRatio) || config.maxValueRatio < 1))
    throw new Error('maxValueRatio 须不小于 1');
  if (input.requiredMetrics !== undefined) {
    for (const m of input.requiredMetrics)
      if (!METRICS.includes(m)) throw new Error(`requiredMetrics 未知: ${m}`);
  }

  const findings: SourceHeronianFinding[] = [];
  const stats: SourceHeronianStats[] = [];
  const seen = new Set<string>();
  let validCount = 0, sampleTotal = 0, expiredCount = 0;
  let selfCount = 0, noMethodCount = 0, invalidCount = 0;
  let negativeUnitCount = 0, zeroRangeCount = 0;
  let mismatchCount = 0, dominanceExcessCount = 0, ratioExcessCount = 0;
  let suspendedCount = 0, withdrawnCount = 0, compromisedCount = 0;
  const covered = new Set<SourceHeronianMetric>();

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
    if (!Array.isArray(u.values) || u.values.length < 2)
      throw new Error(`values 须至少两件: ${seriesId}`);
    for (const v of u.values)
      if (!Number.isFinite(v)) throw new Error(`values 坏数值: ${seriesId}`);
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
      ['claimedHeronianMean', u.claimedHeronianMean],
      ['claimedPairCount', u.claimedPairCount],
      ['claimedPairSqrtSum', u.claimedPairSqrtSum],
    ] as const) {
      if (v !== undefined && !Number.isFinite(v))
        throw new Error(`${name} 须有限: ${seriesId}`);
    }

    const n = u.values.length;
    sampleTotal += n;
    const pairCount = (n * (n + 1)) / 2;
    const sorted = [...u.values].sort((a, b) => a - b);
    const min = sorted[0];
    const max = sorted[n - 1];
    const sum = u.values.reduce((a, b) => a + b, 0);
    const arithmeticMean = sum / n;
    const median = n % 2 === 1
      ? sorted[(n - 1) / 2]
      : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
    const negativeCount = u.values.filter((v) => v < 0).length;
    const zeroCount = u.values.filter((v) => v === 0).length;
    const nonNegative = negativeCount === 0;
    const valueRatio = min > 0 ? max / min : null;
    const maxValueShare = sum > 0 ? max / sum : null;

    let heronianMean: number | null = null;
    let pairSqrtSum: number | null = null;
    let sqrtSum: number | null = null;
    let geometricMean: number | null = null;
    let harmonicMean: number | null = null;
    if (nonNegative) {
      sqrtSum = u.values.reduce((a, v) => a + Math.sqrt(v), 0);
      // Σ_{i≤j}√(x_i·x_j) = ((Σ√x)² + Σx)/2,跨距配对全含。
      pairSqrtSum = (sqrtSum * sqrtSum + sum) / 2;
      heronianMean = pairSqrtSum / pairCount;
      geometricMean = zeroCount > 0
        ? 0
        : Math.exp(u.values.reduce((a, v) => a + Math.log(v), 0) / n);
      harmonicMean = zeroCount > 0
        ? null
        : n / u.values.reduce((a, v) => a + 1 / v, 0);
    }
    const heronianAmRatio =
      heronianMean !== null && arithmeticMean !== 0
        ? heronianMean / arithmeticMean : null;
    const heronianGmRatio =
      heronianMean !== null && geometricMean !== null && geometricMean !== 0
        ? heronianMean / geometricMean : null;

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
    if (!nonNegative) {
      negativeUnitCount += 1;
      flag('negative',
        `含负值 ${negativeCount} 件,Heronian 均值无定义,不许剔除后冒充`);
    } else if (min === max) {
      zeroRangeCount += 1;
      flag('zero-range', '全件相等,H=A=G,各均值重合无区分信息');
    }

    const mismatches: string[] = [];
    if (u.claimedHeronianMean !== undefined) {
      if (heronianMean === null) {
        mismatches.push(
          `声称 Heronian 均值 ${u.claimedHeronianMean} 但样本含负值,Heronian 均值无定义`);
      } else if (relDiff(u.claimedHeronianMean, heronianMean) > tol) {
        let detail =
          `声称 Heronian 均值 ${u.claimedHeronianMean} 与重算 ${heronianMean} 不符`;
        const c = u.claimedHeronianMean;
        if (relDiff(c, arithmeticMean) <= tol)
          detail += ';声称值等于算术均值,冒充 Heronian 均值';
        else if (geometricMean !== null && relDiff(c, geometricMean) <= tol)
          detail += ';声称值等于几何均值,冒充 Heronian 均值';
        else if (harmonicMean !== null && relDiff(c, harmonicMean) <= tol)
          detail += ';声称值等于调和均值,冒充 Heronian 均值';
        else if (relDiff(c, median) <= tol)
          detail += ';声称值等于中位数,冒充 Heronian 均值';
        else if (relDiff(c, max) <= tol)
          detail += ';声称值等于最大值,冒充 Heronian 均值';
        else if (relDiff(c, min) <= tol)
          detail += ';声称值等于最小值,冒充 Heronian 均值';
        mismatches.push(detail);
      }
    }
    if (u.claimedPairCount !== undefined &&
      u.claimedPairCount !== pairCount)
      mismatches.push(
        `声称配对数 ${u.claimedPairCount} 与重算 ${pairCount} 不符,配对须含全部 i≤j`);
    if (u.claimedPairSqrtSum !== undefined) {
      if (pairSqrtSum === null)
        mismatches.push('声称配对根式和但样本含负值,配对根式和无定义');
      else if (relDiff(u.claimedPairSqrtSum, pairSqrtSum) > tol)
        mismatches.push(
          `声称配对根式和 ${u.claimedPairSqrtSum} 与重算 ${pairSqrtSum} 不符`);
    }
    if (mismatches.length) {
      mismatchCount += 1;
      for (const d of mismatches) flag('heronian-mismatch', d);
    }
    if (config.maxDominanceShare !== undefined && maxValueShare !== null &&
      maxValueShare > config.maxDominanceShare) {
      dominanceExcessCount += 1;
      flag('dominance-excess',
        `最大件占比 ${maxValueShare} 超上限 ${config.maxDominanceShare},极端值主导须露出`);
    }
    if (config.maxValueRatio !== undefined && valueRatio !== null &&
      valueRatio > config.maxValueRatio) {
      ratioExcessCount += 1;
      flag('ratio-excess',
        `极差比 ${valueRatio} 超上限 ${config.maxValueRatio} 须露出`);
    }

    stats.push({
      seriesId, metric: u.metric, n, pairCount, min, max, valueRatio,
      heronianMean, pairSqrtSum, sqrtSum, sum,
      arithmeticMean, geometricMean, harmonicMean, median,
      negativeCount, zeroCount,
      heronianAmRatio, heronianGmRatio, maxValueShare,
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

  let verdict: SourceHeronianVerdict = 'clean';
  if (compromisedCount) verdict = 'compromised';
  else if (unitCount === 0 || input.requiredMetrics === undefined ||
    (config.minUnits !== undefined && unitCount < config.minUnits))
    verdict = 'insufficient-data';
  else if (selfCount) verdict = 'self-calculated';
  else if (noMethodCount) verdict = 'no-method';
  else if (invalidCount) verdict = 'invalid-report';
  else if (negativeUnitCount) verdict = 'negative';
  else if (zeroRangeCount) verdict = 'zero-range';
  else if (mismatchCount) verdict = 'heronian-mismatch';
  else if (dominanceExcessCount) verdict = 'dominance-excess';
  else if (ratioExcessCount) verdict = 'ratio-excess';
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
    invalidCount, negativeUnitCount, zeroRangeCount,
    mismatchCount, dominanceExcessCount, ratioExcessCount,
    suspendedCount, withdrawnCount,
    coveredMetrics: [...covered], missingMetrics,
    stats, findings,
    declaredValidTotalMatches, declaredSampleTotalMatches,
    fetchAllowed: false,
    passed: config.enabled === true && clean,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSourceHeronianMeanPassed(
  report: SourceHeronianReport,
): void {
  if (!report.passed)
    throw new Error(
      `源 Heronian 均值未通过: ${report.sourceId} verdict=${report.verdict}`);
}
