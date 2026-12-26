// 意义引擎源百分位秩口径 · 真接线新功能片 (liudi-new-s2w159-1225, 2026-12-25)
//
// 管"源报的某个值在一组数里的百分位秩算不算数":与
// 分位数分工——分位数管给定 q 求值,本片管给定值求
// 百分位——定义有没有混用冒充(严格小于/小于等于/
// 中秩/绘图位置四定义同值不同秩,尤其并列值时差
// 最大)、秩 0/100 端点有没有拿极值冒充分布位置、
// 样本太少时秩粒度太粗冒充精细百分位、声称秩与
// 样本重算对不对版(0-1 小数冒充 0-100 百分位亦
// 对不上)。阈值未注入恒不判定不垫;只登记指针不查
// 外部登记簿。
// - 样本先行:values 与 value 须有限数;低于
//   minSamples(可配,默认 4)判 too-few-samples 不计
//   有效。空 values、声明样本数与长度对不上直接抛
//   (剔极端值重算冒充原秩恒挡)。
// - 四定义逐件重算,方法混用恒挡:below=严格小于
//   value 的个数、equal=等于个数、atOrBelow=below+
//   equal;strict=100·below/n;weak=100·atOrBelow/n;
//   midrank=100·(below+0.5·equal)/n(并列取中);
//   plotting=100·atOrBelow/(n+1)(绘图位置,恒不触
//   0/100)。声称 claimedRank 与所声明定义重算相对
//   差超 mismatchTolerance 判 rank-mismatch——拿
//   weak 冒充 strict、拿 0-1 小数冒充百分位对不上
//   即点名。
// - 端点不冒充分布位置:重算秩 ≤0 或 ≥100 判
//   endpoint-rank 不计有效——样本最小/最大是极值,
//   不许包装成"第 0/100 百分位"结论;重算值照常登记。
// - 粒度:maxGranularity 注入才判 coarse-rank——
//   granularity=100/n 超注入上限逐件点名(样本太少,
//   一格好几个百分点);未注入不判定不垫,granularity
//   照常登记。
// - 并列与在样分账:below/equal/above、inSample
//   (equal>0)逐件重算登记,只登记不判定——样本外
//   值的秩合法,不冒充样本内并列即可。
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
//   metric/method/status、坏 value、坏数值直接抛。
// - 默认关 fail-closed:enabled 默认 false,fetchAllowed
//   恒 false、passed 恒 false、断言恒抛。不真抓不碰
//   D1;delivered=false accepted=false price=null
//   chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数未独立核验,不进账。

export type SourcePercentileRankMetric =
  | 'latency' | 'throughput' | 'price' | 'count' | 'ratio' | 'score';
export type SourcePercentileRankMethod =
  | 'strict' | 'weak' | 'midrank' | 'plotting';
export type SourcePercentileRankStatus = 'active' | 'suspended' | 'withdrawn';

export interface SourcePercentileRankUnit {
  seriesId: string;
  sourceId: string;
  collectorId: string;
  calculatorId: string;
  methodRef?: string;
  metric: SourcePercentileRankMetric;
  method: SourcePercentileRankMethod;
  value: number;
  values: number[];
  declaredSampleCount?: number;
  claimedRank?: number;
  claimedStatus: SourcePercentileRankStatus;
  subjectDigest: string;
  observedSubjectDigest: string;
  reportRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  issuedAt: string;
  expiresAt: string;
}

export interface SourcePercentileRankInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourcePercentileRankUnit[];
  requiredMetrics?: readonly SourcePercentileRankMetric[];
  now: string;
  declaredValidTotal?: number;
  declaredSampleTotal?: number;
}

export interface SourcePercentileRankConfig {
  enabled?: boolean;
  minUnits?: number;
  minSamples?: number;
  mismatchTolerance?: number;
  maxGranularity?: number;
  maxExpiredRatio?: number;
}

export type SourcePercentileRankVerdict =
  | 'clean' | 'compromised' | 'insufficient-data' | 'self-calculated'
  | 'no-method' | 'invalid-report' | 'too-few-samples'
  | 'endpoint-rank' | 'rank-mismatch' | 'coarse-rank'
  | 'suspended' | 'withdrawn' | 'metric-gap' | 'expired-excess'
  | 'total-mismatch';

export interface SourcePercentileRankFinding {
  seriesId: string;
  code: string;
  detail: string;
}

