// 意义引擎源慢性故障口径 · 真接线新功能片 (liudi-new-s2w113-1225, 2026-12-25)
//
// 管"单个故障都不算大、合起来源长期带病时怎样判":
// 与复发片分工:复发管同签名修复后又回来;与横跳片分工:横跳管
// 状态翻转抖动;本片管故障负担——回望窗内故障时长占比、发作
// 次数、最长单次、健康间隔与恶化趋势,每次都"修好了"但源
// 三天两头带病,照样不许当健康源放行。
// - 故障分级加权:down 全权重、degraded 按可配权重计入加权
//   故障时长,降级不冒充全好也不冒充全挂;等级外直接抛。
// - 回望窗裁剪:只算窗内重叠部分,窗外旧账不翻出来定罪、
//   跨窗发作只计窗内段;进行中发作算到判读时刻并点名。
// - 覆盖不足不冒充健康:监控起点晚于回望窗起点时覆盖率如实
//   报,覆盖低于可配下限且未达慢性线判 insufficient-history,
//   不拿三天无故障冒充三十天健康;无发作且覆盖足才 clear。
// - 慢性判定多线:加权故障占比达慢性线、或发作次数达阈且占比
//   过观察线、或单次发作超长,任一判 chronic;占比达重度线
//   判 severe-chronic。慢性须指挥官复核且须有整治计划引用,
//   无计划逐件点名 missing-remediation-plan,不许带病裸奔。
// - 趋势恶化点名:回望窗后半加权故障占比显著高于前半判
//   worsening 并至少升 watch,越修越差不许被平均数洗白。
// - 健康间隔如实算:窗内最长连续无故障间隔逐值报,无发作时
//   等于监控时长;平均单次时长无发作恒 null 不垫。
// - 事件须有证据:每笔发作须 episodeId+severity+evidenceRef+
//   startedAt,结束须 endedAt+resolutionEvidenceRef 双齐;
//   重复/异源/乱序/重叠/未来/结束早于开始/未结束带结束证据
//   直接抛,不双计。
// - 回望窗/占比线/次数阈/权重全可配不写死:默认值只是口径
//   起点不冒充定版数值;坏配置抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常但
//   fetchAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读慢性故障不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进慢性账。

export type SourceChronicSeverity = 'degraded' | 'down';

export interface SourceChronicEpisode {
  episodeId: string;
  sourceId: string;
  severity: SourceChronicSeverity;
  /** 发作证据指针必填,无证据不计数。 */
  evidenceRef: string;
  startedAt: string;
  /** 结束时刻;进行中恒 null/缺省。 */
  endedAt?: string | null;
  /** 声称结束须带结束证据指针。 */
  resolutionEvidenceRef?: string | null;
}

export interface SourceChronicInput {
  sourceId: string;
  /** 监控起点,覆盖率分母由此算,不拿无监控期冒充健康期。 */
  monitoredSince: string;
  episodes: SourceChronicEpisode[];
  /** 慢性须有整治计划引用,无计划点名不裸奔。 */
  remediationPlanRef?: string | null;
  /** 判读时刻,必填,不拿系统时钟冒充证据时刻。 */
  now: string;
}

export interface SourceChronicConfig {
  /** 回望窗毫秒,可配;默认 30 天只是口径起点。 */
  lookbackMs?: number;
  /** degraded 权重 0..1,可配;默认 0.5。 */
  degradedWeight?: number;
  /** 加权故障占比观察线,可配;默认 0.02。 */
  watchFaultRatio?: number;
  /** 加权故障占比慢性线,可配;默认 0.1。 */
  chronicFaultRatio?: number;
  /** 加权故障占比重度线,可配;默认 0.3。 */
  severeFaultRatio?: number;
  /** 窗内发作次数慢性阈(须同时过观察线),可配;默认 6。 */
  chronicEpisodeCount?: number;
  /** 单次发作超长线毫秒,可配;默认 7 天。 */
  longEpisodeMs?: number;
  /** 覆盖率下限 0..1,可配;默认 0.8。 */
  minCoverageRatio?: number;
  /** 后半占比达前半此倍数判恶化,可配;默认 1.5。 */
  worseningFactor?: number;
}

