// 意义引擎源峰度口径 · 真接线新功能片 (liudi-new-s2w156-1225, 2026-12-25)
//
// 管"源报的一组数尾巴有多重、峰有多尖算不算数":与偏度
// 分工——偏度管不对称往哪边偏,本片管尾重本身——峰度
// 定义有没有混用冒充(Pearson 原始值正态=3、超额值正态
// =0、校正 Fisher、Moors 八分位四定义互不冒充)、声称
// 峰度与样本重算对不对版、形态(尖峰/常峰/平峰)有没有
// 报反、零方差时峰度未定义有没有拿零或三冒充常峰。
// 阈值未注入恒不判定不垫;分母为零恒 null。只登记指针
// 不查外部登记簿。
// - 样本先行:每件 values 须有限数;件数低于 minSamples
//   (可配,默认 5)判 too-few-samples 不计有效——四阶矩
//   对样本数极敏感,几个数算出的峰度不许冒充尾重。空
//   values 直接抛;声明样本数与长度对不上直接抛(剔极端
//   值重算冒充原峰度恒挡)。
// - 四定义逐件重算,定义混用恒挡:pearson 原始峰度
//   m4/m2^2(mk 为 k 阶中心矩,除 n,正态=3);excess 超额
//   峰度 m4/m2^2-3(正态=0);adjusted 校正 Fisher
//   G2=((n-1)/((n-2)(n-3)))·((n+1)g2+6),g2 为超额峰度,
//   n<4 恒 null;moors 八分位峰度
//   ((E7-E5)+(E3-E1))/(E6-E2),分位数线性插值。声称
//   claimedKurtosis 给了与所声明定义重算相对差超
//   mismatchTolerance 判 kurtosis-mismatch——拿原始值
//   冒充超额值(差 3)或反之对不上即点名。重算 null 而
//   声称有值同样 mismatch。
// - 未定义不冒充常峰:零方差(全等)或 Moors 分母
//   E6=E2 时该定义峰度恒 null,判 undefined-kurtosis
//   不计有效——纹丝不动不是常峰,是没形状可判;单样本
//   归 too-few 不判未定义。
// - 形态对版:由超额等价值定 shape(leptokurtic 尖峰/
//   mesokurtic 常峰/platykurtic 平峰,|excess|≤
//   mesoTolerance 判 mesokurtic,容差可配默认 1e-12;
//   pearson 减 3、excess 本身、adjusted 本身为超额等价
//   值;moors 无正态零点对照,超额等价值与形态恒 null,
//   声称形态同样 shape-mismatch)。声称 claimedShape
//   与重算不符判 shape-mismatch——尖峰报成平峰是把
//   尾重方向报反,不算数。
// - 超额上限:maxAbsExcessKurtosis 注入才判
//   kurtosis-excess(|超额等价值| 超限逐件点名,moors
//   无超额等价值不判定),未注入不判定不垫。
// - 尾部分账:beyondTwoStdShare=|x-mean|>2std 占比、
//   beyondThreeStdShare 同理 3std 逐件重算登记,std=0
//   恒 null;只登记不判定,尾部占比与峰度对不上时以
//   重算峰度为准不改判。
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
//   metric/definition/shape/status、坏数值直接抛。
// - 默认关 fail-closed:enabled 默认 false,fetchAllowed
//   恒 false、passed 恒 false、断言恒抛。不真抓不碰
//   D1;delivered=false accepted=false price=null
//   chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数未独立核验,不进账。

export type SourceKurtosisMetric =
  | 'latency'
  | 'throughput'
  | 'price'
  | 'count'
  | 'ratio'
  | 'score';

export type SourceKurtosisDefinition =
  | 'pearson'
  | 'excess'
  | 'adjusted'
  | 'moors';

export type SourceKurtosisShape =
  | 'leptokurtic'
  | 'mesokurtic'
  | 'platykurtic';
export type SourceKurtosisStatus = 'active' | 'suspended' | 'withdrawn';

