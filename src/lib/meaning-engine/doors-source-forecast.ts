// 意义引擎源预测口径 · 真接线新功能片 (liudi-new-s2w115-1225, 2026-12-25)
//
// 管"一扇源的指标接下来会不会越线":与趋势片分工——趋势管已发生
// 的方向,本片管未来时点的点预测/区间/越线时点,且预测必须先过
// 历史回测,回测不准的模型不许拿来报平安或报险。
// - 指标极性复用趋势片登记(success-rate 等越高越好,error-rate 等
//   越低越好),登记外抛,极性不许自报翻转;比率值域 0..1、其余
//   非负,每样本须证据指针,重复/异源/异指标/乱序/未来直接抛。
// - 线性回归点预测 + 残差预测区间(约 95%):区间跨阈值判
//   uncertain,不拿点预测冒充确定;区间按指标值域裁剪并明标
//   intervalClipped,裁剪不藏。
// - 回测硬门:留出最后 holdoutCount 个样本,用其余训练预测留出段,
//   报 MAE/相对误差/区间覆盖;相对误差超可配线判 unreliable-model,
//   预测数照报但恒不 passed,不许用没验过的模型下结论。
// - 外推有界:预测跨度/样本跨度超可配倍数点名
//   excessive-extrapolation 判 uncertain,拿三天数据不预测三年。
// - 样本不足/跨度太短判 insufficient-data,预测量恒 null 不垫数;
//   末样本超龄点名 stale-samples,旧数据预测不冒充当前。
// - 越线时点:回归线与阈值交点落在预测窗内才报 estimatedBreachAt,
//   窗外/不交恒 null;拟合值已越线明标 already-breached。
// - 无阈值只报 forecast-only,不冒充安全;breach/uncertain/
//   unreliable 须指挥官复核,breach 无整治计划点名。
// - 门槛全可配不写死:默认值只是口径起点;坏配置抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常但
//   fetchAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读预测不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进预测账。

import {
  SOURCE_TREND_METRIC_POLARITY,
  type SourceTrendMetric,
  type SourceTrendSample,
} from './doors-source-trend';

export type SourceForecastMetric = SourceTrendMetric;
export type SourceForecastSample = SourceTrendSample;

export interface SourceForecastInput {
  sourceId: string;
  metric: SourceForecastMetric;
  samples: SourceForecastSample[];
  /** 预测跨度毫秒,必填正数;外推倍数另有硬门。 */
  horizonMs: number;
  /** 越线阈值;缺省只报 forecast-only 不冒充安全。 */
  threshold?: number | null;
  remediationPlanRef?: string | null;
  now: string;
}

export interface SourceForecastConfig {
  minSamples?: number;
  minSpanMs?: number;
  holdoutCount?: number;
  maxBacktestRelativeError?: number;
  maxExtrapolationRatio?: number;
  maxSampleAgeMs?: number;
  /** 区间倍数,默认 1.96 约 95%。 */
  intervalZ?: number;
}

export type SourceForecastVerdict =
  | 'within-threshold'
  | 'breach-forecast'
  | 'uncertain'
  | 'forecast-only'
  | 'unreliable-model'
  | 'insufficient-data';

