// 意义引擎源分段口径 · 真接线新功能片 (liudi-new-s2w128-1225, 2026-12-25)
//
// 管"一个源的声明全域被切成哪些段、段与段之间有没有缝、
// 有没有重叠双计、拼起来盖不盖得满全域":与窗口分工——
// 窗口管源方钟面时段许不许抓,本片管数据域本身的分段覆盖;
// 与血缘/谱系分工——那两片管源与源的祖先关系,本片管单源
// 内部区间的分段账;与队列分工——队列管等待与在飞,本片管
// 已登记分段拼不拼得成完整全域。
// - 分段区间左闭右开 [start,end):相接段 end==下一段 start
//   算严丝合缝,不算缝也不算重叠;start>=end 的空段/倒置段
//   直接抛,不拿空段垫覆盖。段越出声明全域逐件点名
//   out-of-domain,越界部分不计覆盖——不拿域外数据冒充域内。
// - 缝与重叠逐段点名:gaps 列每条未覆盖区间与跨度,overlaps
//   列每对重叠段与重叠跨度;覆盖率只算并集跨度/声明跨度,
//   重叠部分不双计进覆盖率,分母为声明跨度恒正(声明起止
//   倒置/相等直接抛,不垫分母)。
// - 记录数对账:各段 recordCount 求和与 declaredTotalRecords
//   (注入时)逐数对版,不等点名 record-count-mismatch;
//   未注入恒 null 不垫判定,重叠段的记录数如实求和并明标
//   可能双计,不替源方去重冒充真数。
// - 摘要实查:每段 digest 须 64 位十六进制,坏形直接抛;
//   observedDigest 注入且不符判 compromised 优先一切,
//   篡改段逐件点名,无整治计划不许 passed。
// - 新鲜度:段 capturedAt 未来时刻直接抛;最新段距 now 超
//   staleMs(可配)判 stale——分段账再齐,太旧也不冒充现况。
// - 段数与单段跨度门槛全可配:段数少于 minSegments 判
//   insufficient-data;单段跨度超 maxSegmentSpan 逐件点名
//   oversized——一段吞全域不算真分段,增量重编无从下手。
// - 证据必填防混账:每段须 segmentId+sourceId+evidenceRef,
//   id 重复/异源混入直接抛,不拿别源的分段垫本源的账。
//   无分段登记恒 insufficient-data 不通过——没登记≠已覆盖。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   (覆盖/缝/重叠/过期照常点名)但 fetchAllowed 恒 false、
//   passed 恒 false、断言恒抛,不垫放行。
// - 本片只判读分段不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进分段账
//   冒充实测。

export interface SourceSegment {
  segmentId: string;
  sourceId: string;
  /** 区间起点,左闭。 */
  start: number;
  /** 区间终点,右开;须大于 start。 */
  end: number;
  recordCount: number;
  /** 64 位十六进制摘要。 */
  digest: string;
  /** 实查摘要;注入且与 digest 不符判 compromised。 */
  observedDigest?: string;
  capturedAt: string;
  evidenceRef: string;
}

export interface SourceSegmentationInput {
  sourceId: string;
  /** 声明全域起点,左闭。 */
  declaredStart: number;
  /** 声明全域终点,右开;须大于 declaredStart。 */
  declaredEnd: number;
  segments: SourceSegment[];
  /** 声明总记录数;注入时与各段求和逐数对版,未注入恒 null。 */
  declaredTotalRecords?: number;
  now: string;
}

export interface SourceSegmentationConfig {
  /** 最少段数,可配正整数;默认 1 只是口径起点。 */
  minSegments?: number;
  /** 单段跨度上限,可配正数;未注入不判定 oversized。 */
  maxSegmentSpan?: number;
  /** 覆盖率下限 0..1,可配;默认 1(盖满)只是口径起点。 */
  minCoverageRatio?: number;
  /** 容忍总缝跨度,可配非负数;默认 0 只是口径起点。 */
  maxGapSpan?: number;
  /** 最新段陈旧线毫秒,可配正整数;未注入不判定 stale。 */
  staleMs?: number;
}

export type SourceSegmentationState =
  | 'complete'
  | 'gapped'
  | 'overlapped'
  | 'incomplete'
  | 'stale'
  | 'compromised'
  | 'insufficient-data';

export interface SegmentGap {
  start: number;
  end: number;
  span: number;
}

export interface SegmentOverlap {
  firstSegmentId: string;
  secondSegmentId: string;
  start: number;
  end: number;
  span: number;
}

