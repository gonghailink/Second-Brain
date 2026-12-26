// 意义引擎源分位数口径 · 真接线新功能片 (liudi-new-s2w158-1225, 2026-12-25)
//
// 管"源报的一组数的分位数算不算数":与离散度/矩分工——
// 离散度管散多开、矩管幂平均形状,本片管分位本身——
// 定义方法有没有混用冒充(线性插值/下取/上取/最近/
// 中点五定义同 q 不同值)、q=0/1 端点有没有拿最小/
// 最大冒充分布分位、极端分位尾部样本够不够、声称
// 分位值与样本重算对不对版。阈值未注入恒不判定不垫;
// 只登记指针不查外部登记簿。
// - 样本先行:values 须有限数;低于 minSamples(可配,
//   默认 4)判 too-few-samples 不计有效。空 values、
//   声明样本数与长度对不上直接抛(剔极端值重算冒充
//   原分位恒挡)。q 须在 [0,1],越界直接抛。
// - 五定义逐件重算,方法混用恒挡:排序后位置
//   h=(n-1)q;linear 线性插值;lower 取 floor 位;
//   higher 取 ceil 位;nearest 取 round 位;midpoint
//   取 floor/ceil 两位均值。声称 claimedQuantile 与
//   所声明定义重算相对差超 mismatchTolerance 判
//   quantile-mismatch——拿下取冒充线性插值对不上
//   即点名。
// - 端点不冒充分布分位:q=0 即最小值、q=1 即最大值,
//   判 endpoint-quantile 不计有效——极值是极值,不许
//   包装成分位结论;重算值照常登记。
// - 尾部厚度:minTailCount 注入才判 thin-tail——
//   tailCount=n·min(q,1-q) 低于注入下限逐件点名
//   (极端分位由个别样本决定);未注入不判定不垫,
//   tailCount 照常登记。
// - 位置分账:position=h+1(1 起)、min/max 逐件重算
//   登记,只登记不判定。
// - 独立与方法:calculatorId 与 sourceOwnerId 或
//   collectorId 同体判 self-calculated;须 methodRef。
// - 量覆盖:requiredMetrics 未注入 insufficient-data;
//   有效件 metric 并集缺一逐类点名 metric-gap。
// - 效力:expired 不计有效,过期占比分母零恒 null,超
//   maxExpiredRatio 注入才判 expired-excess;suspended/
//   withdrawn 须依据指针;active 须 reportRef。
// - 摘要须 64 位十六进制,不符 compromised 优先一切。
// - 声明对账 declaredValidTotal/declaredSampleTotal
//   注入逐数对版,未注入恒 null。
// - issuedAt 未来、异源、重复 seriesId、未知
//   metric/method/status、坏 q、坏数值直接抛。
// - 默认关 fail-closed:enabled 默认 false,fetchAllowed
//   恒 false、passed 恒 false、断言恒抛。不真抓不碰
//   D1;delivered=false accepted=false price=null
//   chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数未独立核验,不进账。

export type SourceQuantilesMetric =
  | 'latency' | 'throughput' | 'price' | 'count' | 'ratio' | 'score';
export type SourceQuantilesMethod =
  | 'linear' | 'lower' | 'higher' | 'nearest' | 'midpoint';
export type SourceQuantilesStatus = 'active' | 'suspended' | 'withdrawn';

export interface SourceQuantilesUnit {
  seriesId: string;
  sourceId: string;
  collectorId: string;
  calculatorId: string;
  methodRef?: string;
  metric: SourceQuantilesMetric;
  method: SourceQuantilesMethod;
  q: number;
  values: number[];
  declaredSampleCount?: number;
  claimedQuantile?: number;
  claimedStatus: SourceQuantilesStatus;
  subjectDigest: string;
  observedSubjectDigest: string;
  reportRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  issuedAt: string;
  expiresAt: string;
}

export interface SourceQuantilesInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceQuantilesUnit[];
  requiredMetrics?: readonly SourceQuantilesMetric[];
  now: string;
  declaredValidTotal?: number;
  declaredSampleTotal?: number;
}

export interface SourceQuantilesConfig {
  enabled?: boolean;
  minUnits?: number;
  minSamples?: number;
  mismatchTolerance?: number;
  minTailCount?: number;
  maxExpiredRatio?: number;
}

export type SourceQuantilesVerdict =
  | 'clean' | 'compromised' | 'insufficient-data' | 'self-calculated'
  | 'no-method' | 'invalid-report' | 'too-few-samples'
  | 'endpoint-quantile' | 'quantile-mismatch' | 'thin-tail'
  | 'suspended' | 'withdrawn' | 'metric-gap' | 'expired-excess'
  | 'total-mismatch';

export interface SourceQuantilesFinding {
  seriesId: string;
  code: string;
  detail: string;
}

export interface SourceQuantilesStats {
  seriesId: string;
  metric: SourceQuantilesMetric;
  method: SourceQuantilesMethod;
  q: number;
  n: number;
  quantile: number;
  position: number;
  tailCount: number;
  min: number;
  max: number;
  valid: boolean;
}