export interface SourceForecastSummary {
  enabled: boolean;
  sourceId: string;
  metric: SourceForecastMetric;
  polarity: 'higher-better' | 'lower-better';
  verdict: SourceForecastVerdict;
  fetchAllowed: boolean;
  sampleCount: number;
  spanMs: number | null;
  horizonMs: number;
  forecastAt: string;
  extrapolationRatio: number | null;
  slopePerDay: number | null;
  fittedNowValue: number | null;
  pointForecast: number | null;
  intervalLow: number | null;
  intervalHigh: number | null;
  intervalClipped: boolean;
  threshold: number | null;
  alreadyBreached: boolean;
  estimatedBreachAt: string | null;
  backtestHoldoutCount: number;
  backtestMae: number | null;
  backtestRelativeError: number | null;
  backtestIntervalCoverage: number | null;
  lastSampleAgeMs: number | null;
  stale: boolean;
  requiresCommanderReview: boolean;
  blockers: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceForecastBatchSummary {
  enabled: boolean;
  total: number;
  withinThresholdKeys: string[];
  breachForecastKeys: string[];
  uncertainKeys: string[];
  forecastOnlyKeys: string[];
  unreliableModelKeys: string[];
  insufficientDataKeys: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const RATIO_METRICS: ReadonlySet<SourceForecastMetric> = new Set([
  'success-rate',
  'error-rate',
  'completeness-ratio',
]);

export const SOURCE_FORECAST_SNAPSHOT = {
  defaultEnabled: false,
  verdicts: [
    'within-threshold',
    'breach-forecast',
    'uncertain',
    'forecast-only',
    'unreliable-model',
    'insufficient-data',
  ],
  evidenceRequired: true,
  backtestRequired: true,
  intervalCrossingIsUncertain: true,
  noThresholdIsNotSafe: true,
  defaultMinSamples: 8,
  defaultMinSpanMs: 3 * DAY_MS,
  defaultHoldoutCount: 2,
  defaultMaxBacktestRelativeError: 0.3,
  defaultMaxExtrapolationRatio: 1,
  defaultMaxSampleAgeMs: 2 * DAY_MS,
  defaultIntervalZ: 1.96,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

function positiveInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`source-forecast: invalid ${name} ${value}`);
  }
  return value;
}
function positiveFinite(value: number, name: string): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`source-forecast: invalid ${name} ${value}`);
  }
  return value;
}

interface Regression {
  slopePerMs: number;
  interceptAtOrigin: number;
  residualStdDev: number;
  xMeanMs: number;
  sxx: number;
  n: number;
}

function regress(points: { xMs: number; y: number }[]): Regression | null {
  const n = points.length;
  if (n < 3) return null;
  const xMeanMs = points.reduce((a, p) => a + p.xMs, 0) / n;
  const yMean = points.reduce((a, p) => a + p.y, 0) / n;
  const sxx = points.reduce((a, p) => a + (p.xMs - xMeanMs) ** 2, 0);
  if (sxx <= 0) return null;
  const slopePerMs =
    points.reduce((a, p) => a + (p.xMs - xMeanMs) * (p.y - yMean), 0) / sxx;
  const interceptAtOrigin = yMean - slopePerMs * xMeanMs;
  const residualStdDev = Math.sqrt(
    points.reduce(
      (a, p) => a + (p.y - (interceptAtOrigin + slopePerMs * p.xMs)) ** 2,
      0,
    ) / Math.max(1, n - 2),
  );
  return { slopePerMs, interceptAtOrigin, residualStdDev, xMeanMs, sxx, n };
}

function predict(reg: Regression, xMs: number): number {
  return reg.interceptAtOrigin + reg.slopePerMs * xMs;
}
function intervalHalfWidth(reg: Regression, xMs: number, z: number): number {
  const leverage = 1 + 1 / reg.n + (xMs - reg.xMeanMs) ** 2 / reg.sxx;
  return z * reg.residualStdDev * Math.sqrt(leverage);
}

