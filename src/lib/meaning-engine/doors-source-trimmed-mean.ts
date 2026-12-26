// 意义引擎源截尾均值口径 · 真接线新功能片 (liudi-new-s2w165-1225, 2026-12-25)
//
// 管"源报的一组数的截尾均值(trimmed mean,排序后双尾
// 整件删掉再求均值)算不算数":与缩尾片分工——缩尾管
// 极端值压到边界不删,本片管极端值整件删除后的均值;
// 与修剪片分工——修剪管极端权重帽/地板与质量账,本片
// 管样本值本身的截尾均值。核心防假:把缩尾均值(压尾)
// 冒充截尾均值(删尾)、把原均值/中位数冒充截尾均值、
// 尾数 k 或比例偷换、保留件数/保留边界藏报、截到保留
// 样本塌陷成一点还报稳健、没截尾挂截尾名。
// - 方法先行:method 只认 count(每尾删 k 件,支持
//   lowerK/upperK 非对称)/proportion(每尾比例 alpha,
//   k=floor(alpha*n))。k 须非负整数且 lowerK+upperK<n
//   (保留至少 1 件),alpha 须 [0,0.5),越界直接抛。
//   双尾皆零判 no-trim 不计有效——没截尾不许挂截尾名。
// - 逐件重算:排序后保留 sorted[lowerK..n-upperK),
//   截尾均值=保留件均值;保留件数/截尾件数/保留下界
//   (保留最小)/保留上界(保留最大)逐件登记。声称
//   claimedTrimmedMean/claimedRetainedCount/
//   claimedTrimmedCount/claimedRetainedMin/
//   claimedRetainedMax 与重算不符判 trimmed-mismatch;
//   声称值等于同尾数缩尾均值(压尾)/原均值/中位数而
//   与重算截尾均值不等时 detail 点名冒充对象。
// - 塌陷与代价:全等样本判 zero-range 不计有效;保留
//   极差为零而原极差非零判 collapsed-retained——截到
//   一点不许包装成稳健。截尾占比、均值漂移 shift=
//   截尾均值-原均值、相对漂移(原均值零恒 null)逐件
//   登记;maxTrimRatio/maxAbsRelativeShift/
//   minRetainedCount 注入才判定,未注入不判定不垫。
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

export type SourceTrimmedMetric =
  | 'latency' | 'throughput' | 'price' | 'count' | 'ratio' | 'score';
export type SourceTrimmedMethod = 'count' | 'proportion';
export type SourceTrimmedStatus = 'active' | 'suspended' | 'withdrawn';

export interface SourceTrimmedUnit {
  seriesId: string;
  sourceId: string;
  collectorId: string;
  calculatorId: string;
  methodRef?: string;
  metric: SourceTrimmedMetric;
  method: SourceTrimmedMethod;
  values: number[];
  declaredSampleCount?: number;
  /** count 法每尾删件数;lowerK/upperK 缺省取 k。 */
  k?: number;
  lowerK?: number;
  upperK?: number;
  /** proportion 法每尾比例 [0,0.5)。 */
  alpha?: number;
  claimedTrimmedMean?: number;
  claimedRetainedCount?: number;
  claimedTrimmedCount?: number;
  claimedRetainedMin?: number;
  claimedRetainedMax?: number;
  claimedStatus: SourceTrimmedStatus;
  subjectDigest: string;
  observedSubjectDigest: string;
  reportRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  issuedAt: string;
  expiresAt: string;
}

export interface SourceTrimmedInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceTrimmedUnit[];
  requiredMetrics?: readonly SourceTrimmedMetric[];
  now: string;
  declaredValidTotal?: number;
  declaredSampleTotal?: number;
}

export interface SourceTrimmedConfig {
  enabled?: boolean;
  minUnits?: number;
  minSamples?: number;
  mismatchTolerance?: number;
  maxTrimRatio?: number;
  maxAbsRelativeShift?: number;
  minRetainedCount?: number;
  maxExpiredRatio?: number;
}

export type SourceTrimmedVerdict =
  | 'clean' | 'compromised' | 'insufficient-data' | 'self-calculated'
  | 'no-method' | 'invalid-report' | 'too-few-samples'
  | 'no-trim' | 'zero-range' | 'collapsed-retained'
  | 'trimmed-mismatch' | 'trim-excess' | 'shift-excess'
  | 'retained-too-few'
  | 'suspended' | 'withdrawn' | 'metric-gap'
  | 'expired-excess' | 'total-mismatch';

export interface SourceTrimmedFinding {
  seriesId: string;
  code: string;
  detail: string;
}

export interface SourceTrimmedStats {
  seriesId: string;
  metric: SourceTrimmedMetric;
  method: SourceTrimmedMethod;
  n: number;
  lowerK: number;
  upperK: number;
  retainedCount: number;
  trimmedCount: number;
  trimRatio: number;
  retainedMin: number;
  retainedMax: number;
  mean: number;
  median: number;
  winsorizedMean: number;
  trimmedMean: number;
  shift: number;
  relativeShift: number | null;
  rangeBefore: number;
  rangeRetained: number;
  valid: boolean;
}