export type SourceChronicVerdict =
  | 'clear'
  | 'watch'
  | 'chronic'
  | 'severe-chronic'
  | 'insufficient-history';

export interface SourceChronicSummary {
  enabled: boolean;
  sourceId: string;
  verdict: SourceChronicVerdict;
  /** 关着/慢性/覆盖不足恒 false,不垫放行。 */
  fetchAllowed: boolean;
  /** 回望窗起点 ISO。 */
  windowStartAt: string;
  /** 窗内实际监控毫秒(监控起点与窗起点取晚者起算)。 */
  monitoredMs: number;
  /** 覆盖率 monitoredMs/lookbackMs,0..1。 */
  coverageRatio: number;
  /** 窗内发作笔数(与窗重叠才计)。 */
  episodeCount: number;
  episodeIdsInWindow: string[];
  openEpisodeIds: string[];
  /** 进行中发作已持续毫秒;无进行中恒 null。 */
  currentEpisodeAgeMs: number | null;
  /** 窗内故障原始时长毫秒(degraded+down 不加权)。 */
  faultMs: number;
  /** 窗内加权故障时长毫秒(down 全重、degraded 按权重)。 */
  weightedFaultMs: number;
  /** 加权故障占比 weightedFaultMs/monitoredMs;无监控恒 null。 */
  weightedFaultRatio: number | null;
  longestEpisodeMs: number;
  /** 平均单次窗内时长;无发作恒 null 不垫。 */
  meanEpisodeMs: number | null;
  /** 窗内最长连续无故障间隔毫秒。 */
  longestHealthyGapMs: number;
  /** 窗前半/后半加权故障占比;半窗无监控恒 null。 */
  firstHalfFaultRatio: number | null;
  secondHalfFaultRatio: number | null;
  worsening: boolean;
  /** 慢性/重度须指挥官复核,不许同一席位带病裸奔。 */
  requiresCommanderReview: boolean;
  blockers: string[];
  /** 开着且 clear 才 true;watch 不算健康。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceChronicBatchSummary {
  enabled: boolean;
  total: number;
  clearSourceIds: string[];
  watchSourceIds: string[];
  chronicSourceIds: string[];
  severeChronicSourceIds: string[];
  insufficientHistorySourceIds: string[];
  /** 空批恒 false;全 clear 且开着才 true。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export const SOURCE_CHRONIC_SNAPSHOT = {
  defaultEnabled: false,
  verdicts: ['clear', 'watch', 'chronic', 'severe-chronic', 'insufficient-history'],
  severities: ['degraded', 'down'],
  evidenceRequired: true,
  emptyIsPass: false,
  coverageShortfallIsNotHealthy: true,
  chronicRequiresRemediationPlan: true,
  defaultLookbackMs: 30 * DAY_MS,
  defaultDegradedWeight: 0.5,
  defaultWatchFaultRatio: 0.02,
  defaultChronicFaultRatio: 0.1,
  defaultSevereFaultRatio: 0.3,
  defaultChronicEpisodeCount: 6,
  defaultLongEpisodeMs: 7 * DAY_MS,
  defaultMinCoverageRatio: 0.8,
  defaultWorseningFactor: 1.5,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  repaired: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

function positiveInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`source-chronic: invalid ${name} ${value}`);
  }
  return value;
}

function ratioIn(value: number, name: string, allowZero: boolean): number {
  const ok = Number.isFinite(value) && value <= 1 && (allowZero ? value >= 0 : value > 0);
  if (!ok) throw new Error(`source-chronic: invalid ${name} ${value}`);
  return value;
}

export function evaluateSourceChronic(
  input: SourceChronicInput,
  config: SourceChronicConfig = {},
  enabled = false,
): SourceChronicSummary {
  const lookbackMs = positiveInt(
    config.lookbackMs ?? SOURCE_CHRONIC_SNAPSHOT.defaultLookbackMs,
    'lookbackMs',
  );
  const degradedWeight = ratioIn(
    config.degradedWeight ?? SOURCE_CHRONIC_SNAPSHOT.defaultDegradedWeight,
    'degradedWeight',
    true,
  );
  const watchFaultRatio = ratioIn(
    config.watchFaultRatio ?? SOURCE_CHRONIC_SNAPSHOT.defaultWatchFaultRatio,
    'watchFaultRatio',
    false,
  );
  const chronicFaultRatio = ratioIn(
    config.chronicFaultRatio ?? SOURCE_CHRONIC_SNAPSHOT.defaultChronicFaultRatio,
    'chronicFaultRatio',
    false,
  );
  const severeFaultRatio = ratioIn(
    config.severeFaultRatio ?? SOURCE_CHRONIC_SNAPSHOT.defaultSevereFaultRatio,
    'severeFaultRatio',
    false,
  );
  if (!(watchFaultRatio < chronicFaultRatio && chronicFaultRatio < severeFaultRatio)) {
    throw new Error('source-chronic: fault ratio lines must satisfy watch < chronic < severe');
  }
  const chronicEpisodeCount = positiveInt(
    config.chronicEpisodeCount ?? SOURCE_CHRONIC_SNAPSHOT.defaultChronicEpisodeCount,
    'chronicEpisodeCount',
  );
  if (chronicEpisodeCount < 2) {
    throw new Error('source-chronic: chronicEpisodeCount must be at least 2');
  }
  const longEpisodeMs = positiveInt(
    config.longEpisodeMs ?? SOURCE_CHRONIC_SNAPSHOT.defaultLongEpisodeMs,
    'longEpisodeMs',
  );
  const minCoverageRatio = ratioIn(
    config.minCoverageRatio ?? SOURCE_CHRONIC_SNAPSHOT.defaultMinCoverageRatio,
    'minCoverageRatio',
    true,
  );
  const worseningFactor =
    config.worseningFactor ?? SOURCE_CHRONIC_SNAPSHOT.defaultWorseningFactor;
  if (!Number.isFinite(worseningFactor) || worseningFactor <= 1) {
    throw new Error(`source-chronic: invalid worseningFactor ${worseningFactor}`);
  }
  if (!input.sourceId || !input.sourceId.trim()) {
    throw new Error('source-chronic: sourceId required');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) {
    throw new Error(`source-chronic: invalid now for ${input.sourceId}`);
  }
  const monitoredSinceMs = Date.parse(input.monitoredSince);
  if (!Number.isFinite(monitoredSinceMs)) {
    throw new Error(`source-chronic: invalid monitoredSince for ${input.sourceId}`);
  }
  if (monitoredSinceMs > nowMs) {
    throw new Error(`source-chronic: monitoredSince in future for ${input.sourceId}`);
  }

  interface Parsed {
    episode: SourceChronicEpisode;
    startedMs: number;
    endedMs: number | null;
  }
  const parsed: Parsed[] = [];
  const seenIds = new Set<string>();
  const seenEvidence = new Set<string>();
  let prevEndMs = -Infinity;
  let prevStartedMs = -Infinity;
  for (const episode of input.episodes) {
    if (!episode.episodeId || !episode.episodeId.trim()) {
      throw new Error(`source-chronic: episodeId required for ${input.sourceId}`);
    }
    if (seenIds.has(episode.episodeId)) {
      throw new Error(`source-chronic: duplicate episodeId ${episode.episodeId}`);
    }
    seenIds.add(episode.episodeId);
    if (episode.sourceId !== input.sourceId) {
      throw new Error(
        `source-chronic: episode source ${episode.sourceId} is not ${input.sourceId}`,
      );
    }
    if (episode.severity !== 'degraded' && episode.severity !== 'down') {
      throw new Error(`source-chronic: unknown severity for ${episode.episodeId}`);
    }
    if (!episode.evidenceRef || !episode.evidenceRef.trim()) {
      throw new Error(
        `source-chronic: evidenceRef required for ${episode.episodeId}, no evidence no counting`,
      );
    }
    if (seenEvidence.has(episode.evidenceRef)) {
      throw new Error(`source-chronic: duplicate evidenceRef ${episode.evidenceRef}`);
    }
    seenEvidence.add(episode.evidenceRef);
    const startedMs = Date.parse(episode.startedAt);
    if (!Number.isFinite(startedMs)) {
      throw new Error(`source-chronic: invalid startedAt for ${episode.episodeId}`);
    }
    if (startedMs > nowMs) {
      throw new Error(`source-chronic: future episode for ${episode.episodeId}`);
    }
    if (startedMs < monitoredSinceMs) {
      throw new Error(
        `source-chronic: episode ${episode.episodeId} starts before monitoredSince, unmonitored claim not counted`,
      );
    }
    if (startedMs < prevStartedMs) {
      throw new Error(`source-chronic: episodes out of order for ${input.sourceId}`);
    }
    if (startedMs < prevEndMs) {
      throw new Error(
        `source-chronic: overlapping episode ${episode.episodeId} for ${input.sourceId}`,
      );
    }
    prevStartedMs = startedMs;

    let endedMs: number | null = null;
    const claimsEnd = episode.endedAt != null || episode.resolutionEvidenceRef != null;
    if (claimsEnd) {
      if (
        episode.endedAt == null ||
        !episode.resolutionEvidenceRef ||
        !episode.resolutionEvidenceRef.trim()
      ) {
        throw new Error(
          `source-chronic: end claim for ${episode.episodeId} requires endedAt+resolutionEvidenceRef`,
        );
      }
      endedMs = Date.parse(episode.endedAt);
      if (!Number.isFinite(endedMs)) {
        throw new Error(`source-chronic: invalid endedAt for ${episode.episodeId}`);
      }
      if (endedMs < startedMs) {
        throw new Error(`source-chronic: ended before started for ${episode.episodeId}`);
      }
      if (endedMs > nowMs) {
        throw new Error(`source-chronic: future end for ${episode.episodeId}`);
      }
    }
    prevEndMs = endedMs ?? nowMs;
    parsed.push({ episode, startedMs, endedMs });
  }

  const windowStartMs = nowMs - lookbackMs;
  const monitoredStartMs = Math.max(windowStartMs, monitoredSinceMs);
  const monitoredMs = nowMs - monitoredStartMs;
  const coverageRatio = monitoredMs / lookbackMs;
  const midMs = monitoredStartMs + monitoredMs / 2;

  let faultMs = 0;
  let weightedFaultMs = 0;
  let firstHalfWeightedMs = 0;
  let secondHalfWeightedMs = 0;
  let longestEpisodeMs = 0;
  let longestHealthyGapMs = 0;
  let healthyCursorMs = monitoredStartMs;
  const inWindow: Parsed[] = [];
  const clippedDurations: number[] = [];

  for (const p of parsed) {
    const endMs = p.endedMs ?? nowMs;
    const clipStart = Math.max(p.startedMs, monitoredStartMs);
    const clipEnd = Math.min(endMs, nowMs);
    if (clipEnd <= clipStart) continue;
    inWindow.push(p);
    const duration = clipEnd - clipStart;
    clippedDurations.push(duration);
    faultMs += duration;
    const weight = p.episode.severity === 'down' ? 1 : degradedWeight;
    weightedFaultMs += duration * weight;
    const firstPart = Math.max(0, Math.min(clipEnd, midMs) - clipStart);
    firstHalfWeightedMs += firstPart * weight;
    secondHalfWeightedMs += (duration - firstPart) * weight;
    longestEpisodeMs = Math.max(longestEpisodeMs, duration);
    longestHealthyGapMs = Math.max(longestHealthyGapMs, clipStart - healthyCursorMs);
    healthyCursorMs = Math.max(healthyCursorMs, clipEnd);
  }
  longestHealthyGapMs = Math.max(longestHealthyGapMs, nowMs - healthyCursorMs);

  const weightedFaultRatio = monitoredMs > 0 ? weightedFaultMs / monitoredMs : null;
  const halfMs = monitoredMs / 2;
  const firstHalfFaultRatio = halfMs > 0 ? firstHalfWeightedMs / halfMs : null;
  const secondHalfFaultRatio = halfMs > 0 ? secondHalfWeightedMs / halfMs : null;
  const worsening =
    firstHalfFaultRatio !== null &&
    secondHalfFaultRatio !== null &&
    secondHalfFaultRatio >= watchFaultRatio &&
    secondHalfFaultRatio > firstHalfFaultRatio * worseningFactor;

  const open = parsed.filter((p) => p.endedMs === null);
  const ratio = weightedFaultRatio ?? 0;
  const severe = ratio >= severeFaultRatio;
  const chronic =
    severe ||
    ratio >= chronicFaultRatio ||
    (inWindow.length >= chronicEpisodeCount && ratio >= watchFaultRatio) ||
    longestEpisodeMs >= longEpisodeMs;
  const watch =
    ratio >= watchFaultRatio || inWindow.length >= 3 || worsening || open.length > 0;

  let verdict: SourceChronicVerdict;
  const blockers: string[] = [];
  if (severe) {
    verdict = 'severe-chronic';
    blockers.push('severe-chronic-fault-burden');
  } else if (chronic) {
    verdict = 'chronic';
    blockers.push('chronic-fault-burden');
  } else if (coverageRatio < minCoverageRatio) {
    verdict = 'insufficient-history';
    blockers.push('insufficient-coverage');
  } else if (watch) {
    verdict = 'watch';
    blockers.push('fault-burden-watch');
  } else {
    verdict = 'clear';
    if (!enabled) blockers.push('disabled-fail-closed');
  }
  if (worsening) blockers.push('worsening-trend');
  if (open.length > 0) blockers.push('episode-open');
  if (longestEpisodeMs >= longEpisodeMs) blockers.push('long-episode');
  const isChronic = verdict === 'chronic' || verdict === 'severe-chronic';
  if (isChronic && (!input.remediationPlanRef || !input.remediationPlanRef.trim())) {
    blockers.push('missing-remediation-plan');
  }

  return {
    enabled,
    sourceId: input.sourceId,
    verdict,
    fetchAllowed: enabled && (verdict === 'clear' || verdict === 'watch'),
    windowStartAt: new Date(windowStartMs).toISOString(),
    monitoredMs,
    coverageRatio,
    episodeCount: inWindow.length,
    episodeIdsInWindow: inWindow.map((p) => p.episode.episodeId),
    openEpisodeIds: open.map((p) => p.episode.episodeId),
    currentEpisodeAgeMs: open.length ? nowMs - open[open.length - 1].startedMs : null,
    faultMs,
    weightedFaultMs: Math.round(weightedFaultMs),
    weightedFaultRatio,
    longestEpisodeMs,
    meanEpisodeMs: clippedDurations.length
      ? Math.round(clippedDurations.reduce((a, b) => a + b, 0) / clippedDurations.length)
      : null,
    longestHealthyGapMs,
    firstHalfFaultRatio,
    secondHalfFaultRatio,
    worsening,
    requiresCommanderReview: isChronic,
    blockers,
    passed: enabled && verdict === 'clear',
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceChronicClear(
  summary: SourceChronicSummary,
  enabled = false,
): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-chronic: fail-closed, chronic gate disabled');
  }
  if (summary.verdict === 'insufficient-history') {
    throw new Error(
      `source-chronic: ${summary.sourceId} insufficient history, not assumed healthy`,
    );
  }
  if (summary.verdict !== 'clear') {
    throw new Error(
      `source-chronic: ${summary.sourceId} not clear (verdict=${summary.verdict}, blockers=${summary.blockers.join(',')})`,
    );
  }
}

export function summarizeSourceChronics(
  summaries: SourceChronicSummary[],
  enabled = false,
): SourceChronicBatchSummary {
  const ids = summaries.map((s) => s.sourceId);
  if (new Set(ids).size !== ids.length) {
    throw new Error('source-chronic: duplicate sourceId in batch');
  }
  const by = (verdict: SourceChronicVerdict) =>
    summaries.filter((s) => s.verdict === verdict).map((s) => s.sourceId);
  const clearSourceIds = by('clear');
  return {
    enabled,
    total: summaries.length,
    clearSourceIds,
    watchSourceIds: by('watch'),
    chronicSourceIds: by('chronic'),
    severeChronicSourceIds: by('severe-chronic'),
    insufficientHistorySourceIds: by('insufficient-history'),
    passed: enabled && summaries.length > 0 && clearSourceIds.length === summaries.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