export function evaluateSourceForecast(
  input: SourceForecastInput,
  config: SourceForecastConfig = {},
  enabled = false,
): SourceForecastSummary {
  const minSamples = positiveInt(
    config.minSamples ?? SOURCE_FORECAST_SNAPSHOT.defaultMinSamples,
    'minSamples',
  );
  if (minSamples < 5) throw new Error('source-forecast: minSamples must be at least 5');
  const minSpanMs = positiveInt(
    config.minSpanMs ?? SOURCE_FORECAST_SNAPSHOT.defaultMinSpanMs,
    'minSpanMs',
  );
  const holdoutCount = positiveInt(
    config.holdoutCount ?? SOURCE_FORECAST_SNAPSHOT.defaultHoldoutCount,
    'holdoutCount',
  );
  const maxBacktestRelativeError = positiveFinite(
    config.maxBacktestRelativeError ??
      SOURCE_FORECAST_SNAPSHOT.defaultMaxBacktestRelativeError,
    'maxBacktestRelativeError',
  );
  const maxExtrapolationRatio = positiveFinite(
    config.maxExtrapolationRatio ??
      SOURCE_FORECAST_SNAPSHOT.defaultMaxExtrapolationRatio,
    'maxExtrapolationRatio',
  );
  const maxSampleAgeMs = positiveInt(
    config.maxSampleAgeMs ?? SOURCE_FORECAST_SNAPSHOT.defaultMaxSampleAgeMs,
    'maxSampleAgeMs',
  );
  const intervalZ = positiveFinite(
    config.intervalZ ?? SOURCE_FORECAST_SNAPSHOT.defaultIntervalZ,
    'intervalZ',
  );

  if (!input.sourceId || !input.sourceId.trim()) {
    throw new Error('source-forecast: sourceId required');
  }
  const polarity = SOURCE_TREND_METRIC_POLARITY[input.metric];
  if (!polarity) throw new Error(`source-forecast: unknown metric ${input.metric}`);
  const horizonMs = positiveInt(input.horizonMs, 'horizonMs');
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) {
    throw new Error(`source-forecast: invalid now for ${input.sourceId}`);
  }
  const threshold = input.threshold ?? null;
  if (threshold !== null) {
    if (!Number.isFinite(threshold)) {
      throw new Error('source-forecast: threshold must be finite');
    }
    if (RATIO_METRICS.has(input.metric) && (threshold < 0 || threshold > 1)) {
      throw new Error(`source-forecast: ratio threshold out of 0..1: ${threshold}`);
    }
    if (!RATIO_METRICS.has(input.metric) && threshold < 0) {
      throw new Error(`source-forecast: negative threshold ${threshold}`);
    }
  }

  interface Parsed { sample: SourceForecastSample; observedMs: number }
  const parsed: Parsed[] = [];
  const seenIds = new Set<string>();
  const seenEvidence = new Set<string>();
  let prevMs = -Infinity;
  for (const sample of input.samples) {
    if (!sample.sampleId || !sample.sampleId.trim()) {
      throw new Error(`source-forecast: sampleId required for ${input.sourceId}`);
    }
    if (seenIds.has(sample.sampleId)) {
      throw new Error(`source-forecast: duplicate sampleId ${sample.sampleId}`);
    }
    seenIds.add(sample.sampleId);
    if (sample.sourceId !== input.sourceId) {
      throw new Error(`source-forecast: sample source ${sample.sourceId} is not ${input.sourceId}`);
    }
    if (sample.metric !== input.metric) {
      throw new Error(`source-forecast: sample metric ${sample.metric} is not ${input.metric}`);
    }
    if (!Number.isFinite(sample.value)) {
      throw new Error(`source-forecast: non-finite value for ${sample.sampleId}`);
    }
    if (RATIO_METRICS.has(input.metric)) {
      if (sample.value < 0 || sample.value > 1) {
        throw new Error(`source-forecast: ratio value out of 0..1 for ${sample.sampleId}`);
      }
    } else if (sample.value < 0) {
      throw new Error(`source-forecast: negative value for ${sample.sampleId}`);
    }
    if (!sample.evidenceRef || !sample.evidenceRef.trim()) {
      throw new Error(`source-forecast: evidenceRef required for ${sample.sampleId}`);
    }
    if (seenEvidence.has(sample.evidenceRef)) {
      throw new Error(`source-forecast: duplicate evidenceRef ${sample.evidenceRef}`);
    }
    seenEvidence.add(sample.evidenceRef);
    const observedMs = Date.parse(sample.observedAt);
    if (!Number.isFinite(observedMs)) {
      throw new Error(`source-forecast: invalid observedAt for ${sample.sampleId}`);
    }
    if (observedMs > nowMs) {
      throw new Error(`source-forecast: future sample for ${sample.sampleId}`);
    }
    if (observedMs < prevMs) {
      throw new Error(`source-forecast: samples out of order for ${input.sourceId}`);
    }
    prevMs = observedMs;
    parsed.push({ sample, observedMs });
  }

  const forecastAtMs = nowMs + horizonMs;
  const spanMs =
    parsed.length >= 2 ? parsed[parsed.length - 1].observedMs - parsed[0].observedMs : null;
  const lastSampleAgeMs = parsed.length ? nowMs - parsed[parsed.length - 1].observedMs : null;
  const stale = lastSampleAgeMs !== null && lastSampleAgeMs > maxSampleAgeMs;
  const extrapolationRatio = spanMs !== null && spanMs > 0 ? horizonMs / spanMs : null;

  const base = {
    enabled,
    sourceId: input.sourceId,
    metric: input.metric,
    polarity,
    sampleCount: parsed.length,
    spanMs,
    horizonMs,
    forecastAt: new Date(forecastAtMs).toISOString(),
    extrapolationRatio,
    threshold,
    lastSampleAgeMs,
    stale,
    delivered: false as const,
    accepted: false as const,
    price: null,
    chainClosed: false as const,
  };

  const sufficient =
    parsed.length >= minSamples &&
    spanMs !== null &&
    spanMs >= minSpanMs &&
    parsed.length - holdoutCount >= 3;
  if (!sufficient) {
    const blockers = ['insufficient-forecast-data'];
    if (parsed.length < minSamples) blockers.push('too-few-samples');
    if (spanMs === null || spanMs < minSpanMs) blockers.push('span-too-short');
    if (parsed.length - holdoutCount < 3) blockers.push('holdout-leaves-too-few');
    if (stale) blockers.push('stale-samples');
    return {
      ...base,
      verdict: 'insufficient-data',
      fetchAllowed: false,
      slopePerDay: null,
      fittedNowValue: null,
      pointForecast: null,
      intervalLow: null,
      intervalHigh: null,
      intervalClipped: false,
      alreadyBreached: false,
      estimatedBreachAt: null,
      backtestHoldoutCount: 0,
      backtestMae: null,
      backtestRelativeError: null,
      backtestIntervalCoverage: null,
      requiresCommanderReview: false,
      blockers,
      passed: false,
    };
  }

  const originMs = parsed[0].observedMs;
  const points = parsed.map((p) => ({ xMs: p.observedMs - originMs, y: p.sample.value }));
  const reg = regress(points);
  if (!reg) throw new Error(`source-forecast: degenerate samples for ${input.sourceId}`);

  // 回测:训练段预测留出段,误差与区间覆盖如实报。
  const train = points.slice(0, points.length - holdoutCount);
  const holdout = points.slice(points.length - holdoutCount);
  const trainReg = regress(train);
  let backtestMae: number | null = null;
  let backtestRelativeError: number | null = null;
  let backtestIntervalCoverage: number | null = null;
  if (trainReg) {
    const errors = holdout.map((p) => Math.abs(predict(trainReg, p.xMs) - p.y));
    backtestMae = errors.reduce((a, b) => a + b, 0) / errors.length;
    const meanActual = holdout.reduce((a, p) => a + Math.abs(p.y), 0) / holdout.length;
    backtestRelativeError = meanActual > 0 ? backtestMae / meanActual : null;
    const covered = holdout.filter((p) => {
      const half = intervalHalfWidth(trainReg, p.xMs, intervalZ);
      const point = predict(trainReg, p.xMs);
      return p.y >= point - half && p.y <= point + half;
    }).length;
    backtestIntervalCoverage = covered / holdout.length;
  }
  const unreliable =
    backtestMae === null ||
    (backtestRelativeError === null
      ? backtestMae > 0
      : backtestRelativeError > maxBacktestRelativeError);

  const nowX = nowMs - originMs;
  const forecastX = forecastAtMs - originMs;
  const fittedNowValue = predict(reg, nowX);
  const pointForecast = predict(reg, forecastX);
  const half = intervalHalfWidth(reg, forecastX, intervalZ);
  let intervalLow = pointForecast - half;
  let intervalHigh = pointForecast + half;
  let intervalClipped = false;
  const domainLow = 0;
  const domainHigh = RATIO_METRICS.has(input.metric) ? 1 : Infinity;
  if (intervalLow < domainLow) { intervalLow = domainLow; intervalClipped = true; }
  if (intervalHigh > domainHigh) { intervalHigh = domainHigh; intervalClipped = true; }

  const blockers: string[] = [];
  let alreadyBreached = false;
  let estimatedBreachAt: string | null = null;
  let verdict: SourceForecastVerdict;

  if (threshold === null) {
    verdict = 'forecast-only';
    blockers.push('no-threshold-forecast-only');
  } else {
    const adverse = (v: number) =>
      polarity === 'higher-better' ? v < threshold : v > threshold;
    alreadyBreached = adverse(fittedNowValue);
    if (alreadyBreached) blockers.push('already-breached');
    if (reg.slopePerMs !== 0) {
      const crossX = (threshold - reg.interceptAtOrigin) / reg.slopePerMs;
      const slopeAdverse =
        polarity === 'higher-better' ? reg.slopePerMs < 0 : reg.slopePerMs > 0;
      if (slopeAdverse && crossX >= nowX && crossX <= forecastX) {
        estimatedBreachAt = new Date(originMs + crossX).toISOString();
      } else if (alreadyBreached) {
        estimatedBreachAt = new Date(nowMs).toISOString();
      }
    } else if (alreadyBreached) {
      estimatedBreachAt = new Date(nowMs).toISOString();
    }
    const lowAdverse = adverse(intervalLow);
    const highAdverse = adverse(intervalHigh);
    if (lowAdverse && highAdverse) {
      verdict = 'breach-forecast';
      blockers.push('interval-entirely-adverse');
    } else if (!lowAdverse && !highAdverse) {
      verdict = 'within-threshold';
    } else {
      verdict = 'uncertain';
      blockers.push('interval-crosses-threshold');
      if (adverse(pointForecast)) blockers.push('point-forecast-breach');
    }
  }

  if (extrapolationRatio !== null && extrapolationRatio > maxExtrapolationRatio) {
    blockers.push('excessive-extrapolation');
    if (verdict === 'within-threshold' || verdict === 'forecast-only') {
      verdict = 'uncertain';
    }
  }
  if (unreliable) {
    blockers.push('backtest-unreliable');
    verdict = 'unreliable-model';
  }
  if (stale) blockers.push('stale-samples');
  if (
    verdict === 'breach-forecast' &&
    (!input.remediationPlanRef || !input.remediationPlanRef.trim())
  ) {
    blockers.push('missing-remediation-plan');
  }
  const requiresCommanderReview =
    verdict === 'breach-forecast' ||
    verdict === 'uncertain' ||
    verdict === 'unreliable-model';
  const passed = enabled && verdict === 'within-threshold' && !stale;
  if (verdict === 'within-threshold' && !enabled) blockers.push('disabled-fail-closed');

  return {
    ...base,
    verdict,
    fetchAllowed: passed,
    slopePerDay: reg.slopePerMs * DAY_MS,
    fittedNowValue,
    pointForecast,
    intervalLow,
    intervalHigh,
    intervalClipped,
    alreadyBreached,
    estimatedBreachAt,
    backtestHoldoutCount: holdoutCount,
    backtestMae,
    backtestRelativeError,
    backtestIntervalCoverage,
    requiresCommanderReview,
    blockers,
    passed,
  };
}

