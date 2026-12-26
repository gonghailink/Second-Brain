// 意义引擎源分层口径 · 真接线新功能片 (liudi-new-s2w129-1225, 2026-12-25)
//
// 管"一个源的总体被分成哪些层、每层抽了多少样本、样本占比
// 对不对得上总体占比、权重会不会被某一层拉爆":与分段分工——
// 分段管数据域区间拼不拼得满,本片管分层抽样的代表性账;
// 与排名/选择分工——那两片管源与源谁优先,本片管单源内部
// 各层抽样配比;与亲缘分工——亲缘管源沾亲冒充独立,本片管
// 层与层之间样本分配失衡冒充全域结论。
// - 每层 populationCount/sampleCount 须非负整数,样本不得超过
//   本层总体(无放回口径),超了直接抛,不拿不可能的样本垫账。
//   总体为零的层样本必为零,空层单列不进占比分母冒充覆盖。
// - 占比逐层对版:populationShare 与 sampleShare 分开报,
//   偏差 = |样本占比-总体占比|,超 maxShareDeviation(可配)
//   逐层点名 imbalanced;分母为零占比恒 null 不垫判定。
// - 权重逐层算:weight = 总体占比/样本占比,样本为零权重恒
//   null(没抽到的层权重无穷大,不许填 1 蒙混);最大/最小
//   权重比超 maxWeightRatio(可配)判 imbalanced——权重拉爆
//   说明结论被少数层绑架。Kish 有效样本量与设计效应如实报,
//   分母为零恒 null。
// - 覆盖与下限:有样本的层数/非空层数 = 覆盖率,低于
//   minCoverageRatio(可配)判 undercovered;单层样本少于
//   minSamplePerStratum(可配)逐层点名 thin,不拿一两个
//   样本代表一整层。无层登记恒 insufficient-data。
// - 总量对账:各层总体/样本求和与 declaredPopulationTotal /
//   declaredSampleTotal(注入时)逐数对版,不等点名
//   total-mismatch;未注入恒 null 不垫判定。
// - 摘要实查:每层 digest 须 64 位十六进制,坏形直接抛;
//   observedDigest 注入且不符判 compromised 优先一切,
//   篡改层逐件点名,无整治计划不许 passed。
// - 新鲜度:层 capturedAt 未来时刻直接抛;最新层距 now 超
//   staleMs(可配)判 stale——分层账再齐,太旧不冒充现况。
// - 证据必填防混账:每层须 stratumId+sourceId+evidenceRef,
//   id 重复/异源混入直接抛,不拿别源的层垫本源的账。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   (占比/偏差/权重/覆盖照常点名)但 fetchAllowed 恒 false、
//   passed 恒 false、断言恒抛,不垫放行。
// - 本片只判读分层不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进分层账
//   冒充实测。

export interface SourceStratum {
  stratumId: string;
  sourceId: string;
  /** 本层总体数,非负整数。 */
  populationCount: number;
  /** 本层样本数,非负整数且不得超过 populationCount。 */
  sampleCount: number;
  /** 64 位十六进制摘要。 */
  digest: string;
  /** 实查摘要;注入且与 digest 不符判 compromised。 */
  observedDigest?: string;
  capturedAt: string;
  evidenceRef: string;
}

export interface SourceStratificationInput {
  sourceId: string;
  strata: SourceStratum[];
  /** 声明总体总量;注入时与各层求和逐数对版,未注入恒 null。 */
  declaredPopulationTotal?: number;
  /** 声明样本总量;注入时与各层求和逐数对版,未注入恒 null。 */
  declaredSampleTotal?: number;
  now: string;
}