export interface SourceSegmentationSummary {
  enabled: boolean;
  sourceId: string;
  state: SourceSegmentationState;
  declaredSpan: number;
  segmentCount: number;
  /** 并集覆盖跨度,重叠不双计、域外不计。 */
  coveredSpan: number;
  coverageRatio: number;
  gaps: SegmentGap[];
  totalGapSpan: number;
  overlaps: SegmentOverlap[];
  totalOverlapSpan: number;
  outOfDomainSegmentIds: string[];
  oversizedSegmentIds: string[];
  compromisedSegmentIds: string[];
  /** 各段记录数求和;重叠时可能双计,明标不去重。 */
  summedRecordCount: number;
  declaredTotalRecords: number | null;
  recordCountMatches: boolean | null;
  newestCapturedAt: string | null;
  blockers: string[];
  fetchAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceSegmentationBatchSummary {
  enabled: boolean;
  total: number;
  completeSourceIds: string[];
  gappedSourceIds: string[];
  overlappedSourceIds: string[];
  incompleteSourceIds: string[];
  staleSourceIds: string[];
  compromisedSourceIds: string[];
  insufficientSourceIds: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const SOURCE_SEGMENTATION_SNAPSHOT = {
  defaultEnabled: false,
  states: [
    'complete',
    'gapped',
    'overlapped',
    'incomplete',
    'stale',
    'compromised',
    'insufficient-data',
  ],
  intervalSemantics: '[start,end)',
  overlapDoubleCountsCoverage: false,
  outOfDomainCountsCoverage: false,
  evidenceRequired: true,
  emptyIsPass: false,
  defaultMinSegments: 1,
  defaultMinCoverageRatio: 1,
  defaultMaxGapSpan: 0,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  repaired: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

const DIGEST_RE = /^[0-9a-f]{64}$/i;

function finiteNumber(value: number, name: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`source-segmentation: invalid ${name} ${value}`);
  }
  return value;
}

function parseTime(value: string, name: string): number {
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) {
    throw new Error(`source-segmentation: invalid ${name} ${value}`);
  }
  return ms;
}

interface ResolvedConfig {
  minSegments: number;
  maxSegmentSpan: number | null;
  minCoverageRatio: number;
  maxGapSpan: number;
  staleMs: number | null;
}

function resolveConfig(config: SourceSegmentationConfig): ResolvedConfig {
  const minSegments = config.minSegments ?? 1;
  if (!Number.isInteger(minSegments) || minSegments < 1) {
    throw new Error(`source-segmentation: invalid minSegments ${minSegments}`);
  }
  const maxSegmentSpan = config.maxSegmentSpan ?? null;
  if (maxSegmentSpan !== null) {
    finiteNumber(maxSegmentSpan, 'maxSegmentSpan');
    if (maxSegmentSpan <= 0) {
      throw new Error(`source-segmentation: invalid maxSegmentSpan ${maxSegmentSpan}`);
    }
  }
  const minCoverageRatio = config.minCoverageRatio ?? 1;
  finiteNumber(minCoverageRatio, 'minCoverageRatio');
  if (minCoverageRatio < 0 || minCoverageRatio > 1) {
    throw new Error(`source-segmentation: invalid minCoverageRatio ${minCoverageRatio}`);
  }
  const maxGapSpan = config.maxGapSpan ?? 0;
  finiteNumber(maxGapSpan, 'maxGapSpan');
  if (maxGapSpan < 0) {
    throw new Error(`source-segmentation: invalid maxGapSpan ${maxGapSpan}`);
  }
  const staleMs = config.staleMs ?? null;
  if (staleMs !== null && (!Number.isInteger(staleMs) || staleMs <= 0)) {
    throw new Error(`source-segmentation: invalid staleMs ${staleMs}`);
  }
  return { minSegments, maxSegmentSpan, minCoverageRatio, maxGapSpan, staleMs };
}

