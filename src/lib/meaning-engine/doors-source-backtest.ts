// 意义引擎源回测口径 · 真接线新功能片 (liudi-new-s2w116-1225, 2026-12-25)
//
// 管"预测/越线判读模型在历史上到底准不准":与预测片分工——预测片
// 只留出最后一段做一次回测硬门,本片做滚动起点 walk-forward 多
// 起点回测,把模型在整段历史上的误差/偏差/覆盖/越线分类逐项摊开,
// 一次留出好看不算模型可靠。
// - 无未来函数:每个起点只用目标样本之前的样本训练(扩张窗),预测
//   horizonSteps 步后的样本;训练集碰到目标或其后样本即口径错误,
//   本片结构上不许发生。horizonSteps 可配,默认 1 步。
// - 误差四数如实报:MAE/RMSE/平均有符号偏差 bias/最大绝对误差;
//   相对误差以实际值均值为分母,分母为零恒 null 不垫数;bias 占
//   MAE 比例过可配线点名 systematic-bias,系统性高估/低估不藏。
// - 区间覆盖:每起点残差区间(约 95%,倍数可配)是否罩住实际值,
//   覆盖率低于可配下限点名 coverage-too-low,区间太窄不冒充把握。
// - 越线分类(给了阈值才判):预测越线 vs 实际越线四格 TP/FP/FN/TN
//   逐格报,precision/recall 分母为零恒 null;漏报率/误报率过可配
//   线分别点名 missed-breaches/false-alarms;无阈值明标无分类账,
//   不冒充越线判读可靠。极性复用趋势片登记,不许自报翻转。
// - 方向准确率:预测方向(相对训练末值)与实际方向同向占比,平局
//   样本单列 directionTieCount 不计入分母,无可判样本恒 null。
// - 近期退化:起点分前后两半比 MAE,后半超前半可配倍数点名
//   recent-degradation,早年准不洗白近期不准;前半 MAE 为零而后半
//   非零同样点名,退化倍数恒 null 不除零。
// - 最差起点点名 worstSampleId/worstAbsError,平均数不藏最差一笔。
// - 样本/起点不足判 insufficient-data,误差量恒 null 不垫数;末样本
//   超龄点名 stale-samples,旧历史回测不冒充当前可靠。
// - 门槛全可配不写死:默认值只是口径起点;坏配置抛。unreliable
//   须指挥官复核。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常但
//   fetchAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读回测不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进回测账。

import {
  SOURCE_TREND_METRIC_POLARITY,
  type SourceTrendMetric,
  type SourceTrendSample,
} from './doors-source-trend';

export type SourceBacktestMetric = SourceTrendMetric;
export type SourceBacktestSample = SourceTrendSample;

export interface SourceBacktestInput {
  sourceId: string;
  metric: SourceBacktestMetric;
  samples: SourceBacktestSample[];
  /** 越线阈值;缺省无分类账,不冒充越线判读可靠。 */
  threshold?: number | null;
  now: string;
}

export interface SourceBacktestConfig {
  /** 每起点最少训练样本,可配;默认 5。 */
  minTrainSamples?: number;
  /** 最少回测起点数,可配;默认 4。 */
  minOrigins?: number;
  /** 向前预测步数,可配;默认 1。 */
  horizonSteps?: number;
  /** 相对误差上限,可配;默认 0.3。 */
  maxRelativeError?: number;
  /** 区间覆盖率下限,可配;默认 0.6。 */
  minIntervalCoverage?: number;
  /** |bias|/MAE 上限,可配;默认 0.8。 */
  maxBiasRatio?: number;
  /** 漏报率上限(给了阈值才判),可配;默认 0.5。 */
  maxMissRate?: number;
  /** 误报率上限(给了阈值才判),可配;默认 0.5。 */
  maxFalseAlarmRate?: number;
  /** 后半 MAE/前半 MAE 退化倍数线,可配;默认 2。 */
  maxDegradationRatio?: number;
  maxSampleAgeMs?: number;
  /** 区间倍数,默认 1.96 约 95%。 */
  intervalZ?: number;
}

export type SourceBacktestVerdict =
  | 'reliable'
  | 'unreliable'
  | 'insufficient-data';