export interface SourceKurtosisUnit {
  seriesId: string;
  sourceId: string;
  collectorId: string;
  calculatorId: string;
  methodRef?: string;
  metric: SourceKurtosisMetric;
  definition: SourceKurtosisDefinition;
  values: number[];
  declaredSampleCount?: number;
  claimedKurtosis?: number;
  claimedShape?: SourceKurtosisShape;
  claimedStatus: SourceKurtosisStatus;
  subjectDigest: string;
  observedSubjectDigest: string;
  reportRef?: string;
  suspensionRef?: string;
  withdrawalRef?: string;
  issuedAt: string;
  expiresAt: string;
}

export interface SourceKurtosisInput {
  sourceId: string;
  sourceOwnerId: string;
  units: SourceKurtosisUnit[];
  requiredMetrics?: readonly SourceKurtosisMetric[];
  now: string;
  declaredValidTotal?: number;
  declaredSampleTotal?: number;
}

export interface SourceKurtosisConfig {
  enabled?: boolean;
  minUnits?: number;
  minSamples?: number;
  mismatchTolerance?: number;
  mesoTolerance?: number;
  maxAbsExcessKurtosis?: number;
  maxExpiredRatio?: number;
}

export type SourceKurtosisVerdict =
  | 'clean'
  | 'compromised'
  | 'insufficient-data'
  | 'self-calculated'
  | 'no-method'
  | 'invalid-report'
  | 'too-few-samples'
  | 'undefined-kurtosis'
  | 'kurtosis-mismatch'
  | 'shape-mismatch'
  | 'kurtosis-excess'
  | 'suspended'
  | 'withdrawn'
  | 'metric-gap'
  | 'expired-excess'
  | 'total-mismatch';

export interface SourceKurtosisFinding {
  seriesId: string;
  code: string;
  detail: string;
}

export interface SourceKurtosisStats {
  seriesId: string;
  metric: SourceKurtosisMetric;
  definition: SourceKurtosisDefinition;
  n: number;
  mean: number;
  median: number;
  std: number;
  kurtosis: number | null;
  excessKurtosis: number | null;
  shape: SourceKurtosisShape | null;
  beyondTwoStdShare: number | null;
  beyondThreeStdShare: number | null;
  valid: boolean;
}

export interface SourceKurtosisReport {
  sourceId: string;
  verdict: SourceKurtosisVerdict;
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
  shapeMismatchCount: number;
  excessCount: number;
  suspendedCount: number;
  withdrawnCount: number;
  coveredMetrics: SourceKurtosisMetric[];
  missingMetrics: SourceKurtosisMetric[];
  stats: SourceKurtosisStats[];
  findings: SourceKurtosisFinding[];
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
  'pearson', 'excess', 'adjusted', 'moors',
];
const SHAPES: readonly string[] = [
  'leptokurtic', 'mesokurtic', 'platykurtic',
];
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

