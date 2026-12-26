// 意义引擎源缩尾均值口径 · 真接线新功能片 (liudi-new-s2w164-1225, 2026-12-25)
//
// 管"源报的一组数的缩尾均值(winsorized mean,极端值
// 不删、压到尾部边界值再求均值)算不算数":与修剪片
// 分工——修剪管极端权重帽/地板与质量账,本片管样本值
// 本身的缩尾均值;与三均值/中枢分工——那两片管四分位
// 位置估计,本片管尾部替换后的均值。核心防假:把截尾
// 均值(trimmed mean,极端值整件删掉)冒充缩尾均值、
// 把原均值/中位数冒充缩尾均值、尾数 k 或比例偷换、
// 边界值取错一位、替换件数藏报、缩到样本塌陷还报稳。
// - 方法先行:method 只认 count(每尾压 k 件,支持
//   lowerK/upperK 非对称)/proportion(每尾比例 alpha,
//   k=floor(alpha*n))/quantile-cap(压到 q 与 1-q 线性
//   分位帽)。k 须非负整数且 lowerK+upperK<n,alpha 须
//   [0,0.5),q 须 (0,0.5),越界直接抛。双尾皆零判
//   no-winsorization 不计有效——没缩尾不许挂缩尾名。
// - 逐件重算:排序后下帽=sorted[lowerK]、上帽=
//   sorted[n-1-upperK](quantile-cap 用分位帽),每件
//   clamp 到 [下帽,上帽] 后求均值;替换件数=真被压
//   动的件数(值严格在帽外才算,等于帽不算替换)。
//   声称 claimedWinsorizedMean/claimedLowerCap/
//   claimedUpperCap/claimedReplacedCount 与重算不符
//   判 winsorized-mismatch;声称值等于截尾均值(删尾
//   求均值)/原均值/中位数而与重算缩尾均值不等时
//   detail 点名冒充对象。
// - 塌陷与代价:全等样本判 zero-range 不计有效;缩尾
//   后极差为零而原极差非零判 collapsed——压到全样本
//   一点不许包装成稳健。替换占比、均值漂移 shift=
//   缩尾均值-原均值、相对漂移(原均值零恒 null)逐件
//   登记;maxReplacementRatio/maxAbsRelativeShift
//   注入才判定,未注入不判定不垫。
// - 样本先行:values 须有限数,低于 minSamples(可配,
//   默认 4)判 too-few-samples;空 values、声明样本数
//   不符直接抛。
// - 独立与方法:calculator 与 sourceOwner/collector
//   同体判 self-calculated;须 methodRef。
// - 量覆盖:requiredMetrics 未注入 insufficient-data;
//   有效件 metric 并集缺一逐类点名 metric-gap。
// - 效力:expired 不计有效,过期占比分母零恒 null,超
//   maxExpiredRatio 注入才判;suspended/withdrawn 须
//   依据指针;active 须 reportRef。摘要 64 位十六进制,
//   不符 compromised 优先一切。声明对账注入逐数对版,
//   未注入恒 null。issuedAt 未来、异源、重复、未知
//   metric/method/status、坏数值直接抛。
// - 默认关 fail-closed:enabled 默认 false,fetchAllowed
//   恒 false、passed 恒 false、断言恒抛。不真抓不碰
//   D1;delivered=false accepted=false price=null
//   chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数未独立核验,不进账。

export type SourceWinsorizedMetric =
  | 'latency' | 'throughput' | 'price' | 'count' | 'ratio' | 'score';
export type SourceWinsorizedMethod = 'count' | 'proportion' | 'quantile-cap';
export type SourceWinsorizedStatus = 'active' | 'suspended' | 'withdrawn';

export interface SourceWinsorizedUnit {
  seriesId: string;
  sourceId: string;
  collectorId: string;
  calculatorId: string;
  methodRef?: string;
  metric: SourceWinsorizedMetric;
  method: SourceWinsorizedMethod;
  values: number[];
  declaredSampleCount?: number;
  /** count 法每尾件数;lowerK/upperK 缺省取 k。 */
  k?: number;
  lowerK?: number;
  upperK?: number;
  /** proportion 法每尾比例 [0,0.5)。 */
  alpha?: number;
  /** quantile-cap 法尾分位 (0,0.5)。 */
  q?: number;
  claimedWinsorizedMean?: number;
  claimedLowerCap?: number;
  claimedUpperCap?: number;
  claimedReplacedCount?: number;
  claimedStatus: SourceWinsorizedStatus;
  subjectDigest: string;
  observedSubjectDigest: string;
  reportRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  issuedAt: string;
  expiresAt: string;
}

export interface SourceWinsorizedInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceWinsorizedUnit[];
  requiredMetrics?: readonly SourceWinsorizedMetric[];
  now: string;
  declaredValidTotal?: number;
  declaredSampleTotal?: number;
}