export interface SourceStratificationConfig {
  /** 最少非空层数,可配正整数;默认 1 只是口径起点。 */
  minStrata?: number;
  /** 单层样本下限,可配非负整数;未注入不判定 thin。 */
  minSamplePerStratum?: number;
  /** 占比偏差上限 0..1,可配;未注入不判定 imbalanced(偏差)。 */
  maxShareDeviation?: number;
  /** 最大/最小权重比上限,可配 >=1;未注入不判定 imbalanced(权重)。 */
  maxWeightRatio?: number;
  /** 覆盖率下限 0..1,可配;默认 1(每层有样本)只是口径起点。 */
  minCoverageRatio?: number;
  /** 最新层陈旧线毫秒,可配正整数;未注入不判定 stale。 */
  staleMs?: number;
}

export type SourceStratificationState =
  | 'balanced'
  | 'imbalanced'
  | 'undercovered'
  | 'stale'
  | 'compromised'
  | 'insufficient-data';

export interface StratumReading {
  stratumId: string;
  populationCount: number;
  sampleCount: number;
  /** 总体占比;总体总量为零恒 null。 */
  populationShare: number | null;
  /** 样本占比;样本总量为零恒 null。 */
  sampleShare: number | null;
  /** |样本占比-总体占比|;任一占比为 null 恒 null。 */
  shareDeviation: number | null;
  /** 总体占比/样本占比;样本为零或占比为 null 恒 null,不填 1。 */
  weight: number | null;
}