export interface SourceTrimmedReport {
  sourceId: string;
  verdict: SourceTrimmedVerdict;
  unitCount: number;
  validCount: number;
  sampleTotal: number;
  expiredCount: number;
  expiredRatio: number | null;
  selfCalculatedCount: number;
  noMethodCount: number;
  invalidCount: number;
  tooFewCount: number;
  noTrimCount: number;
  zeroRangeCount: number;
  collapsedCount: number;
  mismatchCount: number;
  trimExcessCount: number;
  shiftExcessCount: number;
  retainedTooFewCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  coveredMetrics: SourceTrimmedMetric[];
  missingMetrics: SourceTrimmedMetric[];
  stats: SourceTrimmedStats[];
  findings: SourceTrimmedFinding[];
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
const METHODS: readonly string[] = ['count', 'proportion'];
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
function reqStr(v: unknown, name: string): string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`${name} 必填`);
  return v;
}
function parseTime(v: string, name: string): number {
  const t = Date.parse(reqStr(v, name));
  if (Number.isNaN(t)) throw new Error(`${name} 时刻不合法`);
  return t;
}

export function evaluateSourceTrimmedMean(
  input: SourceTrimmedInput,
  config: SourceTrimmedConfig = {},
): SourceTrimmedReport {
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
  if (config.minRetainedCount !== undefined &&
    (!Number.isInteger(config.minRetainedCount) || config.minRetainedCount < 1))
    throw new Error('minRetainedCount 须正整数');
  for (const [name, v] of [
    ['maxTrimRatio', config.maxTrimRatio],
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

  const findings: SourceTrimmedFinding[] = [];
  const stats: SourceTrimmedStats[] = [];
  const seen = new Set<string>();
  let validCount = 0, sampleTotal = 0, expiredCount = 0;
  let selfCount = 0, noMethodCount = 0, invalidCount = 0, tooFewCount = 0;
  let noTrimCount = 0, zeroRangeCount = 0, collapsedCount = 0;
  let mismatchCount = 0, trimExcessCount = 0, shiftExcessCount = 0;
  let retainedTooFewCount = 0;
  let suspendedCount = 0, withdrawnCount = 0, compromisedCount = 0;
  const covered = new Set<SourceTrimmedMetric>();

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
      ['claimedTrimmedMean', u.claimedTrimmedMean],
      ['claimedRetainedMin', u.claimedRetainedMin],
      ['claimedRetainedMax', u.claimedRetainedMax],
    ] as const) {
      if (v !== undefined && !Number.isFinite(v))
        throw new Error(`${name} 须有限: ${seriesId}`);
    }
    for (const [name, v] of [
      ['claimedRetainedCount', u.claimedRetainedCount],
      ['claimedTrimmedCount', u.claimedTrimmedCount],
    ] as const) {
      if (v !== undefined && (!Number.isInteger(v) || v < 0))
        throw new Error(`${name} 须非负整数: ${seriesId}`);
    }

    const n = u.values.length;
    sampleTotal += n;
    const sorted = [...u.values].sort((a, b) => a - b);

    let lowerK: number;
    let upperK: number;
    if (u.method === 'count') {
      const lk = u.lowerK ?? u.k;
      const uk = u.upperK ?? u.k;
      if (lk === undefined || uk === undefined)
        throw new Error(`count 法须 k 或 lowerK/upperK: ${seriesId}`);
      if (!Number.isInteger(lk) || lk < 0 || !Number.isInteger(uk) || uk < 0)
        throw new Error(`k 须非负整数: ${seriesId}`);
      lowerK = lk; upperK = uk;
    } else {
      if (u.alpha === undefined || !Number.isFinite(u.alpha) ||
        u.alpha < 0 || u.alpha >= 0.5)
        throw new Error(`alpha 须在 [0,0.5): ${seriesId}`);
      const k = Math.floor(u.alpha * n);
      lowerK = k; upperK = k;
    }
    if (lowerK + upperK >= n)
      throw new Error(`双尾件数须小于样本数: ${seriesId}`);

    const retained = sorted.slice(lowerK, n - upperK);
    const retainedCount = retained.length;
    const trimmedCount = lowerK + upperK;
    const retainedMin = retained[0];
    const retainedMax = retained[retainedCount - 1];
    const mean = meanOf(u.values);
    const median = medianOf(sorted);
    const trimmedMean = meanOf(retained);
    // 同尾数缩尾均值(压尾不删),只作冒充对照登记。
    const winsorizedMean = meanOf(u.values.map((v) =>
      Math.min(Math.max(v, retainedMin), retainedMax)));
    const rangeBefore = sorted[n - 1] - sorted[0];
    const rangeRetained = retainedMax - retainedMin;
    const shift = trimmedMean - mean;
    const relativeShift = mean !== 0 ? shift / Math.abs(mean) : null;
    const trimRatio = trimmedCount / n;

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
    if (trimmedCount === 0 && rangeBefore > 0) {
      noTrimCount += 1;
      flag('no-trim', '双尾皆零,没截尾不挂截尾名');
    }
    if (rangeBefore === 0) {
      zeroRangeCount += 1; flag('zero-range', '全等样本,截尾无意义');
    } else if (rangeRetained === 0) {
      collapsedCount += 1;
      flag('collapsed-retained', '保留极差为零,截到一点不冒充稳健');
    }

    const mismatches: string[] = [];
    if (u.claimedTrimmedMean !== undefined &&
      relDiff(u.claimedTrimmedMean, trimmedMean) > tol) {
      let detail = `声称截尾均值 ${u.claimedTrimmedMean} 与重算 ${trimmedMean} 不符`;
      const c = u.claimedTrimmedMean;
      if (relDiff(c, winsorizedMean) <= tol)
        detail += ';声称值等于缩尾均值(压尾),冒充截尾(删尾)';
      else if (relDiff(c, mean) <= tol)
        detail += ';声称值等于原均值,冒充截尾均值';
      else if (relDiff(c, median) <= tol)
        detail += ';声称值等于中位数,冒充截尾均值';
      mismatches.push(detail);
    }
    if (u.claimedRetainedCount !== undefined &&
      u.claimedRetainedCount !== retainedCount)
      mismatches.push(
        `声称保留件数 ${u.claimedRetainedCount} 与重算 ${retainedCount} 不符`);
    if (u.claimedTrimmedCount !== undefined &&
      u.claimedTrimmedCount !== trimmedCount)
      mismatches.push(
        `声称截尾件数 ${u.claimedTrimmedCount} 与重算 ${trimmedCount} 不符`);
    if (u.claimedRetainedMin !== undefined &&
      relDiff(u.claimedRetainedMin, retainedMin) > tol)
      mismatches.push(
        `声称保留下界 ${u.claimedRetainedMin} 与重算 ${retainedMin} 不符`);
    if (u.claimedRetainedMax !== undefined &&
      relDiff(u.claimedRetainedMax, retainedMax) > tol)
      mismatches.push(
        `声称保留上界 ${u.claimedRetainedMax} 与重算 ${retainedMax} 不符`);
    if (mismatches.length) {
      mismatchCount += 1;
      for (const d of mismatches) flag('trimmed-mismatch', d);
    }
    if (config.maxTrimRatio !== undefined &&
      trimRatio > config.maxTrimRatio) {
      trimExcessCount += 1;
      flag('trim-excess', `截尾占比 ${trimRatio} 超上限 ${config.maxTrimRatio}`);
    }
    if (config.maxAbsRelativeShift !== undefined &&
      relativeShift !== null &&
      Math.abs(relativeShift) > config.maxAbsRelativeShift) {
      shiftExcessCount += 1;
      flag('shift-excess',
        `相对漂移 ${relativeShift} 超上限 ${config.maxAbsRelativeShift}`);
    }
    if (config.minRetainedCount !== undefined &&
      retainedCount < config.minRetainedCount) {
      retainedTooFewCount += 1;
      flag('retained-too-few',
        `保留件数 ${retainedCount} 低于下限 ${config.minRetainedCount}`);
    }

    stats.push({
      seriesId, metric: u.metric, method: u.method, n,
      lowerK, upperK, retainedCount, trimmedCount, trimRatio,
      retainedMin, retainedMax,
      mean, median, winsorizedMean, trimmedMean,
      shift, relativeShift, rangeBefore, rangeRetained, valid,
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

  let verdict: SourceTrimmedVerdict = 'clean';
  if (compromisedCount) verdict = 'compromised';
  else if (unitCount === 0 || input.requiredMetrics === undefined ||
    (config.minUnits !== undefined && unitCount < config.minUnits))
    verdict = 'insufficient-data';
  else if (selfCount) verdict = 'self-calculated';
  else if (noMethodCount) verdict = 'no-method';
  else if (invalidCount) verdict = 'invalid-report';
  else if (tooFewCount) verdict = 'too-few-samples';
  else if (noTrimCount) verdict = 'no-trim';
  else if (zeroRangeCount) verdict = 'zero-range';
  else if (collapsedCount) verdict = 'collapsed-retained';
  else if (mismatchCount) verdict = 'trimmed-mismatch';
  else if (trimExcessCount) verdict = 'trim-excess';
  else if (shiftExcessCount) verdict = 'shift-excess';
  else if (retainedTooFewCount) verdict = 'retained-too-few';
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
    noTrimCount, zeroRangeCount, collapsedCount,
    mismatchCount, trimExcessCount, shiftExcessCount,
    retainedTooFewCount,
    suspendedCount, withdrawnCount,
    coveredMetrics: [...covered], missingMetrics,
    stats, findings,
    declaredValidTotalMatches, declaredSampleTotalMatches,
    fetchAllowed: false,
    passed: config.enabled === true && clean,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertSourceTrimmedMeanPassed(
  report: SourceTrimmedReport,
): void {
  if (!report.passed)
    throw new Error(
      `源截尾均值未通过: ${report.sourceId} verdict=${report.verdict}`);
}
