// 意义引擎源校准口径 · 真接线新功能片 (liudi-new-s2w117-1225, 2026-12-25)
//
// 管"一扇源报出的概率可不可信":与预测/回测片分工——预测管未来
// 会不会越线,回测管历史误差多大,本片管概率本身对不对版:报 80%
// 的事是不是约八成发生。平均误差小不等于概率可信,系统性高报
// (过度自信)与低报(过度保守)分开判,不互相抵消洗白。
// - 每对样本须 pairId+forecastRef+evidenceRef+observedAt,
//   predictedProbability 在 0..1、outcome 只认 0/1;重复 pairId/
//   forecastRef/evidenceRef、异源、乱序、未来、越界直接抛。
// - 等宽分箱(箱数可配):逐箱报样本数/平均预测/实际发生率/差距,
//   空箱三量恒 null 不垫数,箱覆盖率如实报;样本太少判
//   insufficient-data,校准量恒 null,不拿三对样本冒充校准。
// - 校准量全报:ECE(按箱样本加权的平均差距)、MCE(最大箱差距)、
//   偏差(平均预测-实际发生率,正=高报负=低报)、Brier 分数、
//   对数损失(概率裁剪明标,不拿 log(0) 垫数)、锐度(预测方差,
//   全报基率的"校准"没有区分力,单独露出不冒充本事)。
// - 判定分开:ECE 超可配线判 miscalibrated;偏差超可配线按符号
//   判 overconfident/underconfident;两者都过才 calibrated。
//   miscalibrated/over/under 须指挥官复核,无整治计划点名。
// - 新鲜度:末样本超龄(可配)点名 stale-samples 恒挡 passed,
//   旧校准不冒充当前可信。
// - 门槛全可配不写死:默认值只是口径起点;坏配置抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常但
//   fetchAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读校准不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进校准账。

export interface SourceCalibrationPair {
  pairId: string;
  sourceId: string;
  /** 原预测引用必填,概率须能追回是哪次预测。 */
  forecastRef: string;
  /** 预测概率 0..1。 */
  predictedProbability: number;
  /** 实际结果,只认 0/1。 */
  outcome: 0 | 1;
  /** 结果证据指针必填,无证据不计数。 */
  evidenceRef: string;
  observedAt: string;
}

export interface SourceCalibrationInput {
  sourceId: string;
  pairs: SourceCalibrationPair[];
  /** 校准不良须有整治计划引用,无计划点名不裸奔。 */
  remediationPlanRef?: string | null;
  /** 判读时刻,必填,不拿系统时钟冒充证据时刻。 */
  now: string;
}

export interface SourceCalibrationConfig {
  /** 最少样本对数,可配;默认 20。 */
  minPairs?: number;
  /** 等宽分箱数,可配;默认 10。 */
  binCount?: number;
  /** ECE 上限 0..1,可配;默认 0.05。 */
  maxEce?: number;
  /** |偏差| 上限 0..1,可配;默认 0.05。 */
  maxBias?: number;
  /** 末样本最大龄毫秒,可配;默认 7 天。 */
  maxSampleAgeMs?: number;
  /** 对数损失裁剪下限,可配;默认 1e-15。 */
  logLossEpsilon?: number;
}

export type SourceCalibrationVerdict =
  | 'calibrated'
  | 'overconfident'
  | 'underconfident'
  | 'miscalibrated'
  | 'insufficient-data';

export interface SourceCalibrationBin {
  binIndex: number;
  lowerBound: number;
  upperBound: number;
  count: number;
  /** 空箱恒 null 不垫。 */
  meanPredicted: number | null;
  observedRate: number | null;
  /** |平均预测-实际发生率|;空箱恒 null。 */
  gap: number | null;
}