export interface SourceWinsorizedConfig {
  enabled?: boolean;
  minUnits?: number;
  minSamples?: number;
  mismatchTolerance?: number;
  maxReplacementRatio?: number;
  maxAbsRelativeShift?: number;
  maxExpiredRatio?: number;
}

export type SourceWinsorizedVerdict =
  | 'clean' | 'compromised' | 'insufficient-data' | 'self-calculated'
  | 'no-method' | 'invalid-report' | 'too-few-samples'
  | 'no-winsorization' | 'zero-range' | 'collapsed'
  | 'winsorized-mismatch' | 'replacement-excess' | 'shift-excess'
  | 'suspended' | 'withdrawn' | 'metric-gap'
  | 'expired-excess' | 'total-mismatch';

export interface SourceWinsorizedFinding {
  seriesId: string;
  code: string;
  detail: string;
}

export interface SourceWinsorizedStats {
  seriesId: string;
  metric: SourceWinsorizedMetric;
  method: SourceWinsorizedMethod;
  n: number;
  lowerK: number | null;
  upperK: number | null;
  lowerCap: number;
  upperCap: number;
  replacedCount: number;
  replacementRatio: number;
  mean: number;
  median: number;
  trimmedMean: number | null;
  winsorizedMean: number;
  shift: number;
  relativeShift: number | null;
  rangeBefore: number;
  rangeAfter: number;
  valid: boolean;
}

export interface SourceWinsorizedReport {
  sourceId: string;
  verdict: SourceWinsorizedVerdict;
  unitCount: number;
  validCount: number;
  sampleTotal: number;
  expiredCount: number;
  expiredRatio: number | null;
  selfCalculatedCount: number;
  noMethodCount: number;
  invalidCount: number;
  tooFewCount: number;
  noWinsorizationCount: number;
  zeroRangeCount: number;
  collapsedCount: number;
  mismatchCount: number;
  replacementExcessCount: number;
  shiftExcessCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  coveredMetrics: SourceWinsorizedMetric[];
  missingMetrics: SourceWinsorizedMetric[];
  stats: SourceWinsorizedStats[];
  findings: SourceWinsorizedFinding[];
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
const METHODS: readonly string[] = ['count', 'proportion', 'quantile-cap'];
const STATUSES: readonly string[] = ['active', 'suspended', 'withdrawn'];
const DIGEST = /^[0-9a-f]{64}$/;

function relDiff(a: number, b: number): number {
  const denom = Math.max(Math.abs(a), Math.abs(b));
  return denom === 0 ? 0 : Math.abs(a - b) / denom;
}
function meanOf(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}
function medianOf(sorted: number[]): number {
  const n = sorted.length;
  const mid = Math.floor(n / 2);
  return n % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
function quantileLinear(sorted: number[], q: number): number {
  const h = (sorted.length - 1) * q;
  const lo = Math.floor(h);
  const hi = Math.ceil(h);
  return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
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

export function evaluateSourceWinsorizedMean(
  input: SourceWinsorizedInput,
  config: SourceWinsorizedConfig = {},
): SourceWinsorizedReport {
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
    ['maxReplacementRatio', config.maxReplacementRatio],
    ['maxExpiredRatio', config.maxExpiredRatio],
  ] as const) {
    if (v !== undefined && (!Number.isFinite(v) || v < 0 || v > 1))
      throw new Error(`${name} 须在 0..1`);
  }
  if (config.maxAbsRelativeShift !== undefined &&
    (!Number.isFinite(config.maxAbsRelativeShift) || config.maxAbsRelativeShift < 0))
    throw new Error('maxAbsRelativeShift 须非负有限');
  if (input.requiredMetrics !== undefined) {
    for (const m of input.requiredMetrics)
      if (!METRICS.includes(m)) throw new Error(`requiredMetrics 未知: ${m}`);
  }

  const findings: SourceWinsorizedFinding[] = [];
  const stats: SourceWinsorizedStats[] = [];
  const seen = new Set<string>();
  let validCount = 0, sampleTotal = 0, expiredCount = 0;
  let selfCount = 0, noMethodCount = 0, invalidCount = 0, tooFewCount = 0;
  let noWinsCount = 0, zeroRangeCount = 0, collapsedCount = 0;
  let mismatchCount = 0, replacementExcessCount = 0, shiftExcessCount = 0;
  let suspendedCount = 0, withdrawnCount = 0, compromisedCount = 0;
  const covered = new Set<SourceWinsorizedMetric>();

  for (const u of input.units) {
    const seriesId = reqStr(u.seriesId, 'seriesId');
    if (seen.has(seriesId)) throw new Error(`seriesId 重复: ${seriesId}`);
    seen.add(seriesId);
    if (reqStr(u.sourceId, 'unit.sourceId') !== sourceId)
      throw new Error(`异源混入: ${seriesId}`);
    reqStr(u.collectorId, 'collectorId');
    reqStr(u.calculatorId, 'calculatorId');
    if (!METRICS.includes(u.metric)) throw new Error(`metric 未知: ${seriesId}`);
    if (!METHODS.includes(u.method)) throw new Error(`method 未知: ${seriesId}`);
    if (!STATUSES.includes(u.claimedStatus))
      throw new Error(`status 未知: ${seriesId}`);
    if (!Array.isArray(u.values) || u.values.length === 0)
      throw new Error(`values 空: ${seriesId}`);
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
      ['claimedWinsorizedMean', u.claimedWinsorizedMean],
      ['claimedLowerCap', u.claimedLowerCap],
      ['claimedUpperCap', u.claimedUpperCap],
    ] as const) {
      if (v !== undefined && !Number.isFinite(v))
        throw new Error(`${name} 须有限: ${seriesId}`);
    }
    if (u.claimedReplacedCount !== undefined &&
      (!Number.isInteger(u.claimedReplacedCount) || u.claimedReplacedCount < 0))
      throw new Error(`claimedReplacedCount 须非负整数: ${seriesId}`);