function validateInput(input: SourceSegmentationInput, nowMs: number): void {
  if (!input.sourceId || !input.sourceId.trim()) {
    throw new Error('source-segmentation: sourceId required');
  }
  finiteNumber(input.declaredStart, 'declaredStart');
  finiteNumber(input.declaredEnd, 'declaredEnd');
  if (input.declaredEnd <= input.declaredStart) {
    throw new Error('source-segmentation: declaredEnd must exceed declaredStart');
  }
  if (
    input.declaredTotalRecords !== undefined &&
    (!Number.isInteger(input.declaredTotalRecords) || input.declaredTotalRecords < 0)
  ) {
    throw new Error(
      `source-segmentation: invalid declaredTotalRecords ${input.declaredTotalRecords}`,
    );
  }
  const seen = new Set<string>();
  for (const segment of input.segments) {
    if (!segment.segmentId || !segment.segmentId.trim()) {
      throw new Error('source-segmentation: segmentId required');
    }
    if (seen.has(segment.segmentId)) {
      throw new Error(`source-segmentation: duplicate segmentId ${segment.segmentId}`);
    }
    seen.add(segment.segmentId);
    if (segment.sourceId !== input.sourceId) {
      throw new Error(
        `source-segmentation: segment ${segment.segmentId} belongs to ${segment.sourceId}, not ${input.sourceId}`,
      );
    }
    if (!segment.evidenceRef || !segment.evidenceRef.trim()) {
      throw new Error(`source-segmentation: segment ${segment.segmentId} evidenceRef required`);
    }
    finiteNumber(segment.start, `segment ${segment.segmentId} start`);
    finiteNumber(segment.end, `segment ${segment.segmentId} end`);
    if (segment.end <= segment.start) {
      throw new Error(`source-segmentation: segment ${segment.segmentId} end must exceed start`);
    }
    if (!Number.isInteger(segment.recordCount) || segment.recordCount < 0) {
      throw new Error(
        `source-segmentation: segment ${segment.segmentId} invalid recordCount ${segment.recordCount}`,
      );
    }
    if (!DIGEST_RE.test(segment.digest)) {
      throw new Error(`source-segmentation: segment ${segment.segmentId} digest must be 64 hex`);
    }
    if (segment.observedDigest !== undefined && !DIGEST_RE.test(segment.observedDigest)) {
      throw new Error(
        `source-segmentation: segment ${segment.segmentId} observedDigest must be 64 hex`,
      );
    }
    const capturedMs = parseTime(segment.capturedAt, `segment ${segment.segmentId} capturedAt`);
    if (capturedMs > nowMs) {
      throw new Error(`source-segmentation: segment ${segment.segmentId} capturedAt in future`);
    }
  }
}