export function assertSourceForecastWithin(
  summary: SourceForecastSummary,
  enabled = false,
): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-forecast: fail-closed, forecast gate disabled');
  }
  if (summary.verdict === 'insufficient-data') {
    throw new Error(
      `source-forecast: ${summary.sourceId}/${summary.metric} insufficient data, no forecast padded`,
    );
  }
  if (summary.verdict === 'unreliable-model') {
    throw new Error(
      `source-forecast: ${summary.sourceId}/${summary.metric} backtest unreliable, model not trusted`,
    );
  }
  if (summary.stale) {
    throw new Error(
      `source-forecast: ${summary.sourceId}/${summary.metric} stale samples`,
    );
  }
  if (summary.verdict !== 'within-threshold') {
    throw new Error(
      `source-forecast: ${summary.sourceId}/${summary.metric} not within threshold (verdict=${summary.verdict}, blockers=${summary.blockers.join(',')})`,
    );
  }
}

export function summarizeSourceForecasts(
  summaries: SourceForecastSummary[],
  enabled = false,
): SourceForecastBatchSummary {
  const keys = summaries.map((s) => `${s.sourceId}/${s.metric}`);
  if (new Set(keys).size !== keys.length) {
    throw new Error('source-forecast: duplicate sourceId/metric in batch');
  }
  const by = (verdict: SourceForecastVerdict) =>
    summaries
      .filter((s) => s.verdict === verdict)
      .map((s) => `${s.sourceId}/${s.metric}`);
  return {
    enabled,
    total: summaries.length,
    withinThresholdKeys: by('within-threshold'),
    breachForecastKeys: by('breach-forecast'),
    uncertainKeys: by('uncertain'),
    forecastOnlyKeys: by('forecast-only'),
    unreliableModelKeys: by('unreliable-model'),
    insufficientDataKeys: by('insufficient-data'),
    passed: enabled && summaries.length > 0 && summaries.every((s) => s.passed),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
