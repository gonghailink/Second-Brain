// 意义引擎源阻尼口径 · 真接线新功能片 (liudi-new-s2w108-1225, 2026-12-25)
//
// 管"源的罚分账怎样记、怎样衰减、抑制怎样进出与封顶":
// 与横跳片分工:横跳片从 up/down 事件判翻转与抖动;本片不判
// 状态,只管阻尼罚分账本身——横跳/失败/超时/限流命中/结构
// 破坏五类罚分事件按权重入账,罚分按半衰期指数衰减,冲过
// 抑制阈进 suppressed,衰减到复用阈以下才解除(双阈迟滞)。
// - 罚分有顶:罚分封顶 penaltyCap,冲顶逐件点名 clamped,
//   不让一串坏事件把罚分堆到永远衰减不回来;封顶须不低于
//   抑制阈,复用阈须低于抑制阈,坏配置直接抛。
// - 抑制有最长:单次抑制超过 maxSuppressMs 判
//   suppressed-overlong 恒不放行并点名须指挥官复核——不自动
//   放行洗白,也不无限期悄悄压着没人看。
// - 人工清账只许指挥官:manualClear 须 commander+理由+证据,
//   清账把罚分归零解除抑制并留痕;无罚分时清账记 wasted
//   不冒充处置;清账后新罚分照常重新累积,不一清永逸。
// - 账目如实报:当前罚分/峰值/抑制次数/累计与当前抑制时长/
//   预计复用时刻/超长复核时刻全按事件时刻模拟,不垫数;
//   罚分在复用阈之上但未抑制判 penalized 照样不放行。
// - 事件须有证据:罚分与清账事件须带 evidenceRef+at,证据
//   重复、异源、乱序、未来时刻、种类外直接抛;无任何事件
//   恒 unknown-no-evidence,不拿"没记罚分"冒充源干净。
// - 权重/半衰期/双阈/封顶/最长抑制全可配不写死:默认值只是
//   口径起点不冒充定版数值。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常但
//   fetchAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读阻尼账不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进阻尼账。

export type SourceDampingPenaltyKind =
  | 'flap'
  | 'failure'
  | 'timeout'
  | 'rate-limit-hit'
  | 'schema-break';

export interface SourceDampingPenaltyEvent {
  sourceId: string;
  kind: SourceDampingPenaltyKind;
  /** 事件证据指针必填,无证据不入账。 */
  evidenceRef: string;
  at: string;
}

export interface SourceDampingClearEvent {
  sourceId: string;
  /** 只许 commander 清账,其余直接抛。 */
  clearedBy: string;
  reason: string;
  evidenceRef: string;
  at: string;
}

export interface SourceDampingInput {
  sourceId: string;
  penaltyEvents: SourceDampingPenaltyEvent[];
  clearEvents?: SourceDampingClearEvent[];
  /** 判读时刻,必填,不拿系统时钟冒充证据时刻。 */
  now: string;
}

export interface SourceDampingConfig {
  /** 五类罚分权重,可逐类覆盖;默认只是口径起点。 */
  weights?: Partial<Record<SourceDampingPenaltyKind, number>>;
  /** 罚分衰减半衰期毫秒,可配;默认 15 分钟只是口径起点。 */
  halfLifeMs?: number;
  /** 罚分达此值进抑制,可配;默认 3000 只是口径起点。 */
  suppressThreshold?: number;
  /** 罚分衰减到此值以下解除抑制,须低于抑制阈,可配;默认 750。 */
  reuseThreshold?: number;
  /** 罚分封顶,须不低于抑制阈,可配;默认 12000 只是口径起点。 */
  penaltyCap?: number;
  /** 单次抑制最长毫秒,超过判超长须复核,可配;默认 4 小时。 */
  maxSuppressMs?: number;
}

export type SourceDampingVerdict =
  | 'clear'
  | 'penalized'
  | 'suppressed'
  | 'suppressed-overlong'
  | 'unknown-no-evidence';