    const n = u.values.length;
    sampleTotal += n;
    const sorted = [...u.values].sort((a, b) => a - b);

    // 尾数/帽重算
    let lowerK: number | null = null;
    let upperK: number | null = null;
    let lowerCap: number;
    let upperCap: number;
    if (u.method === 'count') {
      const lk = u.lowerK ?? u.k;
      const uk = u.upperK ?? u.k;
      if (lk === undefined || uk === undefined)
        throw new Error(`count 法须 k 或 lowerK/upperK: ${seriesId}`);
      if (!Number.isInteger(lk) || lk < 0 || !Number.isInteger(uk) || uk < 0)
        throw new Error(`k 须非负整数: ${seriesId}`);
      if (lk + uk >= n) throw new Error(`双尾件数须小于样本数: ${seriesId}`);
      lowerK = lk; upperK = uk;
      lowerCap = sorted[lk];
      upperCap = sorted[n - 1 - uk];
    } else if (u.method === 'proportion') {
      if (u.alpha === undefined || !Number.isFinite(u.alpha) ||
        u.alpha < 0 || u.alpha >= 0.5)
        throw new Error(`alpha 须在 [0,0.5): ${seriesId}`);
      const k = Math.floor(u.alpha * n);
      lowerK = k; upperK = k;
      lowerCap = sorted[k];
      upperCap = sorted[n - 1 - k];
    } else {
      if (u.q === undefined || !Number.isFinite(u.q) || u.q <= 0 || u.q >= 0.5)
        throw new Error(`q 须在 (0,0.5): ${seriesId}`);
      lowerCap = quantileLinear(sorted, u.q);
      upperCap = quantileLinear(sorted, 1 - u.q);
    }
    if (lowerCap > upperCap) throw new Error(`下帽大于上帽: ${seriesId}`);

    const winsorized = u.values.map((v) =>
      Math.min(Math.max(v, lowerCap), upperCap));
    const replacedCount = u.values.filter(
      (v) => v < lowerCap || v > upperCap).length;
    const mean = meanOf(u.values);
    const median = medianOf(sorted);
    const winsorizedMean = meanOf(winsorized);
    const trimmedMean =
      lowerK !== null && upperK !== null && n - lowerK - upperK > 0
        ? meanOf(sorted.slice(lowerK, n - upperK))
        : null;
    const rangeBefore = sorted[n - 1] - sorted[0];
    const rangeAfter = upperCap - lowerCap;
    const shift = winsorizedMean - mean;
    const relativeShift = mean !== 0 ? shift / Math.abs(mean) : null;
    const replacementRatio = replacedCount / n;

    let valid = true;
    const flag = (code: string, detail: string) => {
      valid = false;
      findings.push({ seriesId, code, detail });
    };

    if (u.subjectDigest !== u.observedSubjectDigest) {
      compromisedCount += 1;
      flag('compromised', '摘要不符');
    }
    const selfCalc =
      u.calculatorId === ownerId || u.calculatorId === u.collectorId;
    if (selfCalc) { selfCount += 1; flag('self-calculated', '计算方与源主/采集方同体'); }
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
    const expired = expires <= now;
    if (expired) { expiredCount += 1; flag('expired', '已过期不计有效'); }
    if (n < minSamples) {
      tooFewCount += 1; flag('too-few-samples', `样本 ${n} 低于下限 ${minSamples}`);
    }
    const noWins =
      (lowerK !== null && upperK !== null && lowerK + upperK === 0) ||
      replacedCount === 0;
    if (noWins && rangeBefore > 0) {
      noWinsCount += 1;
      flag('no-winsorization', '双尾皆零/无一件被压,没缩尾不挂缩尾名');
    }
    if (rangeBefore === 0) {
      zeroRangeCount += 1; flag('zero-range', '全等样本,缩尾无意义');
    } else if (rangeAfter === 0) {
      collapsedCount += 1;
      flag('collapsed', '缩尾后极差为零,压到一点不冒充稳健');
    }

