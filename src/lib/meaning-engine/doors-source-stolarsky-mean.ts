// 意义引擎源 Stolarsky 均值口径 · 真接线新功能片
// (liudi-new-s2w175-1225, 2026-12-25)
//
// 管"源报的两个正数端点的 Stolarsky 均值
// S_p(a,b)=[(b^p-a^p)/(p(b-a))]^(1/(p-1))(p≠0,1,a≠b)
// 算不算数":与等同/对数/几何/算术片分工——那几片
// 各管一个固定均值,本片管阶 p 本身的 Stolarsky
// 家族:S_-1=G(几何)、S_0=L(对数)、S_1=I(等同)、
// S_2=A(算术),S_p 随 p 单调增,不许拿别的阶的
// 均值冒充当前阶。
// 核心防假:阶没注入垫默认、端点非正还报、端点
// 个数不是两个还报、两端点相等硬套公式除零、
// p=0/1 奇点硬套通式、近等端点抵消报出区间外、
// 大阶贴极端藏报、声称端点差/比对不上。
// - 阶先行:exponent 必须逐件注入,缺失判
//   exponent-missing、S_p 恒 null,不垫默认阶。
// - 端点先行:values 须恰为两个端点(顺序无关,
//   对称),个数不符直接抛;含零或负值判
//   non-positive 不计有效,各均值恒 null 不垫数。
// - 逐件重算:p=0 取对数极限、p=1 取等同极限、
//   其余通式;以 x=ln(b/a)、expm1 形式
//   S=a·[(e^(px)-1)/(p(e^x-1))]^(1/(p-1)) 计算,
//   近等端点不抵消;a=b 时 S=a 但判 zero-range。
//   登记 S_(p-1)/S_(p+1) 单调夹逼、G/L/I/A/H、
//   S/A、S/G 比、S 在端点区间内位置。
// - 声称对版:claimedStolarskyMean/claimedEndpointGap/
//   claimedEndpointRatio 逐件重算,不符判
//   stolarsky-mismatch;声称值等于算术/等同/对数/
//   几何/调和/最大/最小而与当前阶重算不等时
//   detail 点名冒充对象与阶(p=2 声称算术、p=1
//   声称等同、p=0 声称对数、p=-1 声称几何合法)。
// - 大阶与端点比:maxAbsExponent/maxEndpointRatio
//   注入才判定(大阶 S 贴极端须露出),未注入只
//   登记不垫门槛。
// - 其余口径同等同片:自算、无 methodRef、量
//   覆盖、效力/摘要/声明对账、坏形直接抛。
// - 默认关 fail-closed:enabled 默认 false,fetchAllowed
//   恒 false、passed 恒 false、断言恒抛。不真抓不碰
//   D1;delivered=false accepted=false price=null
//   chainClosed=false,真数未翻。

export type SourceStolarskyMetric =
  | 'latency' | 'throughput' | 'price' | 'count' | 'ratio' | 'score';
export type SourceStolarskyStatus = 'active' | 'suspended' | 'withdrawn';

export interface SourceStolarskyUnit {
  seriesId: string;
  sourceId: string;
  collectorId: string;
  calculatorId: string;
  methodRef?: string;
  metric: SourceStolarskyMetric;
  values: number[];
  exponent?: number;
  declaredSampleCount?: number;
  claimedStolarskyMean?: number;
  claimedEndpointGap?: number;
  claimedEndpointRatio?: number;
  claimedStatus: SourceStolarskyStatus;
  subjectDigest: string;
  observedSubjectDigest: string;
  reportRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  issuedAt: string;
  expiresAt: string;
}

export interface SourceStolarskyInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceStolarskyUnit[];
  requiredMetrics?: readonly SourceStolarskyMetric[];
  now: string;
  declaredValidTotal?: number;
  declaredSampleTotal?: number;
}

export interface SourceStolarskyConfig {
  enabled?: boolean;
  minUnits?: number;
  mismatchTolerance?: number;
  maxEndpointRatio?: number;
  maxAbsExponent?: number;
  maxExpiredRatio?: number;
}

export type SourceStolarskyVerdict =
  | 'clean' | 'compromised' | 'insufficient-data' | 'self-calculated'
  | 'no-method' | 'invalid-report' | 'exponent-missing' | 'non-positive'
  | 'zero-range' | 'stolarsky-mismatch' | 'exponent-excess'
  | 'ratio-excess' | 'suspended' | 'withdrawn'
  | 'metric-gap' | 'expired-excess' | 'total-mismatch';

export interface SourceStolarskyFinding {
  seriesId: string;
  code: string;
  detail: string;
}