export interface SourceQuantilesReport {
  sourceId: string;
  verdict: SourceQuantilesVerdict;
  unitCount: number;
  validCount: number;
  sampleTotal: number;
  expiredCount: number;
  expiredRatio: number | null;
  selfCalculatedCount: number;
  noMethodCount: number;
  invalidCount: number;
  tooFewCount: number;
  endpointCount: number;
  mismatchCount: number;
  thinTailCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  coveredMetrics: SourceQuantilesMetric[];
  missingMetrics: SourceQuantilesMetric[];
  stats: SourceQuantilesStats[];
  findings: SourceQuantilesFinding[];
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
const METHODS: readonly string[] = [
  'linear', 'lower', 'higher', 'nearest', 'midpoint',
];
const DIGEST = /^[0-9a-f]{64}$/;

function relDiff(a: number, b: number): number {
  const denom = Math.max(Math.abs(a), Math.abs(b));
  return denom === 0 ? 0 : Math.abs(a - b) / denom;
}

export function assessSourceQuantiles(
  input: SourceQuantilesInput,
  config: SourceQuantilesConfig = {},
): SourceQuantilesReport {
  const now = Date.parse(input.now);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const tol = config.mismatchTolerance ?? 1e-9;
  const minSamples = config.minSamples ?? 4;
  if (!(tol >= 0) || !Number.isInteger(minSamples) || minSamples < 1) {
    throw new Error('bad config');
  }
  const findings: SourceQuantilesFinding[] = [];
  const stats: SourceQuantilesStats[] = [];
  const seen = new Set<string>();
  let validCount = 0;
  let sampleTotal = 0;
  let expiredCount = 0;
  let selfCalculatedCount = 0;
  let noMethodCount = 0;
  let invalidCount = 0;
  let tooFewCount = 0;
  let endpointCount = 0;
  let mismatchCount = 0;
  let thinTailCount = 0;
  let suspendedCount = 0;
  let withdrawnCount = 0;
  let compromised = false;
  const covered = new Set<SourceQuantilesMetric>();

  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) throw new Error('foreign source unit');
    if (seen.has(u.seriesId)) throw new Error(`duplicate seriesId ${u.seriesId}`);
    seen.add(u.seriesId);
    if (!METRICS.includes(u.metric)) throw new Error('unknown metric');
    if (!METHODS.includes(u.method)) throw new Error('unknown method');
    if (!Number.isFinite(u.q) || u.q < 0 || u.q > 1) {
      throw new Error('bad q');
    }
    if (!['active', 'suspended', 'withdrawn'].includes(u.claimedStatus)) {
      throw new Error('unknown status');
    }
    if (!DIGEST.test(u.subjectDigest) || !DIGEST.test(u.observedSubjectDigest)) {
      throw new Error('bad digest');
    }
    if (!Array.isArray(u.values) || u.values.length === 0) {
      throw new Error('empty values');
    }
    for (const v of u.values) {
      if (!Number.isFinite(v)) throw new Error('bad value');
    }
    if (u.claimedQuantile !== undefined && !Number.isFinite(u.claimedQuantile)) {
      throw new Error('bad claimed quantile');
    }
    if (
      u.declaredSampleCount !== undefined &&
      u.declaredSampleCount !== u.values.length
    ) {
      throw new Error('declared sample count mismatch');
    }
    const issued = Date.parse(u.issuedAt);
    const expires = Date.parse(u.expiresAt);
    if (!Number.isFinite(issued) || !Number.isFinite(expires)) {
      throw new Error('bad timestamps');
    }
    if (issued > now) throw new Error('issuedAt in future');
    if (expires <= issued) throw new Error('expiresAt <= issuedAt');

    const n = u.values.length;
    sampleTotal += n;
    const sorted = [...u.values].sort((a, b) => a - b);
    const h = (n - 1) * u.q;
    const lo = Math.floor(h);
    const hi = Math.ceil(h);
    let quantile: number;
    if (u.method === 'linear') {
      quantile = sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
    } else if (u.method === 'lower') {
      quantile = sorted[lo];
    } else if (u.method === 'higher') {
      quantile = sorted[hi];
    } else if (u.method === 'nearest') {
      quantile = sorted[Math.round(h)];
    } else {
      quantile = (sorted[lo] + sorted[hi]) / 2;
    }
    const position = h + 1;
    const tailCount = n * Math.min(u.q, 1 - u.q);

    let valid = true;
    const flag = (code: string, detail: string) => {
      findings.push({ seriesId: u.seriesId, code, detail });
      valid = false;
    };