export interface SourceStratificationSummary {
  enabled: boolean;
  sourceId: string;
  state: SourceStratificationState;
  stratumCount: number;
  /** populationCount>0 的层数;空层不进覆盖分母。 */
  nonEmptyStratumCount: number;
  emptyStratumIds: string[];
  populationTotal: number;
  sampleTotal: number;
  declaredPopulationTotal: number | null;
  declaredSampleTotal: number | null;
  populationTotalMatches: boolean | null;
  sampleTotalMatches: boolean | null;
  readings: StratumReading[];
  /** 有样本的非空层数。 */
  coveredStratumCount: number;
  /** covered/nonEmpty;nonEmpty 为零恒 null。 */
  coverageRatio: number | null;
  missingStratumIds: string[];
  thinStratumIds: string[];
  imbalancedStratumIds: string[];
  maxShareDeviationObserved: number | null;
  /** 最大/最小权重比;可算权重少于 2 个恒 null。 */
  weightRatio: number | null;
  /** Kish 有效样本量;样本总量为零恒 null。 */
  effectiveSampleSize: number | null;
  /** sampleTotal/effectiveSampleSize;ESS 为 null 或零恒 null。 */
  designEffect: number | null;
  compromisedStratumIds: string[];
  newestCapturedAt: string | null;
  blockers: string[];
  fetchAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceStratificationBatchSummary {
  enabled: boolean;
  total: number;
  balancedSourceIds: string[];
  imbalancedSourceIds: string[];
  undercoveredSourceIds: string[];
  staleSourceIds: string[];
  compromisedSourceIds: string[];
  insufficientSourceIds: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const SOURCE_STRATIFICATION_SNAPSHOT = {
  defaultEnabled: false,
  states: [
    'balanced',
    'imbalanced',
    'undercovered',
    'stale',
    'compromised',
    'insufficient-data',
  ],
  sampleExceedsPopulationAllowed: false,
  missingStratumWeight: null,
  emptyStratumCountsCoverage: false,
  evidenceRequired: true,
  emptyIsPass: false,
  defaultMinStrata: 1,
  defaultMinCoverageRatio: 1,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
  commanderReportedDoorsUnverified: [220, 221, 222],
} as const;

const DIGEST_RE = /^[0-9a-f]{64}$/i;

function requireNonEmpty(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${name} must be a non-empty string`);
  }
  return value;
}

function requireCount(value: unknown, name: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new Error(`${name} must be a non-negative integer`);
  }
  return value;
}

function parseTime(value: unknown, name: string): number {
  const text = requireNonEmpty(value, name);
  const ms = Date.parse(text);
  if (!Number.isFinite(ms)) throw new Error(`${name} must be a valid timestamp`);
  return ms;
}

function validateConfig(config: SourceStratificationConfig): Required<
  Pick<SourceStratificationConfig, 'minStrata' | 'minCoverageRatio'>
> &
  SourceStratificationConfig {
  const minStrata = config.minStrata ?? 1;
  if (!Number.isInteger(minStrata) || minStrata < 1) {
    throw new Error('minStrata must be a positive integer');
  }
  const minCoverageRatio = config.minCoverageRatio ?? 1;
  if (
    typeof minCoverageRatio !== 'number' ||
    !Number.isFinite(minCoverageRatio) ||
    minCoverageRatio < 0 ||
    minCoverageRatio > 1
  ) {
    throw new Error('minCoverageRatio must be within 0..1');
  }
  if (config.minSamplePerStratum !== undefined) {
    requireCount(config.minSamplePerStratum, 'minSamplePerStratum');
  }
  if (config.maxShareDeviation !== undefined) {
    const v = config.maxShareDeviation;
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 1) {
      throw new Error('maxShareDeviation must be within 0..1');
    }
  }
  if (config.maxWeightRatio !== undefined) {
    const v = config.maxWeightRatio;
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 1) {
      throw new Error('maxWeightRatio must be >= 1');
    }
  }
  if (config.staleMs !== undefined) {
    if (!Number.isInteger(config.staleMs) || config.staleMs < 1) {
      throw new Error('staleMs must be a positive integer');
    }
  }
  return { ...config, minStrata, minCoverageRatio };
}

export function summarizeSourceStratification(
  input: SourceStratificationInput,
  config: SourceStratificationConfig = {},
  enabled = false,
): SourceStratificationSummary {
  const cfg = validateConfig(config);
  const sourceId = requireNonEmpty(input?.sourceId, 'sourceId');
  const nowMs = parseTime(input?.now, 'now');
  if (!Array.isArray(input?.strata)) throw new Error('strata must be an array');
  const declaredPopulationTotal =
    input.declaredPopulationTotal === undefined
      ? null
      : requireCount(input.declaredPopulationTotal, 'declaredPopulationTotal');
  const declaredSampleTotal =
    input.declaredSampleTotal === undefined
      ? null
      : requireCount(input.declaredSampleTotal, 'declaredSampleTotal');

  const seen = new Set<string>();
  const compromisedStratumIds: string[] = [];
  let newestMs: number | null = null;
  let newestCapturedAt: string | null = null;

  for (const stratum of input.strata) {
    const stratumId = requireNonEmpty(stratum?.stratumId, 'stratumId');
    if (seen.has(stratumId)) throw new Error(`duplicate stratumId: ${stratumId}`);
    seen.add(stratumId);
    if (requireNonEmpty(stratum?.sourceId, 'stratum.sourceId') !== sourceId) {
      throw new Error(`stratum ${stratumId} belongs to another source`);
    }
    requireNonEmpty(stratum?.evidenceRef, 'evidenceRef');
    const populationCount = requireCount(stratum?.populationCount, 'populationCount');
    const sampleCount = requireCount(stratum?.sampleCount, 'sampleCount');
    if (sampleCount > populationCount) {
      throw new Error(`stratum ${stratumId} sampleCount exceeds populationCount`);
    }
    const digest = requireNonEmpty(stratum?.digest, 'digest');
    if (!DIGEST_RE.test(digest)) {
      throw new Error(`stratum ${stratumId} digest must be 64 hex chars`);
    }
    if (stratum.observedDigest !== undefined) {
      const observed = requireNonEmpty(stratum.observedDigest, 'observedDigest');
      if (!DIGEST_RE.test(observed)) {
        throw new Error(`stratum ${stratumId} observedDigest must be 64 hex chars`);
      }
      if (observed.toLowerCase() !== digest.toLowerCase()) {
        compromisedStratumIds.push(stratumId);
      }
    }
    const capturedMs = parseTime(stratum?.capturedAt, 'capturedAt');
    if (capturedMs > nowMs) {
      throw new Error(`stratum ${stratumId} capturedAt is in the future`);
    }
    if (newestMs === null || capturedMs > newestMs) {
      newestMs = capturedMs;
      newestCapturedAt = stratum.capturedAt;
    }
  }

  const populationTotal = input.strata.reduce((sum, s) => sum + s.populationCount, 0);
  const sampleTotal = input.strata.reduce((sum, s) => sum + s.sampleCount, 0);
  const nonEmpty = input.strata.filter((s) => s.populationCount > 0);
  const emptyStratumIds = input.strata
    .filter((s) => s.populationCount === 0)
    .map((s) => s.stratumId);
  const covered = nonEmpty.filter((s) => s.sampleCount > 0);
  const missingStratumIds = nonEmpty
    .filter((s) => s.sampleCount === 0)
    .map((s) => s.stratumId);
  const coverageRatio =
    nonEmpty.length === 0 ? null : covered.length / nonEmpty.length;

  const readings: StratumReading[] = input.strata.map((s) => {
    const populationShare =
      populationTotal === 0 ? null : s.populationCount / populationTotal;
    const sampleShare = sampleTotal === 0 ? null : s.sampleCount / sampleTotal;
    const shareDeviation =
      populationShare === null || sampleShare === null
        ? null
        : Math.abs(sampleShare - populationShare);
    const weight =
      populationShare === null || sampleShare === null || sampleShare === 0
        ? null
        : populationShare / sampleShare;
    return {
      stratumId: s.stratumId,
      populationCount: s.populationCount,
      sampleCount: s.sampleCount,
      populationShare,
      sampleShare,
      shareDeviation,
      weight,
    };
  });

  const deviations = readings
    .map((r) => r.shareDeviation)
    .filter((v): v is number => v !== null);
  const maxShareDeviationObserved =
    deviations.length === 0 ? null : Math.max(...deviations);
  const imbalancedStratumIds =
    cfg.maxShareDeviation === undefined
      ? []
      : readings
          .filter(
            (r) =>
              r.shareDeviation !== null && r.shareDeviation > cfg.maxShareDeviation!,
          )
          .map((r) => r.stratumId);

  const weights = readings
    .map((r) => r.weight)
    .filter((v): v is number => v !== null && v > 0);
  const weightRatio =
    weights.length < 2 ? null : Math.max(...weights) / Math.min(...weights);

  // Kish ESS: per-unit weight w = populationCount/sampleCount within a stratum.
  let effectiveSampleSize: number | null = null;
  if (sampleTotal > 0) {
    let sumW = 0;
    let sumW2 = 0;
    for (const s of covered) {
      const w = s.populationCount / s.sampleCount;
      sumW += s.sampleCount * w;
      sumW2 += s.sampleCount * w * w;
    }
    effectiveSampleSize = sumW2 === 0 ? null : (sumW * sumW) / sumW2;
  }
  const designEffect =
    effectiveSampleSize === null || effectiveSampleSize === 0
      ? null
      : sampleTotal / effectiveSampleSize;

  const thinStratumIds =
    cfg.minSamplePerStratum === undefined
      ? []
      : nonEmpty
          .filter((s) => s.sampleCount < cfg.minSamplePerStratum!)
          .map((s) => s.stratumId);

  const populationTotalMatches =
    declaredPopulationTotal === null
      ? null
      : populationTotal === declaredPopulationTotal;
  const sampleTotalMatches =
    declaredSampleTotal === null ? null : sampleTotal === declaredSampleTotal;

  const blockers: string[] = [];
  if (compromisedStratumIds.length > 0) {
    blockers.push(`compromised:${compromisedStratumIds.join(',')}`);
  }
  if (nonEmpty.length < cfg.minStrata) {
    blockers.push(`insufficient-strata:${nonEmpty.length}<${cfg.minStrata}`);
  }
  if (sampleTotal === 0 && nonEmpty.length > 0) blockers.push('no-samples');
  if (coverageRatio !== null && coverageRatio < cfg.minCoverageRatio) {
    blockers.push(`undercovered:${covered.length}/${nonEmpty.length}`);
  }
  if (missingStratumIds.length > 0) {
    blockers.push(`missing:${missingStratumIds.join(',')}`);
  }
  if (thinStratumIds.length > 0) {
    blockers.push(`thin:${thinStratumIds.join(',')}`);
  }
  if (imbalancedStratumIds.length > 0) {
    blockers.push(`imbalanced:${imbalancedStratumIds.join(',')}`);
  }
  if (
    cfg.maxWeightRatio !== undefined &&
    weightRatio !== null &&
    weightRatio > cfg.maxWeightRatio
  ) {
    blockers.push(`weight-ratio:${weightRatio}>${cfg.maxWeightRatio}`);
  }
  if (populationTotalMatches === false) blockers.push('population-total-mismatch');
  if (sampleTotalMatches === false) blockers.push('sample-total-mismatch');
  const stale =
    cfg.staleMs !== undefined &&
    newestMs !== null &&
    nowMs - newestMs > cfg.staleMs;
  if (stale) blockers.push('stale');

  let state: SourceStratificationState;
  if (compromisedStratumIds.length > 0) state = 'compromised';
  else if (nonEmpty.length < cfg.minStrata || sampleTotal === 0) {
    state = 'insufficient-data';
  } else if (stale) state = 'stale';
  else if (
    (coverageRatio !== null && coverageRatio < cfg.minCoverageRatio) ||
    thinStratumIds.length > 0
  ) {
    state = 'undercovered';
  } else if (
    imbalancedStratumIds.length > 0 ||
    (cfg.maxWeightRatio !== undefined &&
      weightRatio !== null &&
      weightRatio > cfg.maxWeightRatio) ||
    populationTotalMatches === false ||
    sampleTotalMatches === false
  ) {
    state = 'imbalanced';
  } else state = 'balanced';

  const passed = enabled && state === 'balanced' && blockers.length === 0;
  return {
    enabled,
    sourceId,
    state,
    stratumCount: input.strata.length,
    nonEmptyStratumCount: nonEmpty.length,
    emptyStratumIds,
    populationTotal,
    sampleTotal,
    declaredPopulationTotal,
    declaredSampleTotal,
    populationTotalMatches,
    sampleTotalMatches,
    readings,
    coveredStratumCount: covered.length,
    coverageRatio,
    missingStratumIds,
    thinStratumIds,
    imbalancedStratumIds,
    maxShareDeviationObserved,
    weightRatio,
    effectiveSampleSize,
    designEffect,
    compromisedStratumIds,
    newestCapturedAt,
    blockers,
    fetchAllowed: passed,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceStratificationPassed(
  summary: SourceStratificationSummary,
): void {
  if (!summary.enabled) throw new Error('source stratification is disabled');
  if (!summary.passed) {
    throw new Error(
      `source stratification not passed: ${summary.state} ${summary.blockers.join(';')}`,
    );
  }
}

export function summarizeSourceStratificationBatch(
  inputs: SourceStratificationInput[],
  config: SourceStratificationConfig = {},
  enabled = false,
): SourceStratificationBatchSummary {
  if (!Array.isArray(inputs)) throw new Error('inputs must be an array');
  const summaries = inputs.map((input) =>
    summarizeSourceStratification(input, config, enabled),
  );
  const byState = (state: SourceStratificationState) =>
    summaries.filter((s) => s.state === state).map((s) => s.sourceId);
  return {
    enabled,
    total: summaries.length,
    balancedSourceIds: byState('balanced'),
    imbalancedSourceIds: byState('imbalanced'),
    undercoveredSourceIds: byState('undercovered'),
    staleSourceIds: byState('stale'),
    compromisedSourceIds: byState('compromised'),
    insufficientSourceIds: byState('insufficient-data'),
    passed:
      enabled && summaries.length > 0 && summaries.every((s) => s.passed),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