export interface SourcePercentileRankStats {
  seriesId: string;
  metric: SourcePercentileRankMetric;
  method: SourcePercentileRankMethod;
  value: number;
  n: number;
  rank: number;
  below: number;
  equal: number;
  above: number;
  inSample: boolean;
  granularity: number;
  min: number;
  max: number;
  valid: boolean;
}

export interface SourcePercentileRankReport {
  sourceId: string;
  verdict: SourcePercentileRankVerdict;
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
  coarseCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  coveredMetrics: SourcePercentileRankMetric[];
  missingMetrics: SourcePercentileRankMetric[];
  stats: SourcePercentileRankStats[];
  findings: SourcePercentileRankFinding[];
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
const METHODS: readonly string[] = ['strict', 'weak', 'midrank', 'plotting'];
const DIGEST = /^[0-9a-f]{64}$/;

function relDiff(a: number, b: number): number {
  const denom = Math.max(Math.abs(a), Math.abs(b));
  return denom === 0 ? 0 : Math.abs(a - b) / denom;
}

export function assessSourcePercentileRank(
  input: SourcePercentileRankInput,
  config: SourcePercentileRankConfig = {},
): SourcePercentileRankReport {
  const now = Date.parse(input.now);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const tol = config.mismatchTolerance ?? 1e-9;
  const minSamples = config.minSamples ?? 4;
  if (!(tol >= 0) || !Number.isInteger(minSamples) || minSamples < 1) {
    throw new Error('bad config');
  }
  const findings: SourcePercentileRankFinding[] = [];
  const stats: SourcePercentileRankStats[] = [];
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
  let coarseCount = 0;
  let suspendedCount = 0;
  let withdrawnCount = 0;
  let compromised = false;
  const covered = new Set<SourcePercentileRankMetric>();

  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) throw new Error('foreign source unit');
    if (seen.has(u.seriesId)) throw new Error(`duplicate seriesId ${u.seriesId}`);
    seen.add(u.seriesId);
    if (!METRICS.includes(u.metric)) throw new Error('unknown metric');
    if (!METHODS.includes(u.method)) throw new Error('unknown method');
    if (!Number.isFinite(u.value)) throw new Error('bad value');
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
    if (u.claimedRank !== undefined && !Number.isFinite(u.claimedRank)) {
      throw new Error('bad claimed rank');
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
    let below = 0;
    let equal = 0;
    let min = u.values[0];
    let max = u.values[0];
    for (const v of u.values) {
      if (v < u.value) below += 1;
      else if (v === u.value) equal += 1;
      if (v < min) min = v;
      if (v > max) max = v;
    }
    const above = n - below - equal;
    const atOrBelow = below + equal;
    let rank: number;
    if (u.method === 'strict') rank = (100 * below) / n;
    else if (u.method === 'weak') rank = (100 * atOrBelow) / n;
    else if (u.method === 'midrank') rank = (100 * (below + 0.5 * equal)) / n;
    else rank = (100 * atOrBelow) / (n + 1);
    const granularity = 100 / n;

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
    if (rank <= 0 || rank >= 100) {
      endpointCount += 1;
      flag('endpoint-rank', `rank=${rank} is sample extreme, not a distribution position`);
    }
    if (u.claimedRank !== undefined && relDiff(u.claimedRank, rank) > tol) {
      mismatchCount += 1;
      flag(
        'rank-mismatch',
        `claimed ${u.claimedRank} vs recomputed ${rank} (${u.method} value=${u.value})`,
      );
    }
    if (
      config.maxGranularity !== undefined &&
      granularity > config.maxGranularity
    ) {
      coarseCount += 1;
      flag(
        'coarse-rank',
        `granularity ${granularity} above ${config.maxGranularity} (n=${n})`,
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
      value: u.value,
      n,
      rank,
      below,
      equal,
      above,
      inSample: equal > 0,
      granularity,
      min,
      max,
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

  let verdict: SourcePercentileRankVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (selfCalculatedCount > 0) verdict = 'self-calculated';
  else if (noMethodCount > 0) verdict = 'no-method';
  else if (invalidCount > 0) verdict = 'invalid-report';
  else if (tooFewCount > 0) verdict = 'too-few-samples';
  else if (endpointCount > 0) verdict = 'endpoint-rank';
  else if (mismatchCount > 0) verdict = 'rank-mismatch';
  else if (coarseCount > 0) verdict = 'coarse-rank';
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
    coarseCount,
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

export function assertSourcePercentileRankClean(
  report: SourcePercentileRankReport,
): void {
  if (!report.passed) {
    throw new Error(`source percentile rank not clean: ${report.verdict}`);
  }
}
