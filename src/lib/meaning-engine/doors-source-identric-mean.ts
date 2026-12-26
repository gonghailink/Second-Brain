// 意义引擎源等同均值口径 · 真接线新功能片 (liudi-new-s2w173-1225, 2026-12-25)
//
// 管"源报的两个正数端点的等同(identric)均值
// I(a,b)=(1/e)·(b^b/a^a)^(1/(b-a))(a≠b),I(a,a)=a
// 算不算数":与几何/算术/Lehmer 片分工——那些管样本
// 均值,等同均值是两端点均值(对数均值的姊妹、
// Stolarsky 均值特例),序关系 G≤L≤I≤A(G 几何、
// L 对数、A 算术),不许拿样本均值冒充、也不许把
// 算术/几何/对数/调和/极值冒充等同均值。
// 核心防假:端点非正还报、端点个数不是两个还报、
// 两端点相等时硬套公式除零、近等端点数值抵消报
// 出区间外的值、端点比过大贴极端藏报、声称端点
// 差/比对不上。
// - 端点先行:values 须恰为两个端点(顺序无关,对称),
//   个数不符直接抛;含零或负值判 non-positive 不计
//   有效,等同/对数/几何/调和恒 null 不垫数。
// - 逐件重算:ln I=(b·ln b-a·ln a)/(b-a)-1;近等时
//   用级数 ln I=ln m-t²/6-t⁴/20-t⁶/42-…(m 中点、
//   t=半差/m)避抵消;a=b 时 I=a 但判 zero-range
//   (两端点重合无区分信息)。登记 G/L/A/H 与
//   I/A、I/G 比、I 在端点区间内位置。
// - 声称对版:claimedIdentricMean/claimedEndpointGap/
//   claimedEndpointRatio 逐件重算,不符判
//   identric-mismatch;声称值等于算术/对数/几何/
//   调和/最大/最小而与重算不等时 detail 点名冒充。
// - 端点比:maxEndpointRatio 注入才判定(比过大 I 贴
//   大端须露出),未注入只登记不垫门槛。
// - 其余口径同 Lehmer 片:自算、无 methodRef、量
//   覆盖、效力/摘要/声明对账、坏形直接抛。
// - 默认关 fail-closed:enabled 默认 false,fetchAllowed
//   恒 false、passed 恒 false、断言恒抛。不真抓不碰
//   D1;delivered=false accepted=false price=null
//   chainClosed=false,真数未翻。

export type SourceIdentricMetric =
  | 'latency' | 'throughput' | 'price' | 'count' | 'ratio' | 'score';
export type SourceIdentricStatus = 'active' | 'suspended' | 'withdrawn';

export interface SourceIdentricUnit {
  seriesId: string;
  sourceId: string;
  collectorId: string;
  calculatorId: string;
  methodRef?: string;
  metric: SourceIdentricMetric;
  values: number[];
  declaredSampleCount?: number;
  claimedIdentricMean?: number;
  claimedEndpointGap?: number;
  claimedEndpointRatio?: number;
  claimedStatus: SourceIdentricStatus;
  subjectDigest: string;
  observedSubjectDigest: string;
  reportRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  issuedAt: string;
  expiresAt: string;
}

export interface SourceIdentricInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceIdentricUnit[];
  requiredMetrics?: readonly SourceIdentricMetric[];
  now: string;
  declaredValidTotal?: number;
  declaredSampleTotal?: number;
}

export interface SourceIdentricConfig {
  enabled?: boolean;
  minUnits?: number;
  mismatchTolerance?: number;
  maxEndpointRatio?: number;
  maxExpiredRatio?: number;
}

export type SourceIdentricVerdict =
  | 'clean' | 'compromised' | 'insufficient-data' | 'self-calculated'
  | 'no-method' | 'invalid-report' | 'non-positive' | 'zero-range'
  | 'identric-mismatch' | 'ratio-excess' | 'suspended' | 'withdrawn'
  | 'metric-gap' | 'expired-excess' | 'total-mismatch';

export interface SourceIdentricFinding {
  seriesId: string;
  code: string;
  detail: string;
}

export interface SourceIdentricStats {
  seriesId: string;
  metric: SourceIdentricMetric;
  n: number;
  lower: number;
  upper: number;
  endpointGap: number;
  endpointRatio: number | null;
  identricMean: number | null;
  logIdentricMean: number | null;
  arithmeticMean: number;
  geometricMean: number | null;
  logarithmicMean: number | null;
  harmonicMean: number | null;
  nonPositiveCount: number;
  identricAmRatio: number | null;
  identricGmRatio: number | null;
  positionInGap: number | null;
  valid: boolean;
}