export interface SourceDampingSummary {
  enabled: boolean;
  sourceId: string;
  verdict: SourceDampingVerdict;
  /** 关着/非 clear 恒 false,不垫放行。 */
  fetchAllowed: boolean;
  /** 判读时刻衰减后罚分,四舍五入到整数如实报。 */
  penalty: number;
  /** 历史峰值罚分(封顶后),四舍五入到整数。 */
  peakPenalty: number;
  suppressed: boolean;
  suppressedSince: string | null;
  /** 进入抑制的次数。 */
  suppressionCount: number;
  /** 累计抑制时长毫秒,含当前未解除段到判读时刻。 */
  totalSuppressedMs: number;
  /** 当前抑制段时长毫秒;未抑制恒 0。 */
  currentSuppressedMs: number;
  /** suppressed 时罚分衰减到复用阈的预计时刻;其余恒 null。 */
  reuseAt: string | null;
  /** suppressed 时抑制达最长上限的时刻;其余恒 null。 */
  overlongReviewAt: string | null;
  /** 冲顶被封顶的罚分事件逐件点名(事件时刻 ISO)。 */
  clampedEventAts: string[];
  /** 五类罚分事件逐类计数。 */
  penaltyCounts: Record<SourceDampingPenaltyKind, number>;
  clearsApplied: number;
  clearsWasted: number;
  evidenceCount: number;
  blockers: string[];
  /** 开着且 clear 才 true;penalized/suppressed 不算干净。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceDampingBatchSummary {
  enabled: boolean;
  total: number;
  clearSourceIds: string[];
  penalizedSourceIds: string[];
  suppressedSourceIds: string[];
  suppressedOverlongSourceIds: string[];
  unknownSourceIds: string[];
  /** 空批恒 false;全 clear 且开着才 true。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const SOURCE_DAMPING_SNAPSHOT = {
  defaultEnabled: false,
  verdicts: ['clear', 'penalized', 'suppressed', 'suppressed-overlong', 'unknown-no-evidence'],
  penaltyKinds: ['flap', 'failure', 'timeout', 'rate-limit-hit', 'schema-break'],
  evidenceRequired: true,
  emptyIsPass: false,
  dampingHysteresis: true,
  penaltyCapped: true,
  manualClearCommanderOnly: true,
  defaultWeights: { flap: 1000, failure: 500, timeout: 300, 'rate-limit-hit': 200, 'schema-break': 800 },
  defaultHalfLifeMs: 15 * 60 * 1000,
  defaultSuppressThreshold: 3000,
  defaultReuseThreshold: 750,
  defaultPenaltyCap: 12000,
  defaultMaxSuppressMs: 4 * 60 * 60 * 1000,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  repaired: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

const KINDS: SourceDampingPenaltyKind[] = [
  'flap',
  'failure',
  'timeout',
  'rate-limit-hit',
  'schema-break',
];

function positiveInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`source-damping: invalid ${name} ${value}`);
  }
  return value;
}

export function evaluateSourceDamping(
  input: SourceDampingInput,
  config: SourceDampingConfig = {},
  enabled = false,
): SourceDampingSummary {
  const halfLifeMs = positiveInt(
    config.halfLifeMs ?? SOURCE_DAMPING_SNAPSHOT.defaultHalfLifeMs,
    'halfLifeMs',
  );
  const suppressThreshold = positiveInt(
    config.suppressThreshold ?? SOURCE_DAMPING_SNAPSHOT.defaultSuppressThreshold,
    'suppressThreshold',
  );
  const reuseThreshold = positiveInt(
    config.reuseThreshold ?? SOURCE_DAMPING_SNAPSHOT.defaultReuseThreshold,
    'reuseThreshold',
  );
  const penaltyCap = positiveInt(
    config.penaltyCap ?? SOURCE_DAMPING_SNAPSHOT.defaultPenaltyCap,
    'penaltyCap',
  );
  const maxSuppressMs = positiveInt(
    config.maxSuppressMs ?? SOURCE_DAMPING_SNAPSHOT.defaultMaxSuppressMs,
    'maxSuppressMs',
  );
  if (reuseThreshold >= suppressThreshold) {
    throw new Error(
      `source-damping: reuseThreshold ${reuseThreshold} must be below suppressThreshold ${suppressThreshold}, hysteresis required`,
    );
  }
  if (penaltyCap < suppressThreshold) {
    throw new Error(
      `source-damping: penaltyCap ${penaltyCap} must not be below suppressThreshold ${suppressThreshold}`,
    );
  }
  const weights = {} as Record<SourceDampingPenaltyKind, number>;
  for (const kind of KINDS) {
    weights[kind] = positiveInt(
      config.weights?.[kind] ?? SOURCE_DAMPING_SNAPSHOT.defaultWeights[kind],
      `weights.${kind}`,
    );
  }
  if (!input.sourceId || !input.sourceId.trim()) {
    throw new Error('source-damping: sourceId required');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) {
    throw new Error(`source-damping: invalid now for ${input.sourceId}`);
  }

  const seenEvidence = new Set<string>();
  const checkEvidence = (evidenceRef: string) => {
    if (!evidenceRef || !evidenceRef.trim()) {
      throw new Error(
        `source-damping: evidenceRef required for ${input.sourceId}, no evidence no ledger`,
      );
    }
    if (seenEvidence.has(evidenceRef)) {
      throw new Error(`source-damping: duplicate evidenceRef ${evidenceRef} for ${input.sourceId}`);
    }
    seenEvidence.add(evidenceRef);
  };
  const checkAt = (at: string, prevMs: number): number => {
    const atMs = Date.parse(at);
    if (!Number.isFinite(atMs)) {
      throw new Error(`source-damping: invalid event at for ${input.sourceId}`);
    }
    if (atMs > nowMs) {
      throw new Error(`source-damping: future event for ${input.sourceId}`);
    }
    if (atMs < prevMs) {
      throw new Error(`source-damping: events out of order for ${input.sourceId}`);
    }
    return atMs;
  };

  let prevMs = -Infinity;
  for (const event of input.penaltyEvents) {
    if (event.sourceId !== input.sourceId) {
      throw new Error(`source-damping: event source ${event.sourceId} is not ${input.sourceId}`);
    }
    if (!KINDS.includes(event.kind)) {
      throw new Error(`source-damping: invalid penalty kind for ${input.sourceId}`);
    }
    checkEvidence(event.evidenceRef);
    prevMs = checkAt(event.at, prevMs);
  }
  const clearEvents = input.clearEvents ?? [];
  prevMs = -Infinity;
  for (const event of clearEvents) {
    if (event.sourceId !== input.sourceId) {
      throw new Error(`source-damping: event source ${event.sourceId} is not ${input.sourceId}`);
    }
    if (event.clearedBy !== 'commander') {
      throw new Error(
        `source-damping: manual clear for ${input.sourceId} only by commander, not ${event.clearedBy}`,
      );
    }
    if (!event.reason || !event.reason.trim()) {
      throw new Error(`source-damping: manual clear reason required for ${input.sourceId}`);
    }
    checkEvidence(event.evidenceRef);
    prevMs = checkAt(event.at, prevMs);
  }

  const penaltyCounts = Object.fromEntries(KINDS.map((k) => [k, 0])) as Record<
    SourceDampingPenaltyKind,
    number
  >;
  for (const event of input.penaltyEvents) penaltyCounts[event.kind] += 1;

  const base = {
    sourceId: input.sourceId,
    penaltyCounts,
    evidenceCount: input.penaltyEvents.length + clearEvents.length,
    delivered: false as const,
    accepted: false as const,
    price: null,
    chainClosed: false as const,
  };

  if (input.penaltyEvents.length === 0 && clearEvents.length === 0) {
    return {
      ...base,
      enabled,
      verdict: 'unknown-no-evidence',
      fetchAllowed: false,
      penalty: 0,
      peakPenalty: 0,
      suppressed: false,
      suppressedSince: null,
      suppressionCount: 0,
      totalSuppressedMs: 0,
      currentSuppressedMs: 0,
      reuseAt: null,
      overlongReviewAt: null,
      clampedEventAts: [],
      clearsApplied: 0,
      clearsWasted: 0,
      blockers: ['no-evidence'],
      passed: false,
    };
  }

  // 合并时间线模拟:同刻罚分先入账、清账后生效。
  type TimelineItem =
    | { atMs: number; type: 'penalty'; kind: SourceDampingPenaltyKind }
    | { atMs: number; type: 'clear' };
  const timeline: TimelineItem[] = [
    ...input.penaltyEvents.map((e) => ({
      atMs: Date.parse(e.at),
      type: 'penalty' as const,
      kind: e.kind,
    })),
    ...clearEvents.map((e) => ({ atMs: Date.parse(e.at), type: 'clear' as const })),
  ].sort((a, b) => a.atMs - b.atMs || (a.type === b.type ? 0 : a.type === 'penalty' ? -1 : 1));

  let penalty = 0;
  let peakPenalty = 0;
  let penaltyAtMs = timeline[0].atMs;
  let suppressed = false;
  let suppressedSinceMs: number | null = null;
  let suppressionCount = 0;
  let totalSuppressedMs = 0;
  let clearsApplied = 0;
  let clearsWasted = 0;
  const clampedEventAts: string[] = [];

  const decayTo = (tMs: number) => {
    if (suppressed && suppressedSinceMs !== null && penalty > reuseThreshold) {
      const exitMs = penaltyAtMs + halfLifeMs * Math.log2(penalty / reuseThreshold);
      if (exitMs < tMs) {
        totalSuppressedMs += exitMs - suppressedSinceMs;
        suppressed = false;
        suppressedSinceMs = null;
      }
    }
    penalty *= Math.pow(0.5, Math.max(0, tMs - penaltyAtMs) / halfLifeMs);
    penaltyAtMs = tMs;
    if (suppressed && penalty < reuseThreshold && suppressedSinceMs !== null) {
      totalSuppressedMs += tMs - suppressedSinceMs;
      suppressed = false;
      suppressedSinceMs = null;
    }
  };

  for (const item of timeline) {
    decayTo(item.atMs);
    if (item.type === 'penalty') {
      const raw = penalty + weights[item.kind];
      if (raw > penaltyCap) clampedEventAts.push(new Date(item.atMs).toISOString());
      penalty = Math.min(penaltyCap, raw);
      peakPenalty = Math.max(peakPenalty, penalty);
      if (!suppressed && penalty >= suppressThreshold) {
        suppressed = true;
        suppressedSinceMs = item.atMs;
        suppressionCount += 1;
      }
    } else if (penalty === 0 && !suppressed) {
      clearsWasted += 1;
    } else {
      clearsApplied += 1;
      if (suppressed && suppressedSinceMs !== null) {
        totalSuppressedMs += item.atMs - suppressedSinceMs;
      }
      penalty = 0;
      suppressed = false;
      suppressedSinceMs = null;
    }
  }
  decayTo(nowMs);

  const currentSuppressedMs =
    suppressed && suppressedSinceMs !== null ? nowMs - suppressedSinceMs : 0;
  if (suppressed) totalSuppressedMs += currentSuppressedMs;
  const reuseAt =
    suppressed && penalty > reuseThreshold
      ? new Date(nowMs + halfLifeMs * Math.log2(penalty / reuseThreshold)).toISOString()
      : null;
  const overlongReviewAt =
    suppressed && suppressedSinceMs !== null
      ? new Date(suppressedSinceMs + maxSuppressMs).toISOString()
      : null;

  let verdict: SourceDampingVerdict;
  const blockers: string[] = [];
  if (suppressed && currentSuppressedMs > maxSuppressMs) {
    verdict = 'suppressed-overlong';
    blockers.push('suppress-overlong-review');
  } else if (suppressed) {
    verdict = 'suppressed';
    blockers.push('damping-suppressed');
  } else if (penalty >= reuseThreshold) {
    verdict = 'penalized';
    blockers.push('penalty-above-reuse');
  } else {
    verdict = 'clear';
    if (!enabled) blockers.push('disabled-fail-closed');
  }
  if (clampedEventAts.length > 0) blockers.push('penalty-clamped');
  if (clearsWasted > 0) blockers.push('clear-wasted');

  return {
    ...base,
    enabled,
    verdict,
    fetchAllowed: enabled && verdict === 'clear',
    penalty: Math.round(penalty),
    peakPenalty: Math.round(peakPenalty),
    suppressed,
    suppressedSince:
      suppressed && suppressedSinceMs !== null
        ? new Date(suppressedSinceMs).toISOString()
        : null,
    suppressionCount,
    totalSuppressedMs: Math.round(totalSuppressedMs),
    currentSuppressedMs,
    reuseAt,
    overlongReviewAt,
    clampedEventAts,
    clearsApplied,
    clearsWasted,
    blockers,
    passed: enabled && verdict === 'clear',
  };
}

export function assertSourceDampingClear(summary: SourceDampingSummary, enabled = false): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-damping: fail-closed, damping gate disabled');
  }
  if (summary.verdict === 'unknown-no-evidence') {
    throw new Error(`source-damping: ${summary.sourceId} no evidence, not assumed clean`);
  }
  if (!summary.fetchAllowed) {
    throw new Error(
      `source-damping: ${summary.sourceId} not allowed (verdict=${summary.verdict}, blockers=${summary.blockers.join(',')})`,
    );
  }
}

export function summarizeSourceDamping(
  summaries: SourceDampingSummary[],
  enabled = false,
): SourceDampingBatchSummary {
  const ids = summaries.map((s) => s.sourceId);
  if (new Set(ids).size !== ids.length) {
    throw new Error('source-damping: duplicate sourceId in batch');
  }
  const by = (verdict: SourceDampingVerdict) =>
    summaries.filter((s) => s.verdict === verdict).map((s) => s.sourceId);
  const clearSourceIds = by('clear');
  return {
    enabled,
    total: summaries.length,
    clearSourceIds,
    penalizedSourceIds: by('penalized'),
    suppressedSourceIds: by('suppressed'),
    suppressedOverlongSourceIds: by('suppressed-overlong'),
    unknownSourceIds: by('unknown-no-evidence'),
    passed: enabled && summaries.length > 0 && clearSourceIds.length === summaries.length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
