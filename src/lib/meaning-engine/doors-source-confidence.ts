// 意义引擎源置信口径 · 真接线新功能片 (liudi-new-s2w118-1225, 2026-12-25)
//
// 管"一扇源的历史表现够不够格被信任":与校准/健康分片分工——
// 校准管报出的概率对不对版,健康分管多维打分,本片管统计置信:
// 成功率的点估计好看不算数,要看置信区间下界够不够高、样本
// 够不够多且够新、证据齐不齐、有没有独立佐证。十次全对的
// 下界远低于一千次九成五,不拿小样本全对冒充高置信。
// - 每笔观测须 observationId+observedAt,outcome 只认
//   success/failure/contradicted;重复 id、异源、乱序、未来、
//   态外直接抛。evidenceRef 缺失不抛但逐笔计数拉低证据覆盖,
//   无证据的成功不冒充实证。
// - 新近加权:权重按半衰期(可配)衰减,有效样本量=权重和,
//   加权成功率与有效样本量喂 Wilson 区间(近似,明标);
//   老样本撑不起今天的置信,半衰期外权重如实变小不截断垫数。
// - Wilson 区间:置信水平只认 0.9/0.95/0.99 三档登记 z 值,
//   档外抛;区间宽=不确定,宽度如实报。样本不足(可配)判
//   insufficient-data,区间与率恒 null 不垫。
// - 判定分开:下界达可配线且证据覆盖/独立佐证/矛盾率/新鲜度
//   全过才 trusted;上界都够不到线判 low-confidence;区间跨线
//   判 moderate-confidence(说不准,不挑好看的报);矛盾率超线
//   判 contradicted 优先于下界——自相矛盾的源下界再高不采信。
// - 独立佐证:corroboratorId 与 sourceId 相同是自证不计数并
//   点名;独立佐证席数不足(可配)恒挡 trusted。
// - 新鲜度:末观测超龄(可配)点名 stale-observations 恒挡
//   passed,旧置信不冒充当前可信。
// - 门槛全可配不写死:默认值只是口径起点;坏配置抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常但
//   fetchAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读置信不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进置信账。

export type SourceConfidenceOutcome = 'success' | 'failure' | 'contradicted';

export interface SourceConfidenceObservation {
  observationId: string;
  sourceId: string;
  outcome: SourceConfidenceOutcome;
  /** 证据指针;缺失不抛但拉低证据覆盖,无证据成功不冒充实证。 */
  evidenceRef?: string | null;
  /** 佐证席;与 sourceId 相同为自证不计独立佐证。 */
  corroboratorId?: string | null;
  observedAt: string;
}

export interface SourceConfidenceInput {
  sourceId: string;
  observations: SourceConfidenceObservation[];
  /** 置信不良须有整治计划引用,无计划点名不裸奔。 */
  remediationPlanRef?: string | null;
  /** 判读时刻,必填,不拿系统时钟冒充证据时刻。 */
  now: string;
}

export interface SourceConfidenceConfig {
  /** 最少观测笔数,可配;默认 20。 */
  minObservations?: number;
  /** 置信水平,只认 0.9/0.95/0.99;默认 0.95。 */
  confidenceLevel?: 0.9 | 0.95 | 0.99;
  /** Wilson 下界达标线 0..1,可配;默认 0.8。 */
  minLowerBound?: number;
  /** 新近加权半衰期天数,可配;默认 30。 */
  halfLifeDays?: number;
  /** 证据覆盖下限 0..1,可配;默认 1。 */
  minEvidenceCoverage?: number;
  /** 独立佐证席数下限,可配;默认 2。 */
  minIndependentCorroborators?: number;
  /** 矛盾率上限 0..1,可配;默认 0.05。 */
  maxContradictionRate?: number;
  /** 末观测最大龄毫秒,可配;默认 7 天。 */
  maxObservationAgeMs?: number;
}

export type SourceConfidenceVerdict =
  | 'trusted'
  | 'moderate-confidence'
  | 'low-confidence'
  | 'contradicted'
  | 'insufficient-data';