export interface SourceStolarskyStats {
  seriesId: string;
  metric: SourceStolarskyMetric;
  n: number;
  exponent: number | null;
  lower: number;
  upper: number;
  endpointGap: number;
  endpointRatio: number | null;
  stolarskyMean: number | null;
  stolarskyPrevMean: number | null;
  stolarskyNextMean: number | null;
  arithmeticMean: number;
  identricMean: number | null;
  logarithmicMean: number | null;
  geometricMean: number | null;
  harmonicMean: number | null;
  nonPositiveCount: number;
  stolarskyAmRatio: number | null;
  stolarskyGmRatio: number | null;
  positionInGap: number | null;
  valid: boolean;
}

export interface SourceStolarskyReport {
  sourceId: string;
  verdict: SourceStolarskyVerdict;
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
  ratioExcessCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  coveredMetrics: SourceStolarskyMetric[];
  missingMetrics: SourceStolarskyMetric[];
  stats: SourceStolarskyStats[];
  findings: SourceStolarskyFinding[];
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
// ln I(a,b),0<a≤b;a=b 时 ln a。近等用级数避抵消。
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
// S_p(a,b),0<a≤b。p=0 对数、p=1 等同极限,其余通式
// 以 expm1 形式计算,近等端点不抵消。
function stolarsky(p: number, a: number, b: number): number {
  if (a === b) return a;
  if (p === 0) return (b - a) / (Math.log(b) - Math.log(a));
  if (p === 1) return Math.exp(logIdentric(a, b));
  const x = Math.log(b / a);
  // (e^(px)-1)/p = x·expm1(px)/(px),p 小亦稳。
  const numer = x * (Math.expm1(p * x) / (p * x));
  const denom = Math.expm1(x);
  return a * Math.pow(numer / denom, 1 / (p - 1));
}

export function evaluateSourceStolarskyMean(
  input: SourceStolarskyInput,
  config: SourceStolarskyConfig = {},
): SourceStolarskyReport {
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
  if (config.maxAbsExponent !== undefined &&
    (!Number.isFinite(config.maxAbsExponent) || config.maxAbsExponent < 0))
    throw new Error('maxAbsExponent 须非负有限');
  if (input.requiredMetrics !== undefined) {
    for (const m of input.requiredMetrics)
      if (!METRICS.includes(m)) throw new Error(`requiredMetrics 未知: ${m}`);
  }

  const findings: SourceStolarskyFinding[] = [];
  const stats: SourceStolarskyStats[] = [];
  const seen = new Set<string>();
  let validCount = 0, sampleTotal = 0, expiredCount = 0;
  let selfCount = 0, noMethodCount = 0, invalidCount = 0;
  let exponentMissingCount = 0, nonPositiveUnitCount = 0, zeroRangeCount = 0;
  let mismatchCount = 0, exponentExcessCount = 0, ratioExcessCount = 0;
  let suspendedCount = 0, withdrawnCount = 0, compromisedCount = 0;
  const covered = new Set<SourceStolarskyMetric>();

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
    if (u.exponent !== undefined && !Number.isFinite(u.exponent))
      throw new Error(`exponent 须有限: ${seriesId}`);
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
      ['claimedStolarskyMean', u.claimedStolarskyMean],
      ['claimedEndpointGap', u.claimedEndpointGap],
      ['claimedEndpointRatio', u.claimedEndpointRatio],
    ] as const) {
      if (v !== undefined && !Number.isFinite(v))
        throw new Error(`${name} 须有限: ${seriesId}`);
    }

    const n = u.values.length;
    sampleTotal += n;
    const p = u.exponent ?? null;
    const lower = Math.min(u.values[0], u.values[1]);
    const upper = Math.max(u.values[0], u.values[1]);
    const endpointGap = upper - lower;
    const arithmeticMean = (lower + upper) / 2;
    const nonPositiveCount = u.values.filter((v) => v <= 0).length;
    const allPositive = nonPositiveCount === 0;
    const endpointRatio = lower > 0 ? upper / lower : null;

    let stolarskyMean: number | null = null;
    let stolarskyPrevMean: number | null = null;
    let stolarskyNextMean: number | null = null;
    let identricMean: number | null = null;
    let logarithmicMean: number | null = null;
    let geometricMean: number | null = null;
    let harmonicMean: number | null = null;
    if (allPositive) {
      identricMean = Math.exp(logIdentric(lower, upper));
      logarithmicMean = lower === upper
        ? lower : endpointGap / (Math.log(upper) - Math.log(lower));
      geometricMean = Math.sqrt(lower * upper);
      harmonicMean = (2 * lower * upper) / (lower + upper);
      if (p !== null) {
        stolarskyMean = stolarsky(p, lower, upper);
        stolarskyPrevMean = stolarsky(p - 1, lower, upper);
        stolarskyNextMean = stolarsky(p + 1, lower, upper);
      }
    }
    const stolarskyAmRatio =
      stolarskyMean !== null && arithmeticMean !== 0
        ? stolarskyMean / arithmeticMean : null;
    const stolarskyGmRatio =
      stolarskyMean !== null && geometricMean !== null && geometricMean !== 0
        ? stolarskyMean / geometricMean : null;
    const positionInGap =
      stolarskyMean !== null && endpointGap > 0
        ? (stolarskyMean - lower) / endpointGap : null;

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
    if (p === null) {
      exponentMissingCount += 1;
      flag('exponent-missing', '阶 exponent 未注入,不垫默认阶,S_p 无定义');
    }
    if (!allPositive) {
      nonPositiveUnitCount += 1;
      flag('non-positive',
        `含非正端点 ${nonPositiveCount} 件,Stolarsky 均值无定义,不许剔除后冒充`);
    } else if (endpointGap === 0) {
      zeroRangeCount += 1;
      flag('zero-range', '两端点重合,S_p=a,各阶均值重合无区分信息');
    }

    const mismatches: string[] = [];
    if (u.claimedStolarskyMean !== undefined) {
      if (stolarskyMean === null) {
        mismatches.push(p === null
          ? `声称 Stolarsky 均值 ${u.claimedStolarskyMean} 但阶未注入,S_p 无定义`
          : `声称 Stolarsky 均值 ${u.claimedStolarskyMean} 但端点含非正值,S_p 无定义`);
      } else if (relDiff(u.claimedStolarskyMean, stolarskyMean) > tol) {
        let detail =
          `声称 Stolarsky 均值 ${u.claimedStolarskyMean} 与重算 S_${p} ${stolarskyMean} 不符`;
        const c = u.claimedStolarskyMean;
        const named: Array<[number | null, string]> = [
          [arithmeticMean, '算术均值(S_2)'],
          [identricMean, '等同均值(S_1)'],
          [logarithmicMean, '对数均值(S_0)'],
          [geometricMean, '几何均值(S_-1)'],
          [harmonicMean, '调和均值'],
          [upper, '大端点'],
          [lower, '小端点'],
        ];
        for (const [v, word] of named) {
          if (v !== null && relDiff(c, v) <= tol) {
            detail += `;声称值等于${word},冒充 S_${p}`;
            break;
          }
        }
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
      for (const d of mismatches) flag('stolarsky-mismatch', d);
    }
    if (config.maxAbsExponent !== undefined && p !== null &&
      Math.abs(p) > config.maxAbsExponent) {
      exponentExcessCount += 1;
      flag('exponent-excess',
        `|阶| ${Math.abs(p)} 超上限 ${config.maxAbsExponent},大阶 S_p 贴极端须露出`);
    }
    if (config.maxEndpointRatio !== undefined && endpointRatio !== null &&
      endpointRatio > config.maxEndpointRatio) {
      ratioExcessCount += 1;
      flag('ratio-excess',
        `端点比 ${endpointRatio} 超上限 ${config.maxEndpointRatio},S_p 贴极端须露出`);
    }

    stats.push({
      seriesId, metric: u.metric, n, exponent: p, lower, upper,
      endpointGap, endpointRatio, stolarskyMean,
      stolarskyPrevMean, stolarskyNextMean,
      arithmeticMean, identricMean, logarithmicMean,
      geometricMean, harmonicMean,
      nonPositiveCount, stolarskyAmRatio, stolarskyGmRatio, positionInGap,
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

  let verdict: SourceStolarskyVerdict = 'clean';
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
  else if (mismatchCount) verdict = 'stolarsky-mismatch';
  else if (exponentExcessCount) verdict = 'exponent-excess';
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
    invalidCount, exponentMissingCount, nonPositiveUnitCount, zeroRangeCount,
    mismatchCount, exponentExcessCount, ratioExcessCount,
    suspendedCount, withdrawnCount,
    coveredMetrics: [...covered], missingMetrics,
    stats, findings,
    declaredValidTotalMatches, declaredSampleTotalMatches,
    fetchAllowed: false,
    passed: config.enabled === true && clean,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSourceStolarskyMeanPassed(
  report: SourceStolarskyReport,
): void {
  if (!report.passed)
    throw new Error(
      `源 Stolarsky 均值未通过: ${report.sourceId} verdict=${report.verdict}`);
}
