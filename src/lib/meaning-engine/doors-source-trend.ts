// 意义引擎源趋势口径 · 真接线新功能片 (liudi-new-s2w114-1225, 2026-12-25)
//
// 管"一扇源的指标在往哪走":与慢性片分工——慢性管故障负担
// (占比/次数/单次超长),本片管指标序列方向(成功率/错误率/
// 延迟/吞吐/新鲜滞后/完整率),单点好看不算趋势,平均数不洗白
// 尾段恶化,样本太少/太旧/太跳一律不冒充稳定。
// - 指标登记写死极性:success-rate/throughput/completeness-ratio
//   越高越好,error-rate/latency-ms/freshness-lag-ms 越低越好;
//   登记外指标抛,极性不许调用方自报翻转好坏。
// - 值域按指标硬校验:比率类 0..1、其余非负有限数,越界抛;
//   每样本须 sampleId+evidenceRef+observedAt,重复/异源/异指标/
//   乱序/未来/重复证据直接抛,不双计。
// - 分桶不垫数:回望窗分可配桶数,空桶均值恒 null 逐桶露出,
//   桶覆盖率如实报;样本数/桶覆盖不足判 insufficient-data,
//   趋势量(斜率/相对变化)恒 null 不拿两点连线冒充趋势。
// - 方向双证据:首段(前三分之一)与尾段(后三分之一)均值相对
//   变化 + 全窗线性回归斜率,两者同向才判 improving/worsening,
//   相对变化未达可配门槛判 stable;方向冲突明标
//   direction-conflict 并判 volatile,不挑好看的那条报。
// - 波动单独判:变异系数(标准差/均值)达可配线判 volatile,
//   均值平稳但上下乱跳不算稳定;均值为零时变异系数恒 null,
//   改以极差绝对值露出,不除零垫数。
// - 新鲜与间隔:末样本超龄(可配)点名 stale-samples 恒挡
//   passed,最大样本间隔如实报,旧趋势不冒充当前状态。
// - worsening/volatile 须指挥官复核;worsening 无整治计划引用
//   点名 missing-remediation-plan。
// - 门槛全可配不写死:默认值只是口径起点不冒充定版;坏配置抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常但
//   fetchAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读趋势不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进趋势账。

export type SourceTrendMetric =
  | 'success-rate'
  | 'error-rate'
  | 'latency-ms'
  | 'throughput'
  | 'freshness-lag-ms'
  | 'completeness-ratio';

export const SOURCE_TREND_METRIC_POLARITY: Record<
  SourceTrendMetric,
  'higher-better' | 'lower-better'
> = {
  'success-rate': 'higher-better',
  'error-rate': 'lower-better',
  'latency-ms': 'lower-better',
  throughput: 'higher-better',
  'freshness-lag-ms': 'lower-better',
  'completeness-ratio': 'higher-better',
};

const RATIO_METRICS: ReadonlySet<SourceTrendMetric> = new Set([
  'success-rate',
  'error-rate',
  'completeness-ratio',
]);

export interface SourceTrendSample {
  sampleId: string;
  sourceId: string;
  metric: SourceTrendMetric;
  value: number;
  /** 样本证据指针必填,无证据不计数。 */
  evidenceRef: string;
  observedAt: string;
}

export interface SourceTrendInput {
  sourceId: string;
  metric: SourceTrendMetric;
  samples: SourceTrendSample[];
  /** worsening 须有整治计划引用,无计划点名不裸奔。 */
  remediationPlanRef?: string | null;
  /** 判读时刻,必填,不拿系统时钟冒充证据时刻。 */
  now: string;
}

export interface SourceTrendConfig {
  /** 回望窗毫秒,可配;默认 14 天只是口径起点。 */
  lookbackMs?: number;
  /** 分桶数,可配;默认 6。 */
  bucketCount?: number;
  /** 最少样本数,可配;默认 6。 */
  minSamples?: number;
  /** 桶覆盖率下限 0..1,可配;默认 0.5。 */
  minBucketCoverage?: number;
  /** 首尾段相对变化门槛,可配;默认 0.1。 */
  relativeChangeThreshold?: number;
  /** 变异系数波动线,可配;默认 0.5。 */
  volatilityThreshold?: number;
  /** 末样本最大龄毫秒,可配;默认 2 天。 */
  maxSampleAgeMs?: number;
}

