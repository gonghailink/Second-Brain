// 数据源自动化获取重放口径 · 新功能片 (liudi-new-s5w174-1225)
//
// 本片只建重放判定口径模型(纯函数判定),不真跑、不碰 D1、不推仓:
// 与幂等/续跑/栅栏片分工:幂等管同键只生效一次,续跑管中断续跑,
// 栅栏管下游只认高令牌,本片管历史事件窗被整批重放时的治理——
// 解析器修好补跑、漏窗补抓、下游恢复补送都走这本账,不许手工乱补。
// - 重放绑死窗与快照:源+时间窗+序号段+快照引用与 64 位摘要,
//   事件逐件落在窗与序号段内,窗外事件逐件点名恒挡,不扩大范围。
// - 顺序不许乱:事件按序号严格递增登记,乱序/重号/重事件/重幂等键
//   逐件点名或抛,不跳号假装连续,缺号逐段点名如实报。
// - 先干跑后真放:干跑须在批准之后、真放之前,干跑分歧超阈值
//   (可配)恒挡须先修;无干跑证据不许真放。
// - 副作用分级批准:write/send 类事件须指挥官批准(批准人不得是
//   申请人);audit-rebuild 只许无副作用/只读,带写恒挡。
// - 已完成不重演:先前已完成事件重放结果只许 skipped-duplicate,
//   声称 replayed 逐件点名恒挡;先前结果未知恒挡须先对账;
//   毒事件 quarantined 逐件点名,隔离未清不算完成。
// - 限速与窗龄:计划速率超上限(可配)恒挡防打爆下游;事件窗
//   过旧(可配)须指挥官特批,不悄悄重放远古窗。
// - 声称完成须全终态:仍有 pending/failed 逐件点名恒不通过,
//   完成时刻不得早于开始;空批恒不通过,覆盖分母未注入恒 null。
// - 默认关 fail-closed(enabled 默认 false):关着只读判定照常,
//   replayAllowed 恒 false、passed 恒 false、断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false;
//   220/221/222 为指挥官报数,明标未独立核验。

export type AutoAcquireReplayReason =
  | 'parser-fix'
  | 'missed-window'
  | 'downstream-outage'
  | 'schema-migration'
  | 'commander-order'
  | 'audit-rebuild';

export type AutoAcquireReplaySideEffect = 'none' | 'read-only' | 'write' | 'send';

export type AutoAcquireReplayPriorOutcome =
  | 'completed'
  | 'failed'
  | 'unknown'
  | 'never-ran';

export type AutoAcquireReplayEventOutcome =
  | 'pending'
  | 'replayed'
  | 'skipped-duplicate'
  | 'quarantined'
  | 'failed';

export interface AutoAcquireReplayEvent {
  eventId: string;
  /** 源内序号,正整数,须落在重放序号段内。 */
  sequence: number;
  occurredAt: string;
  /** 载荷指纹:64 位小写 sha256 形。 */
  payloadFingerprint: string;
  sideEffect: AutoAcquireReplaySideEffect;
  idempotencyKey: string;
  priorOutcome: AutoAcquireReplayPriorOutcome;
  outcome: AutoAcquireReplayEventOutcome;
  evidenceRef: string;
}

export interface AutoAcquireReplayCase {
  replayId: string;
  sourceId: string;
  reason: AutoAcquireReplayReason;
  windowStartAt: string;
  windowEndAt: string;
  sequenceFrom: number;
  sequenceTo: number;
  snapshotRef: string;
  /** 快照摘要:64 位小写 sha256 形。 */
  snapshotDigest: string;
  requestedBy: string;
  requestedAt: string;
  /** 指挥官批准;未批准恒 null,不垫。 */
  approval: { approvedBy: string; approvedAt: string; evidenceRef: string } | null;
  /** 干跑记录;未干跑恒 null。divergentCount 为与预期不一致事件数。 */
  dryRun: { ranAt: string; evidenceRef: string; divergentCount: number } | null;
  /** 过旧窗特批证据;不需要时恒 null。 */
  staleWindowApprovalRef: string | null;
  plannedRatePerMinute: number;
  startedAt: string | null;
  completedAt: string | null;
  events: AutoAcquireReplayEvent[];
  evidenceRef: string;
}