    // 声称对版 + 冒充点名
    const mismatches: string[] = [];
    if (u.claimedWinsorizedMean !== undefined &&
      relDiff(u.claimedWinsorizedMean, winsorizedMean) > tol) {
      let detail = `声称缩尾均值 ${u.claimedWinsorizedMean} 与重算 ${winsorizedMean} 不符`;
      const c = u.claimedWinsorizedMean;
      if (trimmedMean !== null && relDiff(c, trimmedMean) <= tol)
        detail += ';声称值等于截尾均值(删尾),冒充缩尾(压尾)';
      else if (relDiff(c, mean) <= tol)
        detail += ';声称值等于原均值,冒充缩尾均值';
      else if (relDiff(c, median) <= tol)
        detail += ';声称值等于中位数,冒充缩尾均值';
      mismatches.push(detail);
    }
    if (u.claimedLowerCap !== undefined &&
      relDiff(u.claimedLowerCap, lowerCap) > tol)
      mismatches.push(`声称下帽 ${u.claimedLowerCap} 与重算 ${lowerCap} 不符`);
    if (u.claimedUpperCap !== undefined &&
      relDiff(u.claimedUpperCap, upperCap) > tol)
      mismatches.push(`声称上帽 ${u.claimedUpperCap} 与重算 ${upperCap} 不符`);
    if (u.claimedReplacedCount !== undefined &&
      u.claimedReplacedCount !== replacedCount)
      mismatches.push(
        `声称替换件数 ${u.claimedReplacedCount} 与重算 ${replacedCount} 不符`);
    if (mismatches.length) {
      mismatchCount += 1;
      for (const d of mismatches) flag('winsorized-mismatch', d);
    }
    if (config.maxReplacementRatio !== undefined &&
      replacementRatio > config.maxReplacementRatio) {
      replacementExcessCount += 1;
      flag('replacement-excess',
        `替换占比 ${replacementRatio} 超上限 ${config.maxReplacementRatio}`);
    }
    if (config.maxAbsRelativeShift !== undefined &&
      relativeShift !== null &&
      Math.abs(relativeShift) > config.maxAbsRelativeShift) {
      shiftExcessCount += 1;
      flag('shift-excess',
        `相对漂移 ${relativeShift} 超上限 ${config.maxAbsRelativeShift}`);
    }

    stats.push({
      seriesId, metric: u.metric, method: u.method, n,
      lowerK, upperK, lowerCap, upperCap,
      replacedCount, replacementRatio,
      mean, median, trimmedMean, winsorizedMean,
      shift, relativeShift, rangeBefore, rangeAfter, valid,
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

  let verdict: SourceWinsorizedVerdict = 'clean';
  if (compromisedCount) verdict = 'compromised';
  else if (unitCount === 0 || input.requiredMetrics === undefined ||
    (config.minUnits !== undefined && unitCount < config.minUnits))
    verdict = 'insufficient-data';
  else if (selfCount) verdict = 'self-calculated';
  else if (noMethodCount) verdict = 'no-method';
  else if (invalidCount) verdict = 'invalid-report';
  else if (tooFewCount) verdict = 'too-few-samples';
  else if (noWinsCount) verdict = 'no-winsorization';
  else if (zeroRangeCount) verdict = 'zero-range';
  else if (collapsedCount) verdict = 'collapsed';
  else if (mismatchCount) verdict = 'winsorized-mismatch';
  else if (replacementExcessCount) verdict = 'replacement-excess';
  else if (shiftExcessCount) verdict = 'shift-excess';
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
    noWinsorizationCount: noWinsCount, zeroRangeCount, collapsedCount,
    mismatchCount, replacementExcessCount, shiftExcessCount,
    suspendedCount, withdrawnCount,
    coveredMetrics: [...covered], missingMetrics,
    stats, findings,
    declaredValidTotalMatches, declaredSampleTotalMatches,
    fetchAllowed: false,
    passed: config.enabled === true && clean,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSourceWinsorizedMeanPassed(
  report: SourceWinsorizedReport,
): void {
  if (!report.passed)
    throw new Error(
      `源缩尾均值未通过: ${report.sourceId} verdict=${report.verdict}`);
}