export type SourceTrendVerdict =
  | 'improving'
  | 'stable'
  | 'worsening'
  | 'volatile'
  | 'insufficient-data';

export interface SourceTrendSummary {
  enabled: boolean;
  sourceId: string;
  metric: SourceTrendMetric;
  polarity: 'higher-better' | 'lower-better';
  verdict: SourceTrendVerdict;
  /** 关着/worsening/volatile/insufficient 恒 false,不垫放行。 */
  fetchAllowed: boolean;
  windowStartAt: string;
  sampleCount: number;
  sampleIdsInWindow: string[];
  /** 每桶均值;空桶恒 null 不垫。 */
  bucketMeans: (number | null)[];
  bucketCoverage: number;
  /** 全窗均值/标准差;无样本恒 null。 */
  mean: number | null;
  stdDev: number | null;
  /** 变异系数;均值零/无样本恒 null 不除零。 */
  coefficientOfVariation: number | null;
  range: number | null;
  firstSegmentMean: number | null;
  lastSegmentMean: number | null;
  /** (尾段-首段)/|首段|;首段为零/数据不足恒 null。 */
  relativeChange: number | null;
  /** 回归斜率(值/天);数据不足恒 null。 */
  slopePerDay: number | null;
  /** 斜率相对均值的日变化率;均值零/数据不足恒 null。 */
  normalizedSlopePerDay: number | null;
  lastSampleAgeMs: number | null;
  maxSampleGapMs: number | null;
  stale: boolean;
  requiresCommanderReview: boolean;
  blockers: string[];
  /** 开着且 improving/stable 且不 stale 才 true。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceTrendBatchSummary {
  enabled: boolean;
  total: number;
  improvingKeys: string[];
  stableKeys: string[];
  worseningKeys: string[];
  volatileKeys: string[];
  insufficientDataKeys: string[];
  /** 空批恒 false;全 improving/stable 且开着才 true。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export const SOURCE_TREND_SNAPSHOT = {
  defaultEnabled: false,
  verdicts: ['improving', 'stable', 'worsening', 'volatile', 'insufficient-data'],
  metrics: [
    'success-rate',
    'error-rate',
    'latency-ms',
    'throughput',
    'freshness-lag-ms',
    'completeness-ratio',
  ],
  evidenceRequired: true,
  emptyIsPass: false,
  emptyBucketIsNull: true,
  insufficientIsNotStable: true,
  worseningRequiresRemediationPlan: true,
  defaultLookbackMs: 14 * DAY_MS,
  defaultBucketCount: 6,
  defaultMinSamples: 6,
  defaultMinBucketCoverage: 0.5,
  defaultRelativeChangeThreshold: 0.1,
  defaultVolatilityThreshold: 0.5,
  defaultMaxSampleAgeMs: 2 * DAY_MS,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

function positiveInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`source-trend: invalid ${name} ${value}`);
  }
  return value;
}

function positiveFinite(value: number, name: string): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`source-trend: invalid ${name} ${value}`);
  }
  return value;
}

export function evaluateSourceTrend(
  input: SourceTrendInput,
  config: SourceTrendConfig = {},
  enabled = false,
): SourceTrendSummary {
  const lookbackMs = positiveInt(
    config.lookbackMs ?? SOURCE_TREND_SNAPSHOT.defaultLookbackMs,
    'lookbackMs',
  );
  const bucketCount = positiveInt(
    config.bucketCount ?? SOURCE_TREND_SNAPSHOT.defaultBucketCount,
    'bucketCount',
  );
  if (bucketCount < 3) throw new Error('source-trend: bucketCount must be at least 3');
  const minSamples = positiveInt(
    config.minSamples ?? SOURCE_TREND_SNAPSHOT.defaultMinSamples,
    'minSamples',
  );
  if (minSamples < 3) throw new Error('source-trend: minSamples must be at least 3');
  const minBucketCoverage =
    config.minBucketCoverage ?? SOURCE_TREND_SNAPSHOT.defaultMinBucketCoverage;
  if (!Number.isFinite(minBucketCoverage) || minBucketCoverage < 0 || minBucketCoverage > 1) {
    throw new Error(`source-trend: invalid minBucketCoverage ${minBucketCoverage}`);
  }
  const relativeChangeThreshold = positiveFinite(
    config.relativeChangeThreshold ??
      SOURCE_TREND_SNAPSHOT.defaultRelativeChangeThreshold,
    'relativeChangeThreshold',
  );
  const volatilityThreshold = positiveFinite(
    config.volatilityThreshold ?? SOURCE_TREND_SNAPSHOT.defaultVolatilityThreshold,
    'volatilityThreshold',
  );
  const maxSampleAgeMs = positiveInt(
    config.maxSampleAgeMs ?? SOURCE_TREND_SNAPSHOT.defaultMaxSampleAgeMs,
    'maxSampleAgeMs',
  );

  if (!input.sourceId || !input.sourceId.trim()) {
    throw new Error('source-trend: sourceId required');
  }
  const polarity = SOURCE_TREND_METRIC_POLARITY[input.metric];
  if (!polarity) throw new Error(`source-trend: unknown metric ${input.metric}`);
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) {
    throw new Error(`source-trend: invalid now for ${input.sourceId}`);
  }
  const windowStartMs = nowMs - lookbackMs;

  interface Parsed {
    sample: SourceTrendSample;
    observedMs: number;
  }
  const parsed: Parsed[] = [];
  const seenIds = new Set<string>();
  const seenEvidence = new Set<string>();
  let prevMs = -Infinity;
  for (const sample of input.samples) {
    if (!sample.sampleId || !sample.sampleId.trim()) {
      throw new Error(`source-trend: sampleId required for ${input.sourceId}`);
    }
    if (seenIds.has(sample.sampleId)) {
      throw new Error(`source-trend: duplicate sampleId ${sample.sampleId}`);
    }
    seenIds.add(sample.sampleId);
    if (sample.sourceId !== input.sourceId) {
      throw new Error(
        `source-trend: sample source ${sample.sourceId} is not ${input.sourceId}`,
      );
    }
    if (sample.metric !== input.metric) {
      throw new Error(
        `source-trend: sample metric ${sample.metric} is not ${input.metric}, mixed metrics not trended together`,
      );
    }
    if (!Number.isFinite(sample.value)) {
      throw new Error(`source-trend: non-finite value for ${sample.sampleId}`);
    }
    if (RATIO_METRICS.has(input.metric)) {
      if (sample.value < 0 || sample.value > 1) {
        throw new Error(
          `source-trend: ratio value out of 0..1 for ${sample.sampleId}: ${sample.value}`,
        );
      }
    } else if (sample.value < 0) {
      throw new Error(`source-trend: negative value for ${sample.sampleId}: ${sample.value}`);
    }
    if (!sample.evidenceRef || !sample.evidenceRef.trim()) {
      throw new Error(
        `source-trend: evidenceRef required for ${sample.sampleId}, no evidence no counting`,
      );
    }
    if (seenEvidence.has(sample.evidenceRef)) {
      throw new Error(`source-trend: duplicate evidenceRef ${sample.evidenceRef}`);
    }
    seenEvidence.add(sample.evidenceRef);
    const observedMs = Date.parse(sample.observedAt);
    if (!Number.isFinite(observedMs)) {
      throw new Error(`source-trend: invalid observedAt for ${sample.sampleId}`);
    }
    if (observedMs > nowMs) {
      throw new Error(`source-trend: future sample for ${sample.sampleId}`);
    }
    if (observedMs < prevMs) {
      throw new Error(`source-trend: samples out of order for ${input.sourceId}`);
    }
    prevMs = observedMs;
    if (observedMs >= windowStartMs) parsed.push({ sample, observedMs });
  }

  const bucketMs = lookbackMs / bucketCount;
  const bucketSums = new Array<number>(bucketCount).fill(0);
  const bucketCounts = new Array<number>(bucketCount).fill(0);
  for (const p of parsed) {
    const idx = Math.min(
      bucketCount - 1,
      Math.floor((p.observedMs - windowStartMs) / bucketMs),
    );
    bucketSums[idx] += p.sample.value;
    bucketCounts[idx] += 1;
  }
  const bucketMeans = bucketCounts.map((c, i) => (c > 0 ? bucketSums[i] / c : null));
  const bucketCoverage = bucketCounts.filter((c) => c > 0).length / bucketCount;

  const values = parsed.map((p) => p.sample.value);
  const mean = values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
  const stdDev =
    mean !== null && values.length
      ? Math.sqrt(values.reduce((a, v) => a + (v - mean) ** 2, 0) / values.length)
      : null;
  const coefficientOfVariation =
    mean !== null && mean !== 0 && stdDev !== null ? stdDev / Math.abs(mean) : null;
  const range = values.length ? Math.max(...values) - Math.min(...values) : null;
  const lastSampleAgeMs = parsed.length ? nowMs - parsed[parsed.length - 1].observedMs : null;
  let maxSampleGapMs: number | null = null;
  for (let i = 1; i < parsed.length; i++) {
    const gap = parsed[i].observedMs - parsed[i - 1].observedMs;
    maxSampleGapMs = maxSampleGapMs === null ? gap : Math.max(maxSampleGapMs, gap);
  }
  const stale = lastSampleAgeMs !== null && lastSampleAgeMs > maxSampleAgeMs;

  const thirdMs = lookbackMs / 3;
  const firstSegment = parsed.filter((p) => p.observedMs < windowStartMs + thirdMs);
  const lastSegment = parsed.filter((p) => p.observedMs >= nowMs - thirdMs);
  const sufficient =
    parsed.length >= minSamples &&
    bucketCoverage >= minBucketCoverage &&
    firstSegment.length > 0 &&
    lastSegment.length > 0;

  let firstSegmentMean: number | null = null;
  let lastSegmentMean: number | null = null;
  let relativeChange: number | null = null;
  let slopePerDay: number | null = null;
  let normalizedSlopePerDay: number | null = null;
  if (sufficient) {
    const first = firstSegment;
    const last = lastSegment;
    firstSegmentMean = first.length
      ? first.reduce((a, p) => a + p.sample.value, 0) / first.length
      : null;
    lastSegmentMean = last.length
      ? last.reduce((a, p) => a + p.sample.value, 0) / last.length
      : null;
    if (firstSegmentMean !== null && lastSegmentMean !== null && firstSegmentMean !== 0) {
      relativeChange = (lastSegmentMean - firstSegmentMean) / Math.abs(firstSegmentMean);
    }
    const xs = parsed.map((p) => (p.observedMs - windowStartMs) / DAY_MS);
    const xMean = xs.reduce((a, b) => a + b, 0) / xs.length;
    const denom = xs.reduce((a, x) => a + (x - xMean) ** 2, 0);
    if (denom > 0 && mean !== null) {
      slopePerDay =
        xs.reduce((a, x, i) => a + (x - xMean) * (values[i] - mean), 0) / denom;
      normalizedSlopePerDay = mean !== 0 ? slopePerDay / Math.abs(mean) : null;
    }
  }

  const blockers: string[] = [];
  let verdict: SourceTrendVerdict;
  if (!sufficient) {
    verdict = 'insufficient-data';
    blockers.push('insufficient-trend-data');
    if (parsed.length < minSamples) blockers.push('too-few-samples');
    if (bucketCoverage < minBucketCoverage) blockers.push('bucket-coverage-shortfall');
    if (firstSegment.length === 0 || lastSegment.length === 0) {
      blockers.push('empty-trend-segment');
    }
  } else if (
    coefficientOfVariation !== null &&
    coefficientOfVariation >= volatilityThreshold
  ) {
    verdict = 'volatile';
    blockers.push('volatile-metric');
  } else if (relativeChange === null || slopePerDay === null) {
    // 首段为零等无法算相对变化:不垫方向,判 volatile 待人工看原值。
    verdict = 'volatile';
    blockers.push('relative-change-uncomputable');
  } else if (Math.abs(relativeChange) < relativeChangeThreshold) {
    verdict = 'stable';
  } else {
    const segmentAdverse =
      polarity === 'higher-better' ? relativeChange < 0 : relativeChange > 0;
    const slopeAdverse = polarity === 'higher-better' ? slopePerDay < 0 : slopePerDay > 0;
    if (segmentAdverse !== slopeAdverse) {
      verdict = 'volatile';
      blockers.push('direction-conflict');
    } else if (segmentAdverse) {
      verdict = 'worsening';
      blockers.push('adverse-trend');
    } else {
      verdict = 'improving';
    }
  }
  if (stale) blockers.push('stale-samples');
  if (verdict === 'stable' || verdict === 'improving') {
    if (!enabled) blockers.push('disabled-fail-closed');
  }
  const requiresCommanderReview = verdict === 'worsening' || verdict === 'volatile';
  if (
    verdict === 'worsening' &&
    (!input.remediationPlanRef || !input.remediationPlanRef.trim())
  ) {
    blockers.push('missing-remediation-plan');
  }
  const healthy = verdict === 'improving' || verdict === 'stable';

  return {
    enabled,
    sourceId: input.sourceId,
    metric: input.metric,
    polarity,
    verdict,
    fetchAllowed: enabled && healthy && !stale,
    windowStartAt: new Date(windowStartMs).toISOString(),
    sampleCount: parsed.length,
    sampleIdsInWindow: parsed.map((p) => p.sample.sampleId),
    bucketMeans,
    bucketCoverage,
    mean,
    stdDev,
    coefficientOfVariation,
    range,
    firstSegmentMean,
    lastSegmentMean,
    relativeChange,
    slopePerDay,
    normalizedSlopePerDay,
    lastSampleAgeMs,
    maxSampleGapMs,
    stale,
    requiresCommanderReview,
    blockers,
    passed: enabled && healthy && !stale,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceTrendHealthy(
  summary: SourceTrendSummary,
  enabled = false,
): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-trend: fail-closed, trend gate disabled');
  }
  if (summary.verdict === 'insufficient-data') {
    throw new Error(
      `source-trend: ${summary.sourceId}/${summary.metric} insufficient data, not assumed stable`,
    );
  }
  if (summary.stale) {
    throw new Error(
      `source-trend: ${summary.sourceId}/${summary.metric} stale samples, old trend is not current state`,
    );
  }
  if (summary.verdict !== 'improving' && summary.verdict !== 'stable') {
    throw new Error(
      `source-trend: ${summary.sourceId}/${summary.metric} not healthy (verdict=${summary.verdict}, blockers=${summary.blockers.join(',')})`,
    );
  }
}

export function summarizeSourceTrends(
  summaries: SourceTrendSummary[],
  enabled = false,
): SourceTrendBatchSummary {
  const keys = summaries.map((s) => `${s.sourceId}/${s.metric}`);
  if (new Set(keys).size !== keys.length) {
    throw new Error('source-trend: duplicate sourceId/metric in batch');
  }
  const by = (verdict: SourceTrendVerdict) =>
    summaries
      .filter((s) => s.verdict === verdict)
      .map((s) => `${s.sourceId}/${s.metric}`);
  const improvingKeys = by('improving');
  const stableKeys = by('stable');
  return {
    enabled,
    total: summaries.length,
    improvingKeys,
    stableKeys,
    worseningKeys: by('worsening'),
    volatileKeys: by('volatile'),
    insufficientDataKeys: by('insufficient-data'),
    passed:
      enabled &&
      summaries.length > 0 &&
      summaries.every((s) => s.passed),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