export interface SourceIdentricReport {
  sourceId: string;
  verdict: SourceIdentricVerdict;
  unitCount: number;
  validCount: number;
  sampleTotal: number;
  expiredCount: number;
  expiredRatio: number | null;
  selfCalculatedCount: number;
  noMethodCount: number;
  invalidCount: number;
  nonPositiveUnitCount: number;
  zeroRangeCount: number;
  mismatchCount: number;
  ratioExcessCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  coveredMetrics: SourceIdentricMetric[];
  missingMetrics: SourceIdentricMetric[];
  stats: SourceIdentricStats[];
  findings: SourceIdentricFinding[];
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
// ln I(a,b),0<a≤b;a=b 时 ln a。近等用级数避抵消:
// m=(a+b)/2,t=(b-a)/(a+b),ln I=ln m-Σ t^(2k)/((2k)(2k+1))。
function logIdentric(a: number, b: number): number {
  if (a === b) return Math.log(a);
  const t = (b - a) / (a + b);
  if (t < 0.01) {
    const t2 = t * t;
    let term = t2;
    let sum = 0;
    for (let k = 1; k <= 6; k += 1) {
      sum += term / ((2 * k) * (2 * k + 1));
      term *= t2;
    }
    return Math.log((a + b) / 2) - sum;
  }
  return (b * Math.log(b) - a * Math.log(a)) / (b - a) - 1;
}

export function evaluateSourceIdentricMean(
  input: SourceIdentricInput,
  config: SourceIdentricConfig = {},
): SourceIdentricReport {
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
  if (config.maxEndpointRatio !== undefined &&
    (!Number.isFinite(config.maxEndpointRatio) || config.maxEndpointRatio < 1))
    throw new Error('maxEndpointRatio 须不小于 1');
  if (input.requiredMetrics !== undefined) {
    for (const m of input.requiredMetrics)
      if (!METRICS.includes(m)) throw new Error(`requiredMetrics 未知: ${m}`);
  }

  const findings: SourceIdentricFinding[] = [];
  const stats: SourceIdentricStats[] = [];
  const seen = new Set<string>();
  let validCount = 0, sampleTotal = 0, expiredCount = 0;
  let selfCount = 0, noMethodCount = 0, invalidCount = 0;
  let nonPositiveUnitCount = 0, zeroRangeCount = 0;
  let mismatchCount = 0, ratioExcessCount = 0;
  let suspendedCount = 0, withdrawnCount = 0, compromisedCount = 0;
  const covered = new Set<SourceIdentricMetric>();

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
    if (!Array.isArray(u.values) || u.values.length !== 2)
      throw new Error(`values 须恰为两个端点: ${seriesId}`);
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
      ['claimedIdentricMean', u.claimedIdentricMean],
      ['claimedEndpointGap', u.claimedEndpointGap],
      ['claimedEndpointRatio', u.claimedEndpointRatio],
    ] as const) {
      if (v !== undefined && !Number.isFinite(v))
        throw new Error(`${name} 须有限: ${seriesId}`);
    }

    const n = u.values.length;
    sampleTotal += n;
    const lower = Math.min(u.values[0], u.values[1]);
    const upper = Math.max(u.values[0], u.values[1]);
    const endpointGap = upper - lower;
    const arithmeticMean = (lower + upper) / 2;
    const nonPositiveCount = u.values.filter((v) => v <= 0).length;
    const allPositive = nonPositiveCount === 0;
    const endpointRatio = lower > 0 ? upper / lower : null;

    let identricMean: number | null = null;
    let logIdentricMean: number | null = null;
    let geometricMean: number | null = null;
    let logarithmicMean: number | null = null;
    let harmonicMean: number | null = null;
    if (allPositive) {
      logIdentricMean = logIdentric(lower, upper);
      identricMean = Math.exp(logIdentricMean);
      geometricMean = Math.sqrt(lower * upper);
      logarithmicMean = lower === upper
        ? lower : endpointGap / (Math.log(upper) - Math.log(lower));
      harmonicMean = (2 * lower * upper) / (lower + upper);
    }
    const identricAmRatio =
      identricMean !== null && arithmeticMean !== 0
        ? identricMean / arithmeticMean : null;
    const identricGmRatio =
      identricMean !== null && geometricMean !== null && geometricMean !== 0
        ? identricMean / geometricMean : null;
    const positionInGap =
      identricMean !== null && endpointGap > 0
        ? (identricMean - lower) / endpointGap : null;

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
    if (!allPositive) {
      nonPositiveUnitCount += 1;
      flag('non-positive',
        `含非正端点 ${nonPositiveCount} 件,等同均值无定义,不许剔除后冒充`);
    } else if (endpointGap === 0) {
      zeroRangeCount += 1;
      flag('zero-range', '两端点重合,I=a,各均值重合无区分信息');
    }

    const mismatches: string[] = [];
    if (u.claimedIdentricMean !== undefined) {
      if (identricMean === null) {
        mismatches.push(
          `声称等同均值 ${u.claimedIdentricMean} 但端点含非正值,等同均值无定义`);
      } else if (relDiff(u.claimedIdentricMean, identricMean) > tol) {
        let detail =
          `声称等同均值 ${u.claimedIdentricMean} 与重算 ${identricMean} 不符`;
        const c = u.claimedIdentricMean;
        if (relDiff(c, arithmeticMean) <= tol)
          detail += ';声称值等于算术均值,冒充等同均值';
        else if (logarithmicMean !== null && relDiff(c, logarithmicMean) <= tol)
          detail += ';声称值等于对数均值,冒充等同均值';
        else if (geometricMean !== null && relDiff(c, geometricMean) <= tol)
          detail += ';声称值等于几何均值,冒充等同均值';
        else if (harmonicMean !== null && relDiff(c, harmonicMean) <= tol)
          detail += ';声称值等于调和均值,冒充等同均值';
        else if (relDiff(c, upper) <= tol)
          detail += ';声称值等于大端点,冒充等同均值';
        else if (relDiff(c, lower) <= tol)
          detail += ';声称值等于小端点,冒充等同均值';
        mismatches.push(detail);
      }
    }
    if (u.claimedEndpointGap !== undefined &&
      relDiff(u.claimedEndpointGap, endpointGap) > tol)
      mismatches.push(
        `声称端点差 ${u.claimedEndpointGap} 与重算 ${endpointGap} 不符`);
    if (u.claimedEndpointRatio !== undefined) {
      if (endpointRatio === null)
        mismatches.push('声称端点比但小端点非正,端点比无定义');
      else if (relDiff(u.claimedEndpointRatio, endpointRatio) > tol)
        mismatches.push(
          `声称端点比 ${u.claimedEndpointRatio} 与重算 ${endpointRatio} 不符`);
    }
    if (mismatches.length) {
      mismatchCount += 1;
      for (const d of mismatches) flag('identric-mismatch', d);
    }
    if (config.maxEndpointRatio !== undefined && endpointRatio !== null &&
      endpointRatio > config.maxEndpointRatio) {
      ratioExcessCount += 1;
      flag('ratio-excess',
        `端点比 ${endpointRatio} 超上限 ${config.maxEndpointRatio},等同均值贴大端须露出`);
    }

    stats.push({
      seriesId, metric: u.metric, n, lower, upper,
      endpointGap, endpointRatio, identricMean, logIdentricMean,
      arithmeticMean, geometricMean, logarithmicMean, harmonicMean,
      nonPositiveCount, identricAmRatio, identricGmRatio, positionInGap,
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

  let verdict: SourceIdentricVerdict = 'clean';
  if (compromisedCount) verdict = 'compromised';
  else if (unitCount === 0 || input.requiredMetrics === undefined ||
    (config.minUnits !== undefined && unitCount < config.minUnits))
    verdict = 'insufficient-data';
  else if (selfCount) verdict = 'self-calculated';
  else if (noMethodCount) verdict = 'no-method';
  else if (invalidCount) verdict = 'invalid-report';
  else if (nonPositiveUnitCount) verdict = 'non-positive';
  else if (zeroRangeCount) verdict = 'zero-range';
  else if (mismatchCount) verdict = 'identric-mismatch';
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
    invalidCount, nonPositiveUnitCount, zeroRangeCount,
    mismatchCount, ratioExcessCount,
    suspendedCount, withdrawnCount,
    coveredMetrics: [...covered], missingMetrics,
    stats, findings,
    declaredValidTotalMatches, declaredSampleTotalMatches,
    fetchAllowed: false,
    passed: config.enabled === true && clean,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSourceIdentricMeanPassed(
  report: SourceIdentricReport,
): void {
  if (!report.passed)
    throw new Error(
      `源等同均值未通过: ${report.sourceId} verdict=${report.verdict}`);
}