export interface SourceCalibrationSummary {
  enabled: boolean;
  sourceId: string;
  verdict: SourceCalibrationVerdict;
  /** 关着/非 calibrated/stale 恒 false,不垫放行。 */
  fetchAllowed: boolean;
  pairCount: number;
  binCount: number;
  bins: SourceCalibrationBin[];
  /** 有样本的箱占比;无样本恒 0。 */
  binCoverage: number;
  /** 平均预测概率;样本不足恒 null。 */
  meanPredicted: number | null;
  /** 实际发生率(基率);样本不足恒 null。 */
  baseRate: number | null;
  /** 平均预测-基率:正=高报,负=低报;样本不足恒 null。 */
  bias: number | null;
  /** 期望校准误差(加权箱差距);样本不足恒 null。 */
  ece: number | null;
  /** 最大箱差距;样本不足恒 null。 */
  mce: number | null;
  /** Brier 分数,越低越好;样本不足恒 null。 */
  brierScore: number | null;
  /** 对数损失,越低越好;样本不足恒 null。 */
  logLoss: number | null;
  /** 概率被裁剪进对数损失的样本数,裁剪明标不藏。 */
  logLossClippedCount: number;
  /** 预测概率方差(锐度);样本不足恒 null。 */
  sharpness: number | null;
  lastSampleAgeMs: number | null;
  stale: boolean;
  requiresCommanderReview: boolean;
  blockers: string[];
  /** 开着且 calibrated 且不 stale 才 true。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceCalibrationBatchSummary {
  enabled: boolean;
  total: number;
  calibratedKeys: string[];
  overconfidentKeys: string[];
  underconfidentKeys: string[];
  miscalibratedKeys: string[];
  insufficientDataKeys: string[];
  /** 空批恒 false;全 calibrated 且开着才 true。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export const SOURCE_CALIBRATION_SNAPSHOT = {
  defaultEnabled: false,
  verdicts: [
    'calibrated',
    'overconfident',
    'underconfident',
    'miscalibrated',
    'insufficient-data',
  ],
  evidenceRequired: true,
  forecastRefRequired: true,
  emptyBinIsNull: true,
  insufficientIsNotCalibrated: true,
  biasSignSeparatesOverUnder: true,
  logLossClippingDeclared: true,
  miscalibrationRequiresRemediationPlan: true,
  defaultMinPairs: 20,
  defaultBinCount: 10,
  defaultMaxEce: 0.05,
  defaultMaxBias: 0.05,
  defaultMaxSampleAgeMs: 7 * DAY_MS,
  defaultLogLossEpsilon: 1e-15,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

function positiveInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`source-calibration: invalid ${name} ${value}`);
  }
  return value;
}
function unitInterval(value: number, name: string): number {
  if (!Number.isFinite(value) || value <= 0 || value > 1) {
    throw new Error(`source-calibration: invalid ${name} ${value}`);
  }
  return value;
}
function nonEmpty(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`source-calibration: ${name} is required`);
  }
  return value;
}

export function evaluateSourceCalibration(
  input: SourceCalibrationInput,
  config: SourceCalibrationConfig = {},
  enabled = false,
): SourceCalibrationSummary {
  const minPairs = positiveInt(
    config.minPairs ?? SOURCE_CALIBRATION_SNAPSHOT.defaultMinPairs,
    'minPairs',
  );
  if (minPairs < 5) {
    throw new Error('source-calibration: minPairs must be at least 5');
  }
  const binCount = positiveInt(
    config.binCount ?? SOURCE_CALIBRATION_SNAPSHOT.defaultBinCount,
    'binCount',
  );
  if (binCount < 2 || binCount > 100) {
    throw new Error('source-calibration: binCount must be within 2..100');
  }
  const maxEce = unitInterval(
    config.maxEce ?? SOURCE_CALIBRATION_SNAPSHOT.defaultMaxEce,
    'maxEce',
  );
  const maxBias = unitInterval(
    config.maxBias ?? SOURCE_CALIBRATION_SNAPSHOT.defaultMaxBias,
    'maxBias',
  );
  const maxSampleAgeMs = positiveInt(
    config.maxSampleAgeMs ?? SOURCE_CALIBRATION_SNAPSHOT.defaultMaxSampleAgeMs,
    'maxSampleAgeMs',
  );
  const epsilon = config.logLossEpsilon ??
    SOURCE_CALIBRATION_SNAPSHOT.defaultLogLossEpsilon;
  if (!Number.isFinite(epsilon) || epsilon <= 0 || epsilon >= 0.5) {
    throw new Error(`source-calibration: invalid logLossEpsilon ${epsilon}`);
  }

  const sourceId = nonEmpty(input.sourceId, 'sourceId');
  const nowMs = Date.parse(nonEmpty(input.now, 'now'));
  if (!Number.isFinite(nowMs)) {
    throw new Error(`source-calibration: invalid now ${input.now}`);
  }
  if (!Array.isArray(input.pairs)) {
    throw new Error('source-calibration: pairs must be an array');
  }

  const seenPair = new Set<string>();
  const seenForecast = new Set<string>();
  const seenEvidence = new Set<string>();
  let previousMs = -Infinity;
  for (const pair of input.pairs) {
    const pairId = nonEmpty(pair.pairId, 'pairId');
    if (seenPair.has(pairId)) {
      throw new Error(`source-calibration: duplicate pairId ${pairId}`);
    }
    seenPair.add(pairId);
    if (pair.sourceId !== sourceId) {
      throw new Error(
        `source-calibration: pair ${pairId} sourceId ${pair.sourceId} is not ${sourceId}`,
      );
    }
    const forecastRef = nonEmpty(pair.forecastRef, 'forecastRef');
    if (seenForecast.has(forecastRef)) {
      throw new Error(`source-calibration: duplicate forecastRef ${forecastRef}`);
    }
    seenForecast.add(forecastRef);
    const evidenceRef = nonEmpty(pair.evidenceRef, 'evidenceRef');
    if (seenEvidence.has(evidenceRef)) {
      throw new Error(`source-calibration: duplicate evidenceRef ${evidenceRef}`);
    }
    seenEvidence.add(evidenceRef);
    const p = pair.predictedProbability;
    if (!Number.isFinite(p) || p < 0 || p > 1) {
      throw new Error(
        `source-calibration: pair ${pairId} predictedProbability out of 0..1: ${p}`,
      );
    }
    if (pair.outcome !== 0 && pair.outcome !== 1) {
      throw new Error(
        `source-calibration: pair ${pairId} outcome must be 0 or 1: ${pair.outcome}`,
      );
    }
    const observedMs = Date.parse(nonEmpty(pair.observedAt, 'observedAt'));
    if (!Number.isFinite(observedMs)) {
      throw new Error(`source-calibration: pair ${pairId} invalid observedAt`);
    }
    if (observedMs > nowMs) {
      throw new Error(`source-calibration: pair ${pairId} observed in the future`);
    }
    if (observedMs < previousMs) {
      throw new Error(`source-calibration: pair ${pairId} out of order`);
    }
    previousMs = observedMs;
  }

  const pairs = input.pairs;
  const pairCount = pairs.length;
  const lastSampleAgeMs = pairCount > 0 ? nowMs - previousMs : null;
  const stale = lastSampleAgeMs !== null && lastSampleAgeMs > maxSampleAgeMs;

  const bins: SourceCalibrationBin[] = Array.from({ length: binCount }, (_, i) => ({
    binIndex: i,
    lowerBound: i / binCount,
    upperBound: (i + 1) / binCount,
    count: 0,
    meanPredicted: null,
    observedRate: null,
    gap: null,
  }));
  const binPredSum = new Array<number>(binCount).fill(0);
  const binOutcomeSum = new Array<number>(binCount).fill(0);
  for (const pair of pairs) {
    const idx = Math.min(binCount - 1, Math.floor(pair.predictedProbability * binCount));
    bins[idx].count += 1;
    binPredSum[idx] += pair.predictedProbability;
    binOutcomeSum[idx] += pair.outcome;
  }
  let occupied = 0;
  for (let i = 0; i < binCount; i += 1) {
    if (bins[i].count === 0) continue;
    occupied += 1;
    bins[i].meanPredicted = binPredSum[i] / bins[i].count;
    bins[i].observedRate = binOutcomeSum[i] / bins[i].count;
    bins[i].gap = Math.abs(bins[i].meanPredicted! - bins[i].observedRate!);
  }
  const binCoverage = occupied / binCount;

  const blockers: string[] = [];
  if (!enabled) blockers.push('disabled-fail-closed');
  if (stale) blockers.push('stale-samples');

  let verdict: SourceCalibrationVerdict;
  let meanPredicted: number | null = null;
  let baseRate: number | null = null;
  let bias: number | null = null;
  let ece: number | null = null;
  let mce: number | null = null;
  let brierScore: number | null = null;
  let logLoss: number | null = null;
  let logLossClippedCount = 0;
  let sharpness: number | null = null;

  if (pairCount < minPairs) {
    verdict = 'insufficient-data';
    blockers.push('too-few-pairs');
  } else {
    meanPredicted = pairs.reduce((a, p) => a + p.predictedProbability, 0) / pairCount;
    baseRate = pairs.reduce((a, p) => a + p.outcome, 0) / pairCount;
    bias = meanPredicted - baseRate;
    ece = bins.reduce(
      (a, b) => a + (b.count / pairCount) * (b.gap ?? 0),
      0,
    );
    mce = Math.max(...bins.map((b) => b.gap ?? 0));
    brierScore =
      pairs.reduce((a, p) => a + (p.predictedProbability - p.outcome) ** 2, 0) /
      pairCount;
    let logSum = 0;
    for (const pair of pairs) {
      const raw = pair.predictedProbability;
      const clipped = Math.min(1 - epsilon, Math.max(epsilon, raw));
      if (clipped !== raw) logLossClippedCount += 1;
      logSum += pair.outcome === 1 ? -Math.log(clipped) : -Math.log(1 - clipped);
    }
    logLoss = logSum / pairCount;
    sharpness =
      pairs.reduce((a, p) => a + (p.predictedProbability - meanPredicted!) ** 2, 0) /
      pairCount;

    if (ece > maxEce) blockers.push('ece-above-threshold');
    if (bias > maxBias) {
      verdict = 'overconfident';
      blockers.push('bias-above-threshold');
    } else if (bias < -maxBias) {
      verdict = 'underconfident';
      blockers.push('bias-below-threshold');
    } else if (ece > maxEce) {
      verdict = 'miscalibrated';
    } else {
      verdict = 'calibrated';
    }
  }

  const requiresCommanderReview =
    verdict === 'miscalibrated' ||
    verdict === 'overconfident' ||
    verdict === 'underconfident';
  if (requiresCommanderReview && !input.remediationPlanRef) {
    blockers.push('missing-remediation-plan');
  }

  const passed = enabled && verdict === 'calibrated' && !stale;
  return {
    enabled,
    sourceId,
    verdict,
    fetchAllowed: passed,
    pairCount,
    binCount,
    bins,
    binCoverage,
    meanPredicted,
    baseRate,
    bias,
    ece,
    mce,
    brierScore,
    logLoss,
    logLossClippedCount,
    sharpness,
    lastSampleAgeMs,
    stale,
    requiresCommanderReview,
    blockers,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceCalibrationTrusted(
  summary: SourceCalibrationSummary,
  enabled = false,
): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-calibration: disabled fail-closed, assertion refused');
  }
  if (summary.verdict === 'insufficient-data') {
    throw new Error('source-calibration: insufficient pairs, calibration unproven');
  }
  if (summary.stale) {
    throw new Error('source-calibration: stale samples, calibration not current');
  }
  if (summary.verdict !== 'calibrated') {
    throw new Error(
      `source-calibration: verdict ${summary.verdict} is not calibrated (ece=${summary.ece}, bias=${summary.bias})`,
    );
  }
}

export function summarizeSourceCalibrations(
  summaries: SourceCalibrationSummary[],
  enabled = false,
): SourceCalibrationBatchSummary {
  const seen = new Set<string>();
  for (const s of summaries) {
    if (seen.has(s.sourceId)) {
      throw new Error(`source-calibration: duplicate sourceId ${s.sourceId}`);
    }
    seen.add(s.sourceId);
  }
  const keys = (v: SourceCalibrationVerdict) =>
    summaries.filter((s) => s.verdict === v).map((s) => s.sourceId);
  return {
    enabled,
    total: summaries.length,
    calibratedKeys: keys('calibrated'),
    overconfidentKeys: keys('overconfident'),
    underconfidentKeys: keys('underconfident'),
    miscalibratedKeys: keys('miscalibrated'),
    insufficientDataKeys: keys('insufficient-data'),
    passed:
      enabled && summaries.length > 0 && summaries.every((s) => s.passed),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