export interface AutoAcquireReplayOptions {
  enabled?: boolean;
  /** 干跑分歧上限,可配,默认 0 只是口径起点。 */
  maxDryRunDivergent?: number;
  /** 计划速率上限(件/分钟),可配,默认 60 只是口径起点。 */
  maxRatePerMinute?: number;
  /** 事件窗最大年龄(天),可配,默认 30 只是口径起点。 */
  maxWindowAgeDays?: number;
  /** 单案事件上限,可配,默认 10000 只是口径起点。 */
  maxEventsPerCase?: number;
}

export type AutoAcquireReplayState =
  | 'awaiting-approval'
  | 'awaiting-dry-run'
  | 'ready'
  | 'in-progress'
  | 'completed-with-quarantine'
  | 'completed'
  | 'blocked';

export interface AutoAcquireReplayEvaluation {
  enabled: boolean;
  replayId: string;
  state: AutoAcquireReplayState;
  /** 是否许真重放;默认关恒 false,未批准/未干跑/有挡因恒 false。 */
  replayAllowed: boolean;
  passed: boolean;
  totalEvents: number;
  byOutcome: Record<AutoAcquireReplayEventOutcome, number>;
  /** 序号缺号逐段点名,如 "12-14";无缺号为空。 */
  sequenceGaps: string[];
  /** 逐件挡因点名;为空才可能放行。 */
  blockers: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const REASONS: ReadonlySet<string> = new Set([
  'parser-fix',
  'missed-window',
  'downstream-outage',
  'schema-migration',
  'commander-order',
  'audit-rebuild',
]);
const SIDE_EFFECTS: ReadonlySet<string> = new Set(['none', 'read-only', 'write', 'send']);
const PRIOR_OUTCOMES: ReadonlySet<string> = new Set([
  'completed',
  'failed',
  'unknown',
  'never-ran',
]);
const OUTCOMES: ReadonlySet<string> = new Set([
  'pending',
  'replayed',
  'skipped-duplicate',
  'quarantined',
  'failed',
]);
const FINGERPRINT_RE = /^[0-9a-f]{64}$/;

function parseTime(value: string, field: string): number {
  const t = Date.parse(value);
  if (!value || Number.isNaN(t)) throw new Error(`bad time ${field}: ${value}`);
  return t;
}

function requireText(value: string, field: string): void {
  if (!value || !value.trim()) throw new Error(`missing ${field}`);
}

function resolveOptions(options?: AutoAcquireReplayOptions) {
  const maxDryRunDivergent = options?.maxDryRunDivergent ?? 0;
  const maxRatePerMinute = options?.maxRatePerMinute ?? 60;
  const maxWindowAgeDays = options?.maxWindowAgeDays ?? 30;
  const maxEventsPerCase = options?.maxEventsPerCase ?? 10000;
  if (!Number.isInteger(maxDryRunDivergent) || maxDryRunDivergent < 0) {
    throw new Error('bad maxDryRunDivergent');
  }
  if (!Number.isFinite(maxRatePerMinute) || maxRatePerMinute <= 0) {
    throw new Error('bad maxRatePerMinute');
  }
  if (!Number.isFinite(maxWindowAgeDays) || maxWindowAgeDays <= 0) {
    throw new Error('bad maxWindowAgeDays');
  }
  if (!Number.isInteger(maxEventsPerCase) || maxEventsPerCase < 1) {
    throw new Error('bad maxEventsPerCase');
  }
  return {
    enabled: options?.enabled ?? false,
    maxDryRunDivergent,
    maxRatePerMinute,
    maxWindowAgeDays,
    maxEventsPerCase,
  };
}

function validateCase(c: AutoAcquireReplayCase): void {
  requireText(c.replayId, 'replayId');
  requireText(c.sourceId, 'sourceId');
  requireText(c.snapshotRef, 'snapshotRef');
  requireText(c.requestedBy, 'requestedBy');
  requireText(c.evidenceRef, 'evidenceRef');
  if (!REASONS.has(c.reason)) throw new Error(`unknown reason: ${c.reason}`);
  if (!FINGERPRINT_RE.test(c.snapshotDigest ?? '')) {
    throw new Error(`bad snapshotDigest: ${c.replayId}`);
  }
  const start = parseTime(c.windowStartAt, 'windowStartAt');
  const end = parseTime(c.windowEndAt, 'windowEndAt');
  if (end <= start) throw new Error(`window inverted: ${c.replayId}`);
  parseTime(c.requestedAt, 'requestedAt');
  if (
    !Number.isInteger(c.sequenceFrom) ||
    !Number.isInteger(c.sequenceTo) ||
    c.sequenceFrom < 1 ||
    c.sequenceTo < c.sequenceFrom
  ) {
    throw new Error(`bad sequence range: ${c.replayId}`);
  }
  if (!Number.isFinite(c.plannedRatePerMinute) || c.plannedRatePerMinute <= 0) {
    throw new Error(`bad plannedRatePerMinute: ${c.replayId}`);
  }
  if (c.approval) {
    requireText(c.approval.approvedBy, 'approvedBy');
    requireText(c.approval.evidenceRef, 'approval.evidenceRef');
    parseTime(c.approval.approvedAt, 'approvedAt');
  }
  if (c.dryRun) {
    requireText(c.dryRun.evidenceRef, 'dryRun.evidenceRef');
    parseTime(c.dryRun.ranAt, 'dryRun.ranAt');
    if (!Number.isInteger(c.dryRun.divergentCount) || c.dryRun.divergentCount < 0) {
      throw new Error(`bad divergentCount: ${c.replayId}`);
    }
  }
  if (c.startedAt) parseTime(c.startedAt, 'startedAt');
  if (c.completedAt) parseTime(c.completedAt, 'completedAt');
  const seenEvents = new Set<string>();
  const seenKeys = new Set<string>();
  const seenSequences = new Set<number>();
  for (const e of c.events) {
    requireText(e.eventId, 'eventId');
    requireText(e.idempotencyKey, 'idempotencyKey');
    requireText(e.evidenceRef, 'event.evidenceRef');
    if (!SIDE_EFFECTS.has(e.sideEffect)) {
      throw new Error(`unknown sideEffect: ${e.eventId}`);
    }
    if (!PRIOR_OUTCOMES.has(e.priorOutcome)) {
      throw new Error(`unknown priorOutcome: ${e.eventId}`);
    }
    if (!OUTCOMES.has(e.outcome)) throw new Error(`unknown outcome: ${e.eventId}`);
    if (!FINGERPRINT_RE.test(e.payloadFingerprint ?? '')) {
      throw new Error(`bad payloadFingerprint: ${e.eventId}`);
    }
    if (!Number.isInteger(e.sequence) || e.sequence < 1) {
      throw new Error(`bad sequence: ${e.eventId}`);
    }
    parseTime(e.occurredAt, 'occurredAt');
    if (seenEvents.has(e.eventId)) throw new Error(`duplicate eventId: ${e.eventId}`);
    if (seenKeys.has(e.idempotencyKey)) {
      throw new Error(`duplicate idempotencyKey: ${e.idempotencyKey}`);
    }
    if (seenSequences.has(e.sequence)) {
      throw new Error(`duplicate sequence: ${e.sequence}`);
    }
    seenEvents.add(e.eventId);
    seenKeys.add(e.idempotencyKey);
    seenSequences.add(e.sequence);
  }
}

export function evaluateAutoAcquireReplay(
  replayCase: AutoAcquireReplayCase,
  now: string,
  options?: AutoAcquireReplayOptions,
): AutoAcquireReplayEvaluation {
  const opts = resolveOptions(options);
  validateCase(replayCase);
  const nowMs = parseTime(now, 'now');
  const c = replayCase;
  const blockers: string[] = [];
  const byOutcome: Record<AutoAcquireReplayEventOutcome, number> = {
    pending: 0,
    replayed: 0,
    'skipped-duplicate': 0,
    quarantined: 0,
    failed: 0,
  };
  for (const e of c.events) byOutcome[e.outcome] += 1;

  if (c.events.length === 0) blockers.push('empty replay case: no events');
  if (c.events.length > opts.maxEventsPerCase) {
    blockers.push(
      `events ${c.events.length} exceeds maxEventsPerCase ${opts.maxEventsPerCase}; split the window`,
    );
  }
  if (c.plannedRatePerMinute > opts.maxRatePerMinute) {
    blockers.push(
      `plannedRatePerMinute ${c.plannedRatePerMinute} exceeds max ${opts.maxRatePerMinute}`,
    );
  }
  const windowStart = parseTime(c.windowStartAt, 'windowStartAt');
  const windowEnd = parseTime(c.windowEndAt, 'windowEndAt');
  if (windowEnd > nowMs) blockers.push('window ends in the future');
  const ageDays = (nowMs - windowStart) / 86_400_000;
  if (ageDays > opts.maxWindowAgeDays && !c.staleWindowApprovalRef) {
    blockers.push(
      `window age ${ageDays.toFixed(1)}d exceeds ${opts.maxWindowAgeDays}d without commander stale-window approval`,
    );
  }

  // 顺序与范围逐件点名。
  let prevSequence = 0;
  for (const e of c.events) {
    if (e.sequence <= prevSequence) {
      blockers.push(`out-of-order sequence at ${e.eventId}: ${e.sequence} after ${prevSequence}`);
    }
    prevSequence = Math.max(prevSequence, e.sequence);
    if (e.sequence < c.sequenceFrom || e.sequence > c.sequenceTo) {
      blockers.push(`sequence out of range: ${e.eventId} #${e.sequence}`);
    }
    const occurred = parseTime(e.occurredAt, 'occurredAt');
    if (occurred < windowStart || occurred > windowEnd) {
      blockers.push(`occurredAt outside window: ${e.eventId}`);
    }
    if (c.reason === 'audit-rebuild' && (e.sideEffect === 'write' || e.sideEffect === 'send')) {
      blockers.push(`audit-rebuild with ${e.sideEffect} side effect: ${e.eventId}`);
    }
    if (e.priorOutcome === 'unknown' && e.outcome !== 'quarantined') {
      blockers.push(`prior outcome unknown, reconcile first: ${e.eventId}`);
    }
    if (e.priorOutcome === 'completed' && e.outcome === 'replayed') {
      blockers.push(`already-completed event claimed replayed: ${e.eventId}`);
    }
    if (e.outcome === 'quarantined') {
      blockers.push(`quarantined poison event uncleared: ${e.eventId}`);
    }
  }
  const present = new Set(c.events.map((e) => e.sequence));
  const sequenceGaps: string[] = [];
  let gapStart: number | null = null;
  for (let s = c.sequenceFrom; s <= c.sequenceTo; s += 1) {
    if (!present.has(s) && gapStart === null) gapStart = s;
    if (present.has(s) && gapStart !== null) {
      sequenceGaps.push(gapStart === s - 1 ? `${gapStart}` : `${gapStart}-${s - 1}`);
      gapStart = null;
    }
  }
  if (gapStart !== null) {
    sequenceGaps.push(
      gapStart === c.sequenceTo ? `${gapStart}` : `${gapStart}-${c.sequenceTo}`,
    );
  }

  const hasSideEffects = c.events.some(
    (e) => e.sideEffect === 'write' || e.sideEffect === 'send',
  );
  let state: AutoAcquireReplayState;
  if (!c.approval) {
    if (hasSideEffects) blockers.push('write/send replay without commander approval');
    state = 'awaiting-approval';
  } else {
    if (c.approval.approvedBy !== 'commander') {
      blockers.push(`approval not by commander: ${c.approval.approvedBy}`);
    }
    if (c.approval.approvedBy === c.requestedBy) {
      blockers.push('requester self-approved replay');
    }
    if (parseTime(c.approval.approvedAt, 'approvedAt') < parseTime(c.requestedAt, 'requestedAt')) {
      blockers.push('approval before request');
    }
    state = 'ready';
  }

  if (c.approval && !c.dryRun) {
    blockers.push('no dry-run evidence before replay');
    if (state === 'ready') state = 'awaiting-dry-run';
  }
  if (c.dryRun) {
    if (c.approval && parseTime(c.dryRun.ranAt, 'dryRun.ranAt') < parseTime(c.approval.approvedAt, 'approvedAt')) {
      blockers.push('dry-run before approval');
    }
    if (c.dryRun.divergentCount > opts.maxDryRunDivergent) {
      blockers.push(
        `dry-run divergent ${c.dryRun.divergentCount} exceeds max ${opts.maxDryRunDivergent}; fix before replay`,
      );
    }
    if (c.startedAt && parseTime(c.startedAt, 'startedAt') < parseTime(c.dryRun.ranAt, 'dryRun.ranAt')) {
      blockers.push('replay started before dry-run');
    }
  }
  if (c.startedAt && !c.approval) blockers.push('replay started without approval');
  if (c.completedAt) {
    if (!c.startedAt) blockers.push('completed without startedAt');
    else if (parseTime(c.completedAt, 'completedAt') < parseTime(c.startedAt, 'startedAt')) {
      blockers.push('completedAt before startedAt');
    }
    for (const e of c.events) {
      if (e.outcome === 'pending' || e.outcome === 'failed') {
        blockers.push(`claimed completed with ${e.outcome} event: ${e.eventId}`);
      }
    }
  }

  const terminal =
    c.events.length > 0 &&
    byOutcome.pending === 0 &&
    byOutcome.failed === 0;
  if (blockers.length > 0 && state !== 'awaiting-approval' && state !== 'awaiting-dry-run') {
    state = byOutcome.quarantined > 0 && terminal ? 'completed-with-quarantine' : 'blocked';
  } else if (c.completedAt && terminal && blockers.length === 0) {
    state = 'completed';
  } else if (c.startedAt && blockers.length === 0) {
    state = 'in-progress';
  }

  const replayAllowed =
    opts.enabled &&
    blockers.length === 0 &&
    c.approval !== null &&
    c.dryRun !== null &&
    !c.completedAt;
  const passed = opts.enabled && state === 'completed' && blockers.length === 0;
  return {
    enabled: opts.enabled,
    replayId: c.replayId,
    state,
    replayAllowed,
    passed,
    totalEvents: c.events.length,
    byOutcome,
    sequenceGaps,
    blockers,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface AutoAcquireReplaySummary {
  enabled: boolean;
  passed: boolean;
  totalCases: number;
  byState: Record<AutoAcquireReplayState, number>;
  /** 有挡因的案逐件点名。 */
  blockedCaseIds: string[];
  /** 应覆盖源清单未登记者;分母未注入为 null。 */
  uncoveredSources: string[] | null;
  coverageRate: number | null;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function summarizeAutoAcquireReplay(
  cases: AutoAcquireReplayCase[],
  now: string,
  expectedSources?: string[],
  options?: AutoAcquireReplayOptions,
): AutoAcquireReplaySummary {
  const opts = resolveOptions(options);
  const seen = new Set<string>();
  const byState: Record<AutoAcquireReplayState, number> = {
    'awaiting-approval': 0,
    'awaiting-dry-run': 0,
    ready: 0,
    'in-progress': 0,
    'completed-with-quarantine': 0,
    completed: 0,
    blocked: 0,
  };
  const blockedCaseIds: string[] = [];
  for (const c of cases) {
    if (seen.has(c.replayId)) throw new Error(`duplicate replayId: ${c.replayId}`);
    seen.add(c.replayId);
    const ev = evaluateAutoAcquireReplay(c, now, options);
    byState[ev.state] += 1;
    if (ev.blockers.length > 0) blockedCaseIds.push(c.replayId);
  }
  let uncoveredSources: string[] | null = null;
  let coverageRate: number | null = null;
  if (expectedSources !== undefined) {
    const present = new Set(cases.map((c) => c.sourceId));
    uncoveredSources = [...new Set(expectedSources)].filter((s) => !present.has(s));
    coverageRate =
      expectedSources.length === 0
        ? null
        : (new Set(expectedSources).size - uncoveredSources.length) /
          new Set(expectedSources).size;
  }
  const passed =
    opts.enabled &&
    cases.length > 0 &&
    blockedCaseIds.length === 0 &&
    byState.completed === cases.length &&
    (uncoveredSources === null || uncoveredSources.length === 0);
  return {
    enabled: opts.enabled,
    passed,
    totalCases: cases.length,
    byState,
    blockedCaseIds,
    uncoveredSources,
    coverageRate,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertAutoAcquireReplayAllowed(ev: AutoAcquireReplayEvaluation): void {
  if (!ev.replayAllowed) {
    throw new Error(
      `replay not allowed: ${ev.replayId} state=${ev.state} (${ev.blockers.join('; ') || 'not ready'})`,
    );
  }
}