export interface SourceBacktestSummary {
  enabled: boolean;
  sourceId: string;
  metric: SourceBacktestMetric;
  polarity: 'higher-better' | 'lower-better';
  verdict: SourceBacktestVerdict;
  fetchAllowed: boolean;
  sampleCount: number;
  originCount: number;
  horizonSteps: number;
  mae: number | null;
  rmse: number | null;
  bias: number | null;
  biasRatio: number | null;
  relativeError: number | null;
  maxAbsError: number | null;
  worstSampleId: string | null;
  intervalCoverage: number | null;
  directionAccuracy: number | null;
  directionTieCount: number;
  threshold: number | null;
  truePositives: number | null;
  falsePositives: number | null;
  falseNegatives: number | null;
  trueNegatives: number | null;
  precision: number | null;
  recall: number | null;
  missRate: number | null;
  falseAlarmRate: number | null;
  firstHalfMae: number | null;
  secondHalfMae: number | null;
  degradationRatio: number | null;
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

export interface SourceBacktestBatchSummary {
  enabled: boolean;
  total: number;
  reliableKeys: string[];
  unreliableKeys: string[];
  insufficientDataKeys: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const RATIO_METRICS: ReadonlySet<SourceBacktestMetric> = new Set([
  'success-rate',
  'error-rate',
  'completeness-ratio',
]);

export const SOURCE_BACKTEST_SNAPSHOT = {
  defaultEnabled: false,
  verdicts: ['reliable', 'unreliable', 'insufficient-data'],
  walkForwardExpandingWindow: true,
  lookaheadForbidden: true,
  evidenceRequired: true,
  noThresholdNoClassification: true,
  defaultMinTrainSamples: 5,
  defaultMinOrigins: 4,
  defaultHorizonSteps: 1,
  defaultMaxRelativeError: 0.3,
  defaultMinIntervalCoverage: 0.6,
  defaultMaxBiasRatio: 0.8,
  defaultMaxMissRate: 0.5,
  defaultMaxFalseAlarmRate: 0.5,
  defaultMaxDegradationRatio: 2,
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
    throw new Error(`source-backtest: invalid ${name} ${value}`);
  }
  return value;
}
function positiveFinite(value: number, name: string): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`source-backtest: invalid ${name} ${value}`);
  }
  return value;
}
function ratio01(value: number, name: string): number {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`source-backtest: invalid ${name} ${value}`);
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