export interface SourceConfidenceSummary {
  enabled: boolean;
  sourceId: string;
  verdict: SourceConfidenceVerdict;
  /** 关着/非 trusted/stale 恒 false,不垫放行。 */
  fetchAllowed: boolean;
  observationCount: number;
  successCount: number;
  failureCount: number;
  contradictedCount: number;
  /** 新近加权有效样本量;样本不足恒 null。 */
  effectiveSampleSize: number | null;
  /** 新近加权成功率(矛盾按失败计);样本不足恒 null。 */
  weightedSuccessRate: number | null;
  confidenceLevel: number;
  /** Wilson 区间下界;样本不足恒 null。 */
  lowerBound: number | null;
  /** Wilson 区间上界;样本不足恒 null。 */
  upperBound: number | null;
  /** 区间宽度=不确定度;样本不足恒 null。 */
  intervalWidth: number | null;
  /** 有证据观测占比;无观测恒 0。 */
  evidenceCoverage: number;
  missingEvidenceCount: number;
  /** 独立佐证席数(自证不计)。 */
  independentCorroboratorCount: number;
  /** 自证笔数,点名不冒充独立佐证。 */
  selfCorroborationCount: number;
  /** 矛盾占比;样本不足恒 null。 */
  contradictionRate: number | null;
  lastObservationAgeMs: number | null;
  stale: boolean;
  requiresCommanderReview: boolean;
  blockers: string[];
  /** 开着且 trusted 且不 stale 才 true。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceConfidenceBatchSummary {
  enabled: boolean;
  total: number;
  trustedKeys: string[];
  moderateConfidenceKeys: string[];
  lowConfidenceKeys: string[];
  contradictedKeys: string[];
  insufficientDataKeys: string[];
  /** 空批恒 false;全 trusted 且开着才 true。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** 登记置信水平与 z 值,档外不自创。 */
export const SOURCE_CONFIDENCE_Z: Readonly<Record<string, number>> = {
  '0.9': 1.6448536269514722,
  '0.95': 1.959963984540054,
  '0.99': 2.5758293035489004,
};

export const SOURCE_CONFIDENCE_SNAPSHOT = {
  defaultEnabled: false,
  verdicts: [
    'trusted',
    'moderate-confidence',
    'low-confidence',
    'contradicted',
    'insufficient-data',
  ],
  outcomes: ['success', 'failure', 'contradicted'],
  confidenceLevels: [0.9, 0.95, 0.99],
  lowerBoundDecidesNotPointEstimate: true,
  recencyWeightedEffectiveSample: true,
  wilsonIntervalApproximateDeclared: true,
  missingEvidenceLowersCoverage: true,
  selfCorroborationNotIndependent: true,
  contradictionOverridesLowerBound: true,
  insufficientIsNotTrusted: true,
  lowConfidenceRequiresRemediationPlan: true,
  defaultMinObservations: 20,
  defaultConfidenceLevel: 0.95,
  defaultMinLowerBound: 0.8,
  defaultHalfLifeDays: 30,
  defaultMinEvidenceCoverage: 1,
  defaultMinIndependentCorroborators: 2,
  defaultMaxContradictionRate: 0.05,
  defaultMaxObservationAgeMs: 7 * DAY_MS,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

function positiveInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`source-confidence: invalid ${name} ${value}`);
  }
  return value;
}
function unitInterval(value: number, name: string, allowZero = false): number {
  const lowOk = allowZero ? value >= 0 : value > 0;
  if (!Number.isFinite(value) || !lowOk || value > 1) {
    throw new Error(`source-confidence: invalid ${name} ${value}`);
  }
  return value;
}
function nonEmpty(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`source-confidence: ${name} is required`);
  }
  return value;
}