    if (u.subjectDigest !== u.observedSubjectDigest) {
      compromised = true;
      flag('compromised', 'observed digest differs from bound digest');
    }
    if (
      u.calculatorId === input.sourceOwnerId ||
      u.calculatorId === u.collectorId
    ) {
      selfCalculatedCount += 1;
      flag('self-calculated', 'calculator not independent');
    }
    if (!u.methodRef) {
      noMethodCount += 1;
      flag('no-method', 'methodRef missing');
    }
    if (u.claimedStatus === 'active' && !u.reportRef) {
      invalidCount += 1;
      flag('invalid-report', 'active without reportRef');
    }
    if (u.claimedStatus === 'suspended') {
      if (!u.suspensionRef) {
        invalidCount += 1;
        flag('invalid-report', 'suspended without suspensionRef');
      } else {
        suspendedCount += 1;
        flag('suspended', 'suspended with basis, not valid');
      }
    }
    if (u.claimedStatus === 'withdrawn') {
      if (!u.withdrawalRef) {
        invalidCount += 1;
        flag('invalid-report', 'withdrawn without withdrawalRef');
      } else {
        withdrawnCount += 1;
        flag('withdrawn', 'withdrawn with basis, not valid');
      }
    }
    if (expires <= now) {
      expiredCount += 1;
      flag('expired', 'report expired');
    }
    if (n < minSamples) {
      tooFewCount += 1;
      flag('too-few-samples', `n=${n} minSamples=${minSamples}`);
    }
    if (u.q === 0 || u.q === 1) {
      endpointCount += 1;
      flag('endpoint-quantile', `q=${u.q} is min/max, not a distribution quantile`);
    }
    if (
      u.claimedQuantile !== undefined &&
      relDiff(u.claimedQuantile, quantile) > tol
    ) {
      mismatchCount += 1;
      flag(
        'quantile-mismatch',
        `claimed ${u.claimedQuantile} vs recomputed ${quantile} (${u.method} q=${u.q})`,
      );
    }
    if (
      config.minTailCount !== undefined &&
      tailCount < config.minTailCount
    ) {
      thinTailCount += 1;
      flag(
        'thin-tail',
        `tailCount ${tailCount} below ${config.minTailCount} (q=${u.q} n=${n})`,
      );
    }

    if (valid) {
      validCount += 1;
      covered.add(u.metric);
    }
    stats.push({
      seriesId: u.seriesId,
      metric: u.metric,
      method: u.method,
      q: u.q,
      n,
      quantile,
      position,
      tailCount,
      min: sorted[0],
      max: sorted[n - 1],
      valid,
    });
  }

  const unitCount = input.units.length;
  const expiredRatio = unitCount === 0 ? null : expiredCount / unitCount;
  const coveredMetrics = [...covered];
  const missingMetrics =
    input.requiredMetrics === undefined
      ? []
      : input.requiredMetrics.filter((m) => !covered.has(m));
  for (const m of missingMetrics) {
    findings.push({ seriesId: '-', code: 'metric-gap', detail: m });
  }
  const declaredValidTotalMatches =
    input.declaredValidTotal === undefined
      ? null
      : input.declaredValidTotal === validCount;
  const declaredSampleTotalMatches =
    input.declaredSampleTotal === undefined
      ? null
      : input.declaredSampleTotal === sampleTotal;
  const insufficient =
    unitCount < (config.minUnits ?? 1) || input.requiredMetrics === undefined;
  const expiredExcess =
    config.maxExpiredRatio !== undefined &&
    expiredRatio !== null &&
    expiredRatio > config.maxExpiredRatio;

  let verdict: SourceQuantilesVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (selfCalculatedCount > 0) verdict = 'self-calculated';
  else if (noMethodCount > 0) verdict = 'no-method';
  else if (invalidCount > 0) verdict = 'invalid-report';
  else if (tooFewCount > 0) verdict = 'too-few-samples';
  else if (endpointCount > 0) verdict = 'endpoint-quantile';
  else if (mismatchCount > 0) verdict = 'quantile-mismatch';
  else if (thinTailCount > 0) verdict = 'thin-tail';
  else if (suspendedCount > 0) verdict = 'suspended';
  else if (withdrawnCount > 0) verdict = 'withdrawn';
  else if (missingMetrics.length > 0) verdict = 'metric-gap';
  else if (expiredExcess) verdict = 'expired-excess';
  else if (
    declaredValidTotalMatches === false ||
    declaredSampleTotalMatches === false
  ) {
    verdict = 'total-mismatch';
  }

  const enabled = config.enabled === true;
  return {
    sourceId: input.sourceId,
    verdict,
    unitCount,
    validCount,
    sampleTotal,
    expiredCount,
    expiredRatio,
    selfCalculatedCount,
    noMethodCount,
    invalidCount,
    tooFewCount,
    endpointCount,
    mismatchCount,
    thinTailCount,
    suspendedCount,
    withdrawnCount,
    coveredMetrics,
    missingMetrics,
    stats,
    findings,
    declaredValidTotalMatches,
    declaredSampleTotalMatches,
    fetchAllowed: false,
    passed: enabled && verdict === 'clean',
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceQuantilesClean(
  report: SourceQuantilesReport,
): void {
  if (!report.passed) {
    throw new Error(`source quantiles not clean: ${report.verdict}`);
  }
}