export function assessSourceKurtosis(
  input: SourceKurtosisInput,
  config: SourceKurtosisConfig = {},
): SourceKurtosisReport {
  const now = Date.parse(input.now);
  if (!Number.isFinite(now)) throw new Error('bad now');
  const tol = config.mismatchTolerance ?? 1e-9;
  const symTol = config.mesoTolerance ?? 1e-12;
  const minSamples = config.minSamples ?? 5;
  if (
    !(tol >= 0) ||
    !(symTol >= 0) ||
    !Number.isInteger(minSamples) ||
    minSamples < 1
  ) {
    throw new Error('bad config');
  }
  const findings: SourceKurtosisFinding[] = [];
  const stats: SourceKurtosisStats[] = [];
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
  let shapeMismatchCount = 0;
  let excessCount = 0;
  let suspendedCount = 0;
  let withdrawnCount = 0;
  let compromised = false;
  const covered = new Set<SourceKurtosisMetric>();

  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) throw new Error('foreign source unit');
    if (seen.has(u.seriesId)) throw new Error(`duplicate seriesId ${u.seriesId}`);
    seen.add(u.seriesId);
    if (!METRICS.includes(u.metric)) throw new Error('unknown metric');
    if (!DEFINITIONS.includes(u.definition)) {
      throw new Error('unknown definition');
    }
    if (
      u.claimedShape !== undefined &&
      !SHAPES.includes(u.claimedShape)
    ) {
      throw new Error('unknown shape');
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
    if (u.claimedKurtosis !== undefined && !Number.isFinite(u.claimedKurtosis)) {
      throw new Error('bad claimed kurtosis');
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
    const m4 = sorted.reduce((s, v) => s + (v - mean) ** 4, 0) / n;
    const std = Math.sqrt(m2);
    const oct = (k: number) => quantile(sorted, k / 8);

    let kurtosis: number | null;
    let excessKurtosis: number | null;
    if (u.definition === 'pearson') {
      kurtosis = m2 === 0 ? null : m4 / m2 ** 2;
      excessKurtosis = kurtosis === null ? null : kurtosis - 3;
    } else if (u.definition === 'excess') {
      kurtosis = m2 === 0 ? null : m4 / m2 ** 2 - 3;
      excessKurtosis = kurtosis;
    } else if (u.definition === 'adjusted') {
      kurtosis =
        m2 === 0 || n < 4
          ? null
          : ((n - 1) / ((n - 2) * (n - 3))) *
            ((n + 1) * (m4 / m2 ** 2 - 3) + 6);
      excessKurtosis = kurtosis;
    } else {
      const denom = oct(6) - oct(2);
      kurtosis =
        denom === 0
          ? null
          : (oct(7) - oct(5) + (oct(3) - oct(1))) / denom;
      excessKurtosis = null;
    }
    const shape: SourceKurtosisShape | null =
      excessKurtosis === null
        ? null
        : Math.abs(excessKurtosis) <= symTol
          ? 'mesokurtic'
          : excessKurtosis > 0
            ? 'leptokurtic'
            : 'platykurtic';
    const beyond = (k: number): number | null =>
      std === 0
        ? null
        : sorted.filter((v) => Math.abs(v - mean) > k * std).length / n;
    const beyondTwoStdShare = beyond(2);
    const beyondThreeStdShare = beyond(3);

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
    if (n > 1 && kurtosis === null) {
      undefinedCount += 1;
      flag(
        'undefined-kurtosis',
        `${u.definition} kurtosis undefined (zero denominator)`,
      );
    }
    if (
      u.claimedKurtosis !== undefined &&
      (kurtosis === null || relDiff(u.claimedKurtosis, kurtosis) > tol)
    ) {
      mismatchCount += 1;
      flag(
        'kurtosis-mismatch',
        `claimed ${u.claimedKurtosis} vs recomputed ${kurtosis} (${u.definition})`,
      );
    }
    if (
      u.claimedShape !== undefined &&
      u.claimedShape !== shape
    ) {
      shapeMismatchCount += 1;
      flag(
        'shape-mismatch',
        `claimed ${u.claimedShape} vs recomputed ${shape}`,
      );
    }
    if (
      config.maxAbsExcessKurtosis !== undefined &&
      excessKurtosis !== null &&
      Math.abs(excessKurtosis) > config.maxAbsExcessKurtosis
    ) {
      excessCount += 1;
      flag(
        'kurtosis-excess',
        `|excessKurtosis| ${Math.abs(excessKurtosis)} over ${config.maxAbsExcessKurtosis}`,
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
      kurtosis,
      excessKurtosis,
      shape,
      beyondTwoStdShare,
      beyondThreeStdShare,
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

  let verdict: SourceKurtosisVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (selfCalculatedCount > 0) verdict = 'self-calculated';
  else if (noMethodCount > 0) verdict = 'no-method';
  else if (invalidCount > 0) verdict = 'invalid-report';
  else if (tooFewCount > 0) verdict = 'too-few-samples';
  else if (undefinedCount > 0) verdict = 'undefined-kurtosis';
  else if (mismatchCount > 0) verdict = 'kurtosis-mismatch';
  else if (shapeMismatchCount > 0) verdict = 'shape-mismatch';
  else if (excessCount > 0) verdict = 'kurtosis-excess';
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
    shapeMismatchCount,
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

export function assertSourceKurtosisClean(
  report: SourceKurtosisReport,
): void {
  if (!report.passed) {
    throw new Error(`source kurtosis not clean: ${report.verdict}`);
  }
}