export function evaluateSourceBacktest(
  input: SourceBacktestInput,
  config: SourceBacktestConfig = {},
  enabled = false,
): SourceBacktestSummary {
  const minTrainSamples = positiveInt(
    config.minTrainSamples ?? SOURCE_BACKTEST_SNAPSHOT.defaultMinTrainSamples,
    'minTrainSamples',
  );
  if (minTrainSamples < 3) {
    throw new Error('source-backtest: minTrainSamples must be at least 3');
  }
  const minOrigins = positiveInt(
    config.minOrigins ?? SOURCE_BACKTEST_SNAPSHOT.defaultMinOrigins,
    'minOrigins',
  );
  const horizonSteps = positiveInt(
    config.horizonSteps ?? SOURCE_BACKTEST_SNAPSHOT.defaultHorizonSteps,
    'horizonSteps',
  );
  const maxRelativeError = positiveFinite(
    config.maxRelativeError ?? SOURCE_BACKTEST_SNAPSHOT.defaultMaxRelativeError,
    'maxRelativeError',
  );
  const minIntervalCoverage = ratio01(
    config.minIntervalCoverage ??
      SOURCE_BACKTEST_SNAPSHOT.defaultMinIntervalCoverage,
    'minIntervalCoverage',
  );
  const maxBiasRatio = ratio01(
    config.maxBiasRatio ?? SOURCE_BACKTEST_SNAPSHOT.defaultMaxBiasRatio,
    'maxBiasRatio',
  );
  const maxMissRate = ratio01(
    config.maxMissRate ?? SOURCE_BACKTEST_SNAPSHOT.defaultMaxMissRate,
    'maxMissRate',
  );
  const maxFalseAlarmRate = ratio01(
    config.maxFalseAlarmRate ?? SOURCE_BACKTEST_SNAPSHOT.defaultMaxFalseAlarmRate,
    'maxFalseAlarmRate',
  );
  const maxDegradationRatio = positiveFinite(
    config.maxDegradationRatio ??
      SOURCE_BACKTEST_SNAPSHOT.defaultMaxDegradationRatio,
    'maxDegradationRatio',
  );
  const maxSampleAgeMs = positiveInt(
    config.maxSampleAgeMs ?? SOURCE_BACKTEST_SNAPSHOT.defaultMaxSampleAgeMs,
    'maxSampleAgeMs',
  );
  const intervalZ = positiveFinite(
    config.intervalZ ?? SOURCE_BACKTEST_SNAPSHOT.defaultIntervalZ,
    'intervalZ',
  );

  if (!input.sourceId || !input.sourceId.trim()) {
    throw new Error('source-backtest: sourceId required');
  }
  const polarity = SOURCE_TREND_METRIC_POLARITY[input.metric];
  if (!polarity) throw new Error(`source-backtest: unknown metric ${input.metric}`);
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) {
    throw new Error(`source-backtest: invalid now for ${input.sourceId}`);
  }
  const threshold = input.threshold ?? null;
  if (threshold !== null) {
    if (!Number.isFinite(threshold)) {
      throw new Error('source-backtest: threshold must be finite');
    }
    if (RATIO_METRICS.has(input.metric) && (threshold < 0 || threshold > 1)) {
      throw new Error(`source-backtest: ratio threshold out of 0..1: ${threshold}`);
    }
    if (!RATIO_METRICS.has(input.metric) && threshold < 0) {
      throw new Error(`source-backtest: negative threshold ${threshold}`);
    }
  }

  interface Parsed { sample: SourceBacktestSample; observedMs: number }
  const parsed: Parsed[] = [];
  const seenIds = new Set<string>();
  const seenEvidence = new Set<string>();
  let prevMs = -Infinity;
  for (const sample of input.samples) {
    if (!sample.sampleId || !sample.sampleId.trim()) {
      throw new Error(`source-backtest: sampleId required for ${input.sourceId}`);
    }
    if (seenIds.has(sample.sampleId)) {
      throw new Error(`source-backtest: duplicate sampleId ${sample.sampleId}`);
    }
    seenIds.add(sample.sampleId);
    if (sample.sourceId !== input.sourceId) {
      throw new Error(`source-backtest: sample source ${sample.sourceId} is not ${input.sourceId}`);
    }
    if (sample.metric !== input.metric) {
      throw new Error(`source-backtest: sample metric ${sample.metric} is not ${input.metric}`);
    }
    if (!Number.isFinite(sample.value)) {
      throw new Error(`source-backtest: non-finite value for ${sample.sampleId}`);
    }
    if (RATIO_METRICS.has(input.metric)) {
      if (sample.value < 0 || sample.value > 1) {
        throw new Error(`source-backtest: ratio value out of 0..1 for ${sample.sampleId}`);
      }
    } else if (sample.value < 0) {
      throw new Error(`source-backtest: negative value for ${sample.sampleId}`);
    }
    if (!sample.evidenceRef || !sample.evidenceRef.trim()) {
      throw new Error(`source-backtest: evidenceRef required for ${sample.sampleId}`);
    }
    if (seenEvidence.has(sample.evidenceRef)) {
      throw new Error(`source-backtest: duplicate evidenceRef ${sample.evidenceRef}`);
    }
    seenEvidence.add(sample.evidenceRef);
    const observedMs = Date.parse(sample.observedAt);
    if (!Number.isFinite(observedMs)) {
      throw new Error(`source-backtest: invalid observedAt for ${sample.sampleId}`);
    }
    if (observedMs > nowMs) {
      throw new Error(`source-backtest: future sample for ${sample.sampleId}`);
    }
    if (observedMs < prevMs) {
      throw new Error(`source-backtest: samples out of order for ${input.sourceId}`);
    }
    prevMs = observedMs;
    parsed.push({ sample, observedMs });
  }

  const lastSampleAgeMs = parsed.length ? nowMs - parsed[parsed.length - 1].observedMs : null;
  const stale = lastSampleAgeMs !== null && lastSampleAgeMs > maxSampleAgeMs;
  const originCount = Math.max(
    0,
    parsed.length - horizonSteps - minTrainSamples + 1,
  );

  const base = {
    enabled,
    sourceId: input.sourceId,
    metric: input.metric,
    polarity,
    sampleCount: parsed.length,
    originCount,
    horizonSteps,
    threshold,
    lastSampleAgeMs,
    stale,
    delivered: false as const,
    accepted: false as const,
    price: null,
    chainClosed: false as const,
  };

  if (originCount < minOrigins) {
    const blockers = ['insufficient-backtest-origins'];
    if (stale) blockers.push('stale-samples');
    return {
      ...base,
      verdict: 'insufficient-data',
      fetchAllowed: false,
      mae: null,
      rmse: null,
      bias: null,
      biasRatio: null,
      relativeError: null,
      maxAbsError: null,
      worstSampleId: null,
      intervalCoverage: null,
      directionAccuracy: null,
      directionTieCount: 0,
      truePositives: null,
      falsePositives: null,
      falseNegatives: null,
      trueNegatives: null,
      precision: null,
      recall: null,
      missRate: null,
      falseAlarmRate: null,
      firstHalfMae: null,
      secondHalfMae: null,
      degradationRatio: null,
      requiresCommanderReview: false,
      blockers,
      passed: false,
    };
  }

  // 滚动起点:训练窗严格在目标之前,扩张窗逐起点推进。
  const originMs = parsed[0].observedMs;
  const points = parsed.map((p) => ({
    xMs: p.observedMs - originMs,
    y: p.sample.value,
    sampleId: p.sample.sampleId,
  }));
  interface Origin {
    sampleId: string;
    actual: number;
    predicted: number;
    covered: boolean;
    lastTrainValue: number;
  }
  const origins: Origin[] = [];
  for (
    let targetIdx = minTrainSamples + horizonSteps - 1;
    targetIdx < points.length;
    targetIdx += 1
  ) {
    const trainEnd = targetIdx - horizonSteps + 1; // 训练样本数,末样本严格在目标前
    const train = points.slice(0, trainEnd);
    const reg = regress(train);
    if (!reg) {
      throw new Error(`source-backtest: degenerate train window for ${input.sourceId}`);
    }
    const target = points[targetIdx];
    const predicted = reg.interceptAtOrigin + reg.slopePerMs * target.xMs;
    const leverage = 1 + 1 / reg.n + (target.xMs - reg.xMeanMs) ** 2 / reg.sxx;
    const half = intervalZ * reg.residualStdDev * Math.sqrt(leverage);
    origins.push({
      sampleId: target.sampleId,
      actual: target.y,
      predicted,
      covered: target.y >= predicted - half && target.y <= predicted + half,
      lastTrainValue: train[train.length - 1].y,
    });
  }

  const signed = origins.map((o) => o.predicted - o.actual);
  const abs = signed.map((e) => Math.abs(e));
  const mae = abs.reduce((a, b) => a + b, 0) / abs.length;
  const rmse = Math.sqrt(signed.reduce((a, e) => a + e ** 2, 0) / signed.length);
  const bias = signed.reduce((a, b) => a + b, 0) / signed.length;
  // 浮点微误差不算偏差:MAE 在 epsilon 内 biasRatio 恒 null。
  const EPS = 1e-12;
  const biasRatio = mae > EPS ? Math.abs(bias) / mae : null;
  const meanActual =
    origins.reduce((a, o) => a + Math.abs(o.actual), 0) / origins.length;
  const relativeError = meanActual > 0 ? mae / meanActual : null;
  const maxAbsError = Math.max(...abs);
  const worstSampleId = origins[abs.indexOf(maxAbsError)].sampleId;
  const intervalCoverage =
    origins.filter((o) => o.covered).length / origins.length;

  let directionCorrect = 0;
  let directionJudged = 0;
  let directionTieCount = 0;
  for (const o of origins) {
    const predDir = Math.sign(o.predicted - o.lastTrainValue);
    const actualDir = Math.sign(o.actual - o.lastTrainValue);
    if (predDir === 0 || actualDir === 0) {
      directionTieCount += 1;
    } else {
      directionJudged += 1;
      if (predDir === actualDir) directionCorrect += 1;
    }
  }
  const directionAccuracy =
    directionJudged > 0 ? directionCorrect / directionJudged : null;

  let truePositives: number | null = null;
  let falsePositives: number | null = null;
  let falseNegatives: number | null = null;
  let trueNegatives: number | null = null;
  let precision: number | null = null;
  let recall: number | null = null;
  let missRate: number | null = null;
  let falseAlarmRate: number | null = null;
  if (threshold !== null) {
    const adverse = (v: number) =>
      polarity === 'higher-better' ? v < threshold : v > threshold;
    truePositives = origins.filter((o) => adverse(o.predicted) && adverse(o.actual)).length;
    falsePositives = origins.filter((o) => adverse(o.predicted) && !adverse(o.actual)).length;
    falseNegatives = origins.filter((o) => !adverse(o.predicted) && adverse(o.actual)).length;
    trueNegatives = origins.filter((o) => !adverse(o.predicted) && !adverse(o.actual)).length;
    precision =
      truePositives + falsePositives > 0
        ? truePositives / (truePositives + falsePositives)
        : null;
    recall =
      truePositives + falseNegatives > 0
        ? truePositives / (truePositives + falseNegatives)
        : null;
    missRate = recall === null ? null : 1 - recall;
    falseAlarmRate =
      falsePositives + trueNegatives > 0
        ? falsePositives / (falsePositives + trueNegatives)
        : null;
  }

  const halfCount = Math.floor(origins.length / 2);
  const firstHalfMae =
    halfCount > 0
      ? abs.slice(0, halfCount).reduce((a, b) => a + b, 0) / halfCount
      : null;
  const secondHalfMae =
    origins.length - halfCount > 0
      ? abs.slice(halfCount).reduce((a, b) => a + b, 0) /
        (origins.length - halfCount)
      : null;
  const degradationRatio =
    firstHalfMae !== null && secondHalfMae !== null && firstHalfMae > EPS
      ? secondHalfMae / firstHalfMae
      : null;

  const blockers: string[] = [];
  if (relativeError === null ? mae > EPS : relativeError > maxRelativeError) {
    blockers.push('relative-error-too-high');
  }
  if (intervalCoverage < minIntervalCoverage) blockers.push('coverage-too-low');
  if (biasRatio !== null && biasRatio > maxBiasRatio) {
    blockers.push('systematic-bias');
  }
  if (missRate !== null && missRate > maxMissRate) blockers.push('missed-breaches');
  if (falseAlarmRate !== null && falseAlarmRate > maxFalseAlarmRate) {
    blockers.push('false-alarms');
  }
  if (
    secondHalfMae !== null &&
    secondHalfMae > EPS &&
    ((degradationRatio !== null && degradationRatio > maxDegradationRatio) ||
      (firstHalfMae !== null && firstHalfMae <= EPS))
  ) {
    blockers.push('recent-degradation');
  }
  if (stale) blockers.push('stale-samples');

  const verdict: SourceBacktestVerdict =
    blockers.some((b) => b !== 'stale-samples') ? 'unreliable' : 'reliable';
  const requiresCommanderReview = verdict === 'unreliable';
  const passed = enabled && verdict === 'reliable' && !stale;
  if (verdict === 'reliable' && !enabled) blockers.push('disabled-fail-closed');

  return {
    ...base,
    verdict,
    fetchAllowed: passed,
    mae,
    rmse,
    bias,
    biasRatio,
    relativeError,
    maxAbsError,
    worstSampleId,
    intervalCoverage,
    directionAccuracy,
    directionTieCount,
    truePositives,
    falsePositives,
    falseNegatives,
    trueNegatives,
    precision,
    recall,
    missRate,
    falseAlarmRate,
    firstHalfMae,
    secondHalfMae,
    degradationRatio,
    requiresCommanderReview,
    blockers,
    passed,
  };
}