export function summarizeSourceSegmentation(
  input: SourceSegmentationInput,
  config: SourceSegmentationConfig = {},
  enabled = false,
): SourceSegmentationSummary {
  const cfg = resolveConfig(config);
  const nowMs = parseTime(input.now, 'now');
  validateInput(input, nowMs);

  const declaredSpan = input.declaredEnd - input.declaredStart;
  const sorted = [...input.segments].sort(
    (a, b) => a.start - b.start || a.end - b.end || a.segmentId.localeCompare(b.segmentId),
  );

  const outOfDomainSegmentIds = sorted
    .filter((s) => s.start < input.declaredStart || s.end > input.declaredEnd)
    .map((s) => s.segmentId);
  const oversizedSegmentIds =
    cfg.maxSegmentSpan === null
      ? []
      : sorted.filter((s) => s.end - s.start > cfg.maxSegmentSpan!).map((s) => s.segmentId);
  const compromisedSegmentIds = sorted
    .filter(
      (s) =>
        s.observedDigest !== undefined &&
        s.observedDigest.toLowerCase() !== s.digest.toLowerCase(),
    )
    .map((s) => s.segmentId);

  // 并集覆盖:裁剪到声明全域后合并,重叠不双计、域外不计。
  const clipped = sorted
    .map((s) => ({
      start: Math.max(s.start, input.declaredStart),
      end: Math.min(s.end, input.declaredEnd),
    }))
    .filter((iv) => iv.end > iv.start)
    .sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: { start: number; end: number }[] = [];
  for (const iv of clipped) {
    const last = merged[merged.length - 1];
    if (last && iv.start <= last.end) {
      last.end = Math.max(last.end, iv.end);
    } else {
      merged.push({ ...iv });
    }
  }
  const coveredSpan = merged.reduce((sum, iv) => sum + (iv.end - iv.start), 0);
  const coverageRatio = coveredSpan / declaredSpan;

  const gaps: SegmentGap[] = [];
  let cursor = input.declaredStart;
  for (const iv of merged) {
    if (iv.start > cursor) {
      gaps.push({ start: cursor, end: iv.start, span: iv.start - cursor });
    }
    cursor = Math.max(cursor, iv.end);
  }
  if (cursor < input.declaredEnd) {
    gaps.push({ start: cursor, end: input.declaredEnd, span: input.declaredEnd - cursor });
  }
  const totalGapSpan = gaps.reduce((sum, g) => sum + g.span, 0);

  const overlaps: SegmentOverlap[] = [];
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const start = Math.max(sorted[i].start, sorted[j].start);
      const end = Math.min(sorted[i].end, sorted[j].end);
      if (end > start) {
        overlaps.push({
          firstSegmentId: sorted[i].segmentId,
          secondSegmentId: sorted[j].segmentId,
          start,
          end,
          span: end - start,
        });
      }
    }
  }
  const totalOverlapSpan = overlaps.reduce((sum, o) => sum + o.span, 0);

  const summedRecordCount = sorted.reduce((sum, s) => sum + s.recordCount, 0);
  const declaredTotalRecords = input.declaredTotalRecords ?? null;
  const recordCountMatches =
    declaredTotalRecords === null ? null : summedRecordCount === declaredTotalRecords;

  const newestMs =
    sorted.length === 0 ? null : Math.max(...sorted.map((s) => Date.parse(s.capturedAt)));
  const newestCapturedAt = newestMs === null ? null : new Date(newestMs).toISOString();
  const isStale = cfg.staleMs !== null && newestMs !== null && nowMs - newestMs > cfg.staleMs;

  const blockers: string[] = [];
  if (sorted.length < cfg.minSegments) blockers.push('insufficient-segments');
  if (compromisedSegmentIds.length > 0) blockers.push('compromised-segment');
  if (outOfDomainSegmentIds.length > 0) blockers.push('out-of-domain-segment');
  if (oversizedSegmentIds.length > 0) blockers.push('oversized-segment');
  if (overlaps.length > 0) blockers.push('overlapping-segments');
  if (totalGapSpan > cfg.maxGapSpan) blockers.push('coverage-gap');
  if (coverageRatio < cfg.minCoverageRatio) blockers.push('coverage-below-minimum');
  if (recordCountMatches === false) blockers.push('record-count-mismatch');
  if (isStale) blockers.push('stale-segmentation');

  let state: SourceSegmentationState;
  if (compromisedSegmentIds.length > 0) state = 'compromised';
  else if (sorted.length < cfg.minSegments) state = 'insufficient-data';
  else if (isStale) state = 'stale';
  else if (overlaps.length > 0) state = 'overlapped';
  else if (totalGapSpan > cfg.maxGapSpan) state = 'gapped';
  else if (blockers.length > 0) state = 'incomplete';
  else state = 'complete';

  const passed = enabled && state === 'complete' && blockers.length === 0;
  return {
    enabled,
    sourceId: input.sourceId,
    state,
    declaredSpan,
    segmentCount: sorted.length,
    coveredSpan,
    coverageRatio,
    gaps,
    totalGapSpan,
    overlaps,
    totalOverlapSpan,
    outOfDomainSegmentIds,
    oversizedSegmentIds,
    compromisedSegmentIds,
    summedRecordCount,
    declaredTotalRecords,
    recordCountMatches,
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

export function assertSourceSegmentationPassed(
  input: SourceSegmentationInput,
  config: SourceSegmentationConfig = {},
  enabled = false,
): SourceSegmentationSummary {
  const summary = summarizeSourceSegmentation(input, config, enabled);
  if (!summary.passed) {
    throw new Error(
      `source-segmentation: ${input.sourceId} not passed (${summary.state}: ${summary.blockers.join(',') || 'disabled'})`,
    );
  }
  return summary;
}

export function summarizeSourceSegmentationBatch(
  inputs: SourceSegmentationInput[],
  config: SourceSegmentationConfig = {},
  enabled = false,
): SourceSegmentationBatchSummary {
  const summaries = inputs.map((input) => summarizeSourceSegmentation(input, config, enabled));
  const byState = (state: SourceSegmentationState) =>
    summaries.filter((s) => s.state === state).map((s) => s.sourceId);
  return {
    enabled,
    total: summaries.length,
    completeSourceIds: byState('complete'),
    gappedSourceIds: byState('gapped'),
    overlappedSourceIds: byState('overlapped'),
    incompleteSourceIds: byState('incomplete'),
    staleSourceIds: byState('stale'),
    compromisedSourceIds: byState('compromised'),
    insufficientSourceIds: byState('insufficient-data'),
    passed: enabled && summaries.length > 0 && summaries.every((s) => s.passed),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