export function evaluateSourceConfidence(
  input: SourceConfidenceInput,
  config: SourceConfidenceConfig = {},
  enabled = false,
): SourceConfidenceSummary {
  const minObservations = positiveInt(
    config.minObservations ?? SOURCE_CONFIDENCE_SNAPSHOT.defaultMinObservations,
    'minObservations',
  );
  if (minObservations < 5) {
    throw new Error('source-confidence: minObservations must be at least 5');
  }
  const confidenceLevel =
    config.confidenceLevel ?? SOURCE_CONFIDENCE_SNAPSHOT.defaultConfidenceLevel;
  const z = SOURCE_CONFIDENCE_Z[String(confidenceLevel)];
  if (z === undefined) {
    throw new Error(
      `source-confidence: confidenceLevel must be 0.9, 0.95 or 0.99: ${confidenceLevel}`,
    );
  }
  const minLowerBound = unitInterval(
    config.minLowerBound ?? SOURCE_CONFIDENCE_SNAPSHOT.defaultMinLowerBound,
    'minLowerBound',
  );
  const halfLifeDays = config.halfLifeDays ??
    SOURCE_CONFIDENCE_SNAPSHOT.defaultHalfLifeDays;
  if (!Number.isFinite(halfLifeDays) || halfLifeDays <= 0) {
    throw new Error(`source-confidence: invalid halfLifeDays ${halfLifeDays}`);
  }
  const minEvidenceCoverage = unitInterval(
    config.minEvidenceCoverage ??
      SOURCE_CONFIDENCE_SNAPSHOT.defaultMinEvidenceCoverage,
    'minEvidenceCoverage',
    true,
  );
  const minCorroborators = config.minIndependentCorroborators ??
    SOURCE_CONFIDENCE_SNAPSHOT.defaultMinIndependentCorroborators;
  if (!Number.isInteger(minCorroborators) || minCorroborators < 0) {
    throw new Error(
      `source-confidence: invalid minIndependentCorroborators ${minCorroborators}`,
    );
  }
  const maxContradictionRate = unitInterval(
    config.maxContradictionRate ??
      SOURCE_CONFIDENCE_SNAPSHOT.defaultMaxContradictionRate,
    'maxContradictionRate',
    true,
  );
  const maxObservationAgeMs = positiveInt(
    config.maxObservationAgeMs ??
      SOURCE_CONFIDENCE_SNAPSHOT.defaultMaxObservationAgeMs,
    'maxObservationAgeMs',
  );

  const sourceId = nonEmpty(input.sourceId, 'sourceId');
  const nowMs = Date.parse(nonEmpty(input.now, 'now'));
  if (!Number.isFinite(nowMs)) {
    throw new Error(`source-confidence: invalid now ${input.now}`);
  }
  if (!Array.isArray(input.observations)) {
    throw new Error('source-confidence: observations must be an array');
  }

  const seen = new Set<string>();
  const corroborators = new Set<string>();
  let previousMs = -Infinity;
  let successCount = 0;
  let failureCount = 0;
  let contradictedCount = 0;
  let missingEvidenceCount = 0;
  let selfCorroborationCount = 0;
  let weightSum = 0;
  let weightedSuccess = 0;
  for (const obs of input.observations) {
    const observationId = nonEmpty(obs.observationId, 'observationId');
    if (seen.has(observationId)) {
      throw new Error(`source-confidence: duplicate observationId ${observationId}`);
    }
    seen.add(observationId);
    if (obs.sourceId !== sourceId) {
      throw new Error(
        `source-confidence: observation ${observationId} sourceId ${obs.sourceId} is not ${sourceId}`,
      );
    }
    if (
      obs.outcome !== 'success' &&
      obs.outcome !== 'failure' &&
      obs.outcome !== 'contradicted'
    ) {
      throw new Error(
        `source-confidence: observation ${observationId} outcome not registered: ${obs.outcome}`,
      );
    }
    const observedMs = Date.parse(nonEmpty(obs.observedAt, 'observedAt'));
    if (!Number.isFinite(observedMs)) {
      throw new Error(`source-confidence: observation ${observationId} invalid observedAt`);
    }
    if (observedMs > nowMs) {
      throw new Error(`source-confidence: observation ${observationId} observed in the future`);
    }
    if (observedMs < previousMs) {
      throw new Error(`source-confidence: observation ${observationId} out of order`);
    }
    previousMs = observedMs;
    if (obs.outcome === 'success') successCount += 1;
    else if (obs.outcome === 'failure') failureCount += 1;
    else contradictedCount += 1;
    if (typeof obs.evidenceRef !== 'string' || obs.evidenceRef.trim() === '') {
      missingEvidenceCount += 1;
    }
    if (typeof obs.corroboratorId === 'string' && obs.corroboratorId.trim() !== '') {
      if (obs.corroboratorId === sourceId) selfCorroborationCount += 1;
      else corroborators.add(obs.corroboratorId);
    }
    const ageDays = (nowMs - observedMs) / DAY_MS;
    const weight = Math.pow(0.5, ageDays / halfLifeDays);
    weightSum += weight;
    if (obs.outcome === 'success') weightedSuccess += weight;
  }

  const observationCount = input.observations.length;
  const lastObservationAgeMs = observationCount > 0 ? nowMs - previousMs : null;
  const stale =
    lastObservationAgeMs !== null && lastObservationAgeMs > maxObservationAgeMs;
  const evidenceCoverage =
    observationCount > 0
      ? (observationCount - missingEvidenceCount) / observationCount
      : 0;
  const independentCorroboratorCount = corroborators.size;

  const blockers: string[] = [];
  if (!enabled) blockers.push('disabled-fail-closed');
  if (stale) blockers.push('stale-observations');
  if (selfCorroborationCount > 0) blockers.push('self-corroboration-not-independent');

  let verdict: SourceConfidenceVerdict;
  let effectiveSampleSize: number | null = null;
  let weightedSuccessRate: number | null = null;
  let lowerBound: number | null = null;
  let upperBound: number | null = null;
  let intervalWidth: number | null = null;
  let contradictionRate: number | null = null;

  if (observationCount < minObservations) {
    verdict = 'insufficient-data';
    blockers.push('too-few-observations');
  } else {
    effectiveSampleSize = weightSum;
    weightedSuccessRate = weightedSuccess / weightSum;
    contradictionRate = contradictedCount / observationCount;
    // Wilson 区间以有效样本量近似,明标不冒充精确二项区间。
    const n = weightSum;
    const p = weightedSuccessRate;
    const denom = 1 + (z * z) / n;
    const centre = (p + (z * z) / (2 * n)) / denom;
    const margin =
      (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denom;
    lowerBound = Math.max(0, centre - margin);
    upperBound = Math.min(1, centre + margin);
    intervalWidth = upperBound - lowerBound;

    if (evidenceCoverage < minEvidenceCoverage) {
      blockers.push('evidence-coverage-below-threshold');
    }
    if (independentCorroboratorCount < minCorroborators) {
      blockers.push('insufficient-independent-corroboration');
    }
    if (contradictionRate > maxContradictionRate) {
      blockers.push('contradiction-rate-above-threshold');
    }
    if (lowerBound < minLowerBound) blockers.push('lower-bound-below-threshold');

    if (contradictionRate > maxContradictionRate) {
      verdict = 'contradicted';
    } else if (upperBound < minLowerBound) {
      verdict = 'low-confidence';
    } else if (
      lowerBound >= minLowerBound &&
      evidenceCoverage >= minEvidenceCoverage &&
      independentCorroboratorCount >= minCorroborators
    ) {
      verdict = 'trusted';
    } else {
      verdict = 'moderate-confidence';
    }
  }

  const requiresCommanderReview =
    verdict === 'low-confidence' || verdict === 'contradicted';
  if (requiresCommanderReview && !input.remediationPlanRef) {
    blockers.push('missing-remediation-plan');
  }

  const passed = enabled && verdict === 'trusted' && !stale;
  return {
    enabled,
    sourceId,
    verdict,
    fetchAllowed: passed,
    observationCount,
    successCount,
    failureCount,
    contradictedCount,
    effectiveSampleSize,
    weightedSuccessRate,
    confidenceLevel,
    lowerBound,
    upperBound,
    intervalWidth,
    evidenceCoverage,
    missingEvidenceCount,
    independentCorroboratorCount,
    selfCorroborationCount,
    contradictionRate,
    lastObservationAgeMs,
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

export function assertSourceConfidenceTrusted(
  summary: SourceConfidenceSummary,
  enabled = false,
): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-confidence: disabled fail-closed, trust not asserted');
  }
  if (!summary.passed) {
    throw new Error(
      `source-confidence: ${summary.sourceId} not trusted (${summary.verdict}): ${summary.blockers.join(', ')}`,
    );
  }
}

export function summarizeSourceConfidences(
  summaries: SourceConfidenceSummary[],
  enabled = false,
): SourceConfidenceBatchSummary {
  const pick = (v: SourceConfidenceVerdict) =>
    summaries.filter((s) => s.verdict === v).map((s) => s.sourceId);
  return {
    enabled,
    total: summaries.length,
    trustedKeys: pick('trusted'),
    moderateConfidenceKeys: pick('moderate-confidence'),
    lowConfidenceKeys: pick('low-confidence'),
    contradictedKeys: pick('contradicted'),
    insufficientDataKeys: pick('insufficient-data'),
    passed:
      enabled && summaries.length > 0 && summaries.every((s) => s.passed),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
