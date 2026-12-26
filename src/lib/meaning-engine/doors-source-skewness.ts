// 意义引擎源偏度口径 · 真接线新功能片 (liudi-new-s2w155-1225, 2026-12-25)
//
// 管"源报的一组数往哪边偏、偏多少算不算数":与离散度
// 分工——离散度管散多开(极差/四分位距/标准差/变异系数),
// 本片管不对称本身——偏度定义有没有混用冒充、声称偏度
// 与样本重算对不对版、方向(左偏/右偏/对称)有没有报反、
// 零方差时偏度未定义有没有拿零冒充对称。阈值未注入恒不
// 判定不垫;分母为零恒 null 不冒充零。只登记指针不查
// 外部登记簿。
// - 样本先行:每件 values 须有限数;件数低于 minSamples
//   (可配,默认 4)判 too-few-samples 不计有效——三个数
//   算出的偏度不许冒充分布形状。空 values 直接抛;声明
//   样本数与 values 长度对不上直接抛(剔尾重算冒充原
//   偏度恒挡)。
// - 四定义逐件重算,定义混用恒挡:moment 矩偏度
//   g1=m3/m2^1.5(mk 为 k 阶中心矩,除 n);adjusted 校正
//   Fisher-Pearson G1=g1·√(n(n-1))/(n-2),n<3 恒 null;
//   pearson-median 3(mean-median)/std(std 为总体标准差);
//   bowley 四分位偏度 (q3+q1-2·median)/(q3-q1),分位数
//   线性插值。声称 claimedSkewness 给了与所声明定义
//   重算相对差超 mismatchTolerance(可配)判
//   skewness-mismatch 不计有效——拿矩偏度冒充 Bowley
//   (或反之)对不上即点名。重算为 null 而声称有值同样
//   mismatch。
// - 未定义不冒充对称:零方差(全等)或 Bowley 分母
//   q3=q1 时该定义偏度恒 null,判 undefined-skewness
//   不计有效——纹丝不动不是对称,是没形状可判;单样本
//   归 too-few 不判未定义。
// - 方向对版:由重算偏度符号定 direction(left/right/
//   symmetric,|skew|≤symmetryTolerance 判 symmetric,
//   容差可配默认 1e-12);声称 claimedDirection 给了与
//   重算方向不符判 direction-mismatch——右偏报成左偏
//   是把尾巴方向报反,不算数。偏度 null 时方向恒 null,
//   声称方向同样 mismatch。
// - 偏度上限:maxAbsSkewness 注入才判 skewness-excess
//   (|skew| 超限逐件点名),未注入不判定不垫——偏多少
//   算过头须注入,不自设门槛。
// - 尾巴分账:upperTail=max-median、lowerTail=
//   median-min 逐件重算登记,tailRatio=upper/lower,
//   lower=0 恒 null;只登记不判定(判定走偏度本体),
//   尾巴长短与偏度方向对不上时以重算偏度为准不改判。
// - 独立与方法:calculatorId 与 sourceOwnerId 或
//   collectorId 同体判 self-calculated 不计有效;有效
//   件须 methodRef 齐全,缺判 no-method。
// - 量覆盖:requiredMetrics 未注入判 insufficient-data
//   不垫;有效件 metric 并集缺一逐类点名 metric-gap。
// - 效力:expired 不计有效逐件点名,过期占比分母零恒
//   null,超 maxExpiredRatio 注入才判 expired-excess;
//   suspended/withdrawn 须依据指针,无依据 invalid,有
//   依据不计有效逐件点名;active 须 reportRef,缺
//   invalid-report。
// - 摘要:subjectDigest/observedSubjectDigest 须 64 位
//   十六进制,坏形直接抛;不符判 compromised 优先一切。
// - 声明对账:declaredValidTotal/declaredSampleTotal
//   注入逐数对版,不等 total-mismatch,未注入恒 null。
// - issuedAt 未来、异源混入、重复 seriesId、未知
//   metric/definition/direction/status、坏数值直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着判读照
//   常但 fetchAllowed 恒 false、passed 恒 false、断言
//   恒抛。本片不真抓不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数
//   未翻。220/221/222 为指挥官报数未独立核验,不进账。

export type SourceSkewnessMetric =
  | 'latency'
  | 'throughput'
  | 'price'
  | 'count'
  | 'ratio'
  | 'score';

export type SourceSkewnessDefinition =
  | 'moment'
  | 'adjusted'
  | 'pearson-median'
  | 'bowley';

export type SourceSkewnessDirection = 'left' | 'right' | 'symmetric';
export type SourceSkewnessStatus = 'active' | 'suspended' | 'withdrawn';