export function assertSourceBacktestReliable(
  summary: SourceBacktestSummary,
  enabled = false,
): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-backtest: fail-closed, backtest gate disabled');
  }
  if (summary.verdict === 'insufficient-data') {
    throw new Error(
      `source-backtest: ${summary.sourceId}/${summary.metric} insufficient origins, no reliability padded`,
    );
  }
  if (summary.stale) {
    throw new Error(
      `source-backtest: ${summary.sourceId}/${summary.metric} stale samples`,
    );
  }
  if (summary.verdict !== 'reliable') {
    throw new Error(
      `source-backtest: ${summary.sourceId}/${summary.metric} unreliable (blockers=${summary.blockers.join(',')})`,
    );
  }
}

export function summarizeSourceBacktests(
  summaries: SourceBacktestSummary[],
  enabled = false,
): SourceBacktestBatchSummary {
  const keys = summaries.map((s) => `${s.sourceId}/${s.metric}`);
  if (new Set(keys).size !== keys.length) {
    throw new Error('source-backtest: duplicate sourceId/metric in batch');
  }
  const by = (verdict: SourceBacktestVerdict) =>
    summaries
      .filter((s) => s.verdict === verdict)
      .map((s) => `${s.sourceId}/${s.metric}`);
  return {
    enabled,
    total: summaries.length,
    reliableKeys: by('reliable'),
    unreliableKeys: by('unreliable'),
    insufficientDataKeys: by('insufficient-data'),
    passed: enabled && summaries.length > 0 && summaries.every((s) => s.passed),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