export interface SourceSkewnessUnit {
  seriesId: string;
  sourceId: string;
  collectorId: string;
  calculatorId: string;
  methodRef?: string;
  metric: SourceSkewnessMetric;
  definition: SourceSkewnessDefinition;
  values: number[];
  declaredSampleCount?: number;
  claimedSkewness?: number;
  claimedDirection?: SourceSkewnessDirection;
  claimedStatus: SourceSkewnessStatus;
  subjectDigest: string;
  observedSubjectDigest: string;
  reportRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  issuedAt: string;
  expiresAt: string;
}

export interface SourceSkewnessInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceSkewnessUnit[];
  requiredMetrics?: readonly SourceSkewnessMetric[];
  now: string;
  declaredValidTotal?: number;
  declaredSampleTotal?: number;
}

export interface SourceSkewnessConfig {
  enabled?: boolean;
  minUnits?: number;
  minSamples?: number;
  mismatchTolerance?: number;
  symmetryTolerance?: number;
  maxAbsSkewness?: number;
  maxExpiredRatio?: number;
}

export type SourceSkewnessVerdict =
  | 'clean'
  | 'compromised'
  | 'insufficient-data'
  | 'self-calculated'
  | 'no-method'
  | 'invalid-report'
  | 'too-few-samples'
  | 'undefined-skewness'
  | 'skewness-mismatch'
  | 'direction-mismatch'
  | 'skewness-excess'
  | 'suspended'
  | 'withdrawn'
  | 'metric-gap'
  | 'expired-excess'
  | 'total-mismatch';

export interface SourceSkewnessFinding {
  seriesId: string;
  code: string;
  detail: string;
}

export interface SourceSkewnessStats {
  seriesId: string;
  metric: SourceSkewnessMetric;
  definition: SourceSkewnessDefinition;
  n: number;
  mean: number;
  median: number;
  std: number;
  skewness: number | null;
  direction: SourceSkewnessDirection | null;
  upperTail: number;
  lowerTail: number;
  tailRatio: number | null;
  valid: boolean;
}

export interface SourceSkewnessReport {
  sourceId: string;
  verdict: SourceSkewnessVerdict;
  unitCount: number;
  validCount: number;
  sampleTotal: number;
  expiredCount: number;
  expiredRatio: number | null;
  selfCalculatedCount: number;
  noMethodCount: number;
  invalidCount: number;
  tooFewCount: number;
  undefinedCount: number;
  mismatchCount: number;
  directionMismatchCount: number;
  excessCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  coveredMetrics: SourceSkewnessMetric[];
  missingMetrics: SourceSkewnessMetric[];
  stats: SourceSkewnessStats[];
  findings: SourceSkewnessFinding[];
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
const DEFINITIONS: readonly string[] = [
  'moment', 'adjusted', 'pearson-median', 'bowley',
];
const DIRECTIONS: readonly string[] = ['left', 'right', 'symmetric'];
const DIGEST = /^[0-9a-f]{64}$/;

function quantile(sorted: number[], p: number): number {
  const pos = (sorted.length - 1) * p;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

function relDiff(a: number, b: number): number {
  const denom = Math.max(Math.abs(a), Math.abs(b));
  return denom === 0 ? 0 : Math.abs(a - b) / denom;
}

export function assessSourceSkewness(
  input: SourceSkewnessInput,
  config: SourceSkewnessConfig = {},
): SourceSkewnessReport {
  const now = Date.parse(input.now);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const tol = config.mismatchTolerance ?? 1e-9;
  const symTol = config.symmetryTolerance ?? 1e-12;
  const minSamples = config.minSamples ?? 4;
  if (
    !(tol >= 0) ||
    !(symTol >= 0) ||
    !Number.isInteger(minSamples) ||
    minSamples < 1
  ) {
    throw new Error('bad config');
  }
  const findings: SourceSkewnessFinding[] = [];
  const stats: SourceSkewnessStats[] = [];
  const seen = new Set<string>();
  let validCount = 0;
  let sampleTotal = 0;
  let expiredCount = 0;
  let selfCalculatedCount = 0;
  let noMethodCount = 0;
  let invalidCount = 0;
  let tooFewCount = 0;
  let undefinedCount = 0;
  let mismatchCount = 0;
  let directionMismatchCount = 0;
  let excessCount = 0;
  let suspendedCount = 0;
  let withdrawnCount = 0;
  let compromised = false;
  const covered = new Set<SourceSkewnessMetric>();

  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) throw new Error('foreign source unit');
    if (seen.has(u.seriesId)) throw new Error(`duplicate seriesId ${u.seriesId}`);
    seen.add(u.seriesId);
    if (!METRICS.includes(u.metric)) throw new Error('unknown metric');
    if (!DEFINITIONS.includes(u.definition)) {
      throw new Error('unknown definition');
    }
    if (
      u.claimedDirection !== undefined &&
      !DIRECTIONS.includes(u.claimedDirection)
    ) {
      throw new Error('unknown direction');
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
    if (u.claimedSkewness !== undefined && !Number.isFinite(u.claimedSkewness)) {
      throw new Error('bad claimed skewness');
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

    const sorted = [...u.values].sort((a, b) => a - b);
    const n = sorted.length;
    sampleTotal += n;
    const mean = sorted.reduce((s, v) => s + v, 0) / n;
    const median = quantile(sorted, 0.5);
    const m2 = sorted.reduce((s, v) => s + (v - mean) ** 2, 0) / n;
    const m3 = sorted.reduce((s, v) => s + (v - mean) ** 3, 0) / n;
    const std = Math.sqrt(m2);
    const q1 = quantile(sorted, 0.25);
    const q3 = quantile(sorted, 0.75);

    let skewness: number | null;
    if (u.definition === 'moment') {
      skewness = m2 === 0 ? null : m3 / m2 ** 1.5;
    } else if (u.definition === 'adjusted') {
      skewness =
        m2 === 0 || n < 3
          ? null
          : (m3 / m2 ** 1.5) * Math.sqrt((n * (n - 1))) / (n - 2);
    } else if (u.definition === 'pearson-median') {
      skewness = std === 0 ? null : (3 * (mean - median)) / std;
    } else {
      skewness = q3 === q1 ? null : (q3 + q1 - 2 * median) / (q3 - q1);
    }
    const direction: SourceSkewnessDirection | null =
      skewness === null
        ? null
        : Math.abs(skewness) <= symTol
          ? 'symmetric'
          : skewness > 0
            ? 'right'
            : 'left';
    const upperTail = sorted[n - 1] - median;
    const lowerTail = median - sorted[0];
    const tailRatio = lowerTail === 0 ? null : upperTail / lowerTail;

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
      flag('too-few-samples', `n=${n} below minSamples=${minSamples}`);
    }
    if (n > 1 && skewness === null) {
      undefinedCount += 1;
      flag(
        'undefined-skewness',
        `${u.definition} skewness undefined (zero denominator)`,
      );
    }
    if (
      u.claimedSkewness !== undefined &&
      (skewness === null || relDiff(u.claimedSkewness, skewness) > tol)
    ) {
      mismatchCount += 1;
      flag(
        'skewness-mismatch',
        `claimed ${u.claimedSkewness} vs recomputed ${skewness} (${u.definition})`,
      );
    }
    if (
      u.claimedDirection !== undefined &&
      u.claimedDirection !== direction
    ) {
      directionMismatchCount += 1;
      flag(
        'direction-mismatch',
        `claimed ${u.claimedDirection} vs recomputed ${direction}`,
      );
    }
    if (
      config.maxAbsSkewness !== undefined &&
      skewness !== null &&
      Math.abs(skewness) > config.maxAbsSkewness
    ) {
      excessCount += 1;
      flag(
        'skewness-excess',
        `|skewness| ${Math.abs(skewness)} over ${config.maxAbsSkewness}`,
      );
    }

    if (valid) {
      validCount += 1;
      covered.add(u.metric);
    }
    stats.push({
      seriesId: u.seriesId,
      metric: u.metric,
      definition: u.definition,
      n,
      mean,
      median,
      std,
      skewness,
      direction,
      upperTail,
      lowerTail,
      tailRatio,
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

  let verdict: SourceSkewnessVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (selfCalculatedCount > 0) verdict = 'self-calculated';
  else if (noMethodCount > 0) verdict = 'no-method';
  else if (invalidCount > 0) verdict = 'invalid-report';
  else if (tooFewCount > 0) verdict = 'too-few-samples';
  else if (undefinedCount > 0) verdict = 'undefined-skewness';
  else if (mismatchCount > 0) verdict = 'skewness-mismatch';
  else if (directionMismatchCount > 0) verdict = 'direction-mismatch';
  else if (excessCount > 0) verdict = 'skewness-excess';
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
    undefinedCount,
    mismatchCount,
    directionMismatchCount,
    excessCount,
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

export function assertSourceSkewnessClean(
  report: SourceSkewnessReport,
): void {
  if (!report.passed) {
    throw new Error(`source skewness not clean: ${report.verdict}`);
  }
}
