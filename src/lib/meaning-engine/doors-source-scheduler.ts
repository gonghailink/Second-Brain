// 意义引擎源调度口径 · 真接线新功能片 (liudi-new-s2w100-1225, 2026-12-25)
//
// 管"每个源下一次该什么时候跑、到点能不能跑、错过了怎么办":
// 与队列分工——队列管已入队作业谁先谁后,本片管还没入队的
// 下一轮何时到期;与速率/并发分工——那两片管打多快/在飞多少,
// 本片管时刻表本身;与退避/熔断分工——那两片管失败后等多久/
// 停多久,本片不因失败改表,只按表算到期,失败处置另账。
// - 到期按锚点算不漂移:nextDue = anchor + k*interval 中严格
//   大于 lastCompletedAt 的最小一格(从未完成则锚点本身)。
//   上一轮跑晚了不把整张表往后推,防越跑越晚漂移;恰到
//   nextDue 即到期。抖动 jitter 按 scheduleId 确定性哈希落在
//   [0,jitterMs),同表恒同偏移防全队同秒齐发,明报偏移不藏。
// - 错过不静默吞:due 时 missedSlots 逐数点名(到期格到现在
//   共几格)。catchUpPolicy 两档——skip-missed 只跑最新一格、
//   其余计 skippedMissed 明报;catch-up-capped 补跑至多
//   maxCatchUp 格、剩余计 remainingMissed 明报,不无上限补跑
//   把源打爆,也不拿"错过了"悄悄抹掉欠账。
// - 重叠恒挡:上一轮还在 running 不许再开一轮(同源不重叠),
//   running 超过 maxRunMs 逐件点名 stale-running 且 passed
//   恒 false——可能真卡死,须显式处置另账,不自动杀不自动
//   放行第二轮。解挡时刻不编造:running 中 nextAllowedAt
//   恒 null,只报已跑时长。
// - 暂停与窗口分开报:pausedUntil 未到恒挡并报解暂停时刻;
//   允许窗口 [windowStartMinute,windowEndMinute) 按 UTC 分钟
//   算,窗外恒挡并报下一窗开时刻;窗口不许跨夜(起>=止直接
//   抛,跨夜拆两张表另账不猜)。暂停/窗外不改到期格,欠账
//   照常计 missed,不因挡住就假装没到期。
// - 迟到明标:到期后迟过 maxLatenessMs 标 late 并 passed 恒
//   false,但不因此取消本轮——迟到是事实不是免跑理由。
// - 证据必填防双计:scheduleId+sourceId+evidenceRef+anchorAt
//   缺一抛;lastCompletedAt/lastStartedAt/runningStartedAt
//   不得在未来、不得早于锚点,running 与 lastCompleted 同刻
//   矛盾抛;interval 非正整数/坏窗口/坏策略直接抛。
// - 空账恒不通过:批量一件表都没有恒 unknown 不通过,没表
//   ≠调度健康;单源无表不垫假到期时刻。
// - 参数全可配不写死:默认值只是口径起点不冒充定版数值。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   (到期/欠账/下一时刻照常点名供判读)但 runAllowed 恒
//   false、passed 恒 false、断言恒抛,不垫放行。
// - 本片只判读时刻表不真抓、不真跑、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进调度账
//   冒充实测。

export type SourceCatchUpPolicy = 'skip-missed' | 'catch-up-capped';

export interface SourceSchedule {
  scheduleId: string;
  sourceId: string;
  evidenceRef: string;
  /** 时刻表锚点,到期格 = anchor + k*intervalMs。 */
  anchorAt: string;
  /** 周期,可注入须正整数毫秒。 */
  intervalMs: number;
  /** 上一轮完成时刻;不给 = 从未完成,首格即锚点。 */
  lastCompletedAt?: string;
  /** 当前在跑一轮的开始时刻;给了即 running 恒挡新轮。 */
  runningStartedAt?: string;
  /** 暂停到此时刻;未到恒挡,恰到即解除。 */
  pausedUntil?: string;
  catchUpPolicy: SourceCatchUpPolicy;
  /** UTC 允许窗口起分钟 [0,1439];与止分钟须成对给。 */
  windowStartMinute?: number;
  /** UTC 允许窗口止分钟 (起,1440];窗为 [起,止) 不跨夜。 */
  windowEndMinute?: number;
}

export interface SourceSchedulerInput {
  schedule: SourceSchedule;
  now: string;
}

export interface SourceSchedulerConfig {
  /** 抖动上限毫秒,可配须非负整数;默认 0 不抖只是口径起点。 */
  jitterMs?: number;
  /** catch-up-capped 至多补跑格数,可配须正整数;默认 3 只是口径起点。 */
  maxCatchUp?: number;
  /** running 超此时长标 stale,可配须正整数;默认 30 分钟只是口径起点。 */
  maxRunMs?: number;
  /** 到期迟过此时长标 late,可配须非负整数;默认 15 分钟只是口径起点。 */
  maxLatenessMs?: number;
}

export type SourceSchedulerState =
  | 'due'
  | 'waiting'
  | 'running'
  | 'paused'
  | 'outside-window';

export interface SourceSchedulerSummary {
  enabled: boolean;
  scheduleId: string;
  sourceId: string;
  state: SourceSchedulerState;
  /** 本轮到期格时刻(未含抖动);恒有值不垫假。 */
  nextDueAt: string;
  /** 确定性抖动偏移毫秒 [0,jitterMs)。 */
  jitterOffsetMs: number;
  /** 含抖动的实际到期时刻 = nextDueAt + jitterOffsetMs。 */
  effectiveDueAt: string;
  due: boolean;
  /** 到期格到现在共欠几格;未到期恒 0。 */
  missedSlots: number;
  /** 本轮计划跑几格(策略算出);未到期/被挡恒 0。 */
  plannedRuns: number;
  /** skip-missed 跳过的欠格数明报。 */
  skippedMissed: number;
  /** catch-up-capped 补不完剩余欠格数明报。 */
  remainingMissed: number;
  /** 到期迟到毫秒;未到期恒 0。 */
  lateByMs: number;
  late: boolean;
  /** running 已跑毫秒;不在跑恒 null 不垫数。 */
  runningForMs: number | null;
  staleRunning: boolean;
  /** 下一可跑时刻;running 中恒 null 不编造,waiting 为 effectiveDueAt。 */
  nextAllowedAt: string | null;
  runAllowed: boolean;
  blockers: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceSchedulerBatchSummary {
  enabled: boolean;
  total: number;
  dueScheduleIds: string[];
  waitingScheduleIds: string[];
  runningScheduleIds: string[];
  pausedScheduleIds: string[];
  outsideWindowScheduleIds: string[];
  /** 全批欠格总数逐数对平,不双计。 */
  totalMissedSlots: number;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const SOURCE_SCHEDULER_SNAPSHOT = {
  defaultEnabled: false,
  states: ['due', 'waiting', 'running', 'paused', 'outside-window'],
  catchUpPolicies: ['skip-missed', 'catch-up-capped'],
  evidenceRequired: true,
  emptyIsPass: false,
  overlapAllowed: false,
  missedSilentlyDropped: false,
  unlimitedCatchUpAllowed: false,
  scheduleDriftsWithLateRun: false,
  defaultJitterMs: 0,
  defaultMaxCatchUp: 3,
  defaultMaxRunMs: 30 * 60 * 1000,
  defaultMaxLatenessMs: 15 * 60 * 1000,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  repaired: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

interface ResolvedConfig {
  jitterMs: number;
  maxCatchUp: number;
  maxRunMs: number;
  maxLatenessMs: number;
}

function positiveInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`source-scheduler: invalid ${name} ${value}`);
  }
  return value;
}

function nonNegativeInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`source-scheduler: invalid ${name} ${value}`);
  }
  return value;
}

function resolveConfig(config: SourceSchedulerConfig): ResolvedConfig {
  return {
    jitterMs: nonNegativeInt(config.jitterMs ?? SOURCE_SCHEDULER_SNAPSHOT.defaultJitterMs, 'jitterMs'),
    maxCatchUp: positiveInt(config.maxCatchUp ?? SOURCE_SCHEDULER_SNAPSHOT.defaultMaxCatchUp, 'maxCatchUp'),
    maxRunMs: positiveInt(config.maxRunMs ?? SOURCE_SCHEDULER_SNAPSHOT.defaultMaxRunMs, 'maxRunMs'),
    maxLatenessMs: nonNegativeInt(
      config.maxLatenessMs ?? SOURCE_SCHEDULER_SNAPSHOT.defaultMaxLatenessMs,
      'maxLatenessMs',
    ),
  };
}

/** FNV-1a 轻哈希只作确定性抖动,不冒充密码学签名。 */
function jitterOffset(scheduleId: string, jitterMs: number): number {
  if (jitterMs === 0) return 0;
  let hash = 0x811c9dc5;
  for (let i = 0; i < scheduleId.length; i++) {
    hash ^= scheduleId.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash % jitterMs;
}

function parseTime(value: string, name: string, scheduleId: string): number {
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) {
    throw new Error(`source-scheduler: invalid ${name} for ${scheduleId}`);
  }
  return ms;
}

export function evaluateSourceScheduler(
  input: SourceSchedulerInput,
  config: SourceSchedulerConfig = {},
  enabled = false,
): SourceSchedulerSummary {
  const cfg = resolveConfig(config);
  const s = input.schedule;
  if (!s.scheduleId || !s.scheduleId.trim()) throw new Error('source-scheduler: scheduleId required');
  if (!s.sourceId || !s.sourceId.trim()) {
    throw new Error(`source-scheduler: sourceId required for ${s.scheduleId}`);
  }
  if (!s.evidenceRef || !s.evidenceRef.trim()) {
    throw new Error(`source-scheduler: evidenceRef required for ${s.scheduleId}, no evidence no schedule`);
  }
  positiveInt(s.intervalMs, 'intervalMs');
  if (s.catchUpPolicy !== 'skip-missed' && s.catchUpPolicy !== 'catch-up-capped') {
    throw new Error(`source-scheduler: invalid catchUpPolicy for ${s.scheduleId}`);
  }
  const nowMs = parseTime(input.now, 'now', s.scheduleId);
  const anchorMs = parseTime(s.anchorAt, 'anchorAt', s.scheduleId);

  let lastCompletedMs: number | null = null;
  if (s.lastCompletedAt !== undefined) {
    lastCompletedMs = parseTime(s.lastCompletedAt, 'lastCompletedAt', s.scheduleId);
    if (lastCompletedMs < anchorMs || lastCompletedMs > nowMs) {
      throw new Error(`source-scheduler: lastCompletedAt out of range for ${s.scheduleId}`);
    }
  }
  let runningMs: number | null = null;
  if (s.runningStartedAt !== undefined) {
    runningMs = parseTime(s.runningStartedAt, 'runningStartedAt', s.scheduleId);
    if (runningMs < anchorMs || runningMs > nowMs) {
      throw new Error(`source-scheduler: runningStartedAt out of range for ${s.scheduleId}`);
    }
    if (lastCompletedMs !== null && runningMs <= lastCompletedMs) {
      throw new Error(
        `source-scheduler: runningStartedAt not after lastCompletedAt for ${s.scheduleId}, contradictory ledger`,
      );
    }
  }
  let pausedUntilMs: number | null = null;
  if (s.pausedUntil !== undefined) {
    pausedUntilMs = parseTime(s.pausedUntil, 'pausedUntil', s.scheduleId);
  }

  const hasWindow = s.windowStartMinute !== undefined || s.windowEndMinute !== undefined;
  if (hasWindow) {
    if (s.windowStartMinute === undefined || s.windowEndMinute === undefined) {
      throw new Error(`source-scheduler: window start/end must come in pair for ${s.scheduleId}`);
    }
    if (
      !Number.isInteger(s.windowStartMinute) ||
      !Number.isInteger(s.windowEndMinute) ||
      s.windowStartMinute < 0 ||
      s.windowEndMinute > 1440 ||
      s.windowStartMinute >= s.windowEndMinute
    ) {
      throw new Error(
        `source-scheduler: invalid window for ${s.scheduleId}, no overnight window, split schedules instead`,
      );
    }
  }

  // 到期格:anchor + k*interval 严格大于 lastCompleted 的最小一格。
  const nextDueMs =
    lastCompletedMs === null
      ? anchorMs
      : anchorMs + (Math.floor((lastCompletedMs - anchorMs) / s.intervalMs) + 1) * s.intervalMs;
  const offset = jitterOffset(s.scheduleId, cfg.jitterMs);
  const effectiveDueMs = nextDueMs + offset;
  const due = nowMs >= effectiveDueMs;
  const missedSlots = due ? Math.floor((nowMs - effectiveDueMs) / s.intervalMs) + 1 : 0;
  const lateByMs = due ? nowMs - effectiveDueMs : 0;
  const late = due && lateByMs > cfg.maxLatenessMs;

  const runningForMs = runningMs === null ? null : nowMs - runningMs;
  const staleRunning = runningForMs !== null && runningForMs > cfg.maxRunMs;
  const paused = pausedUntilMs !== null && nowMs < pausedUntilMs;

  let outsideWindow = false;
  let nextWindowStartMs: number | null = null;
  if (hasWindow) {
    const d = new Date(nowMs);
    const minuteOfDay = d.getUTCHours() * 60 + d.getUTCMinutes();
    const dayStartMs = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    if (minuteOfDay < s.windowStartMinute!) {
      outsideWindow = true;
      nextWindowStartMs = dayStartMs + s.windowStartMinute! * 60 * 1000;
    } else if (minuteOfDay >= s.windowEndMinute!) {
      outsideWindow = true;
      nextWindowStartMs = dayStartMs + 24 * 60 * 60 * 1000 + s.windowStartMinute! * 60 * 1000;
    }
  }

  const blockers: string[] = [];
  let state: SourceSchedulerState;
  let nextAllowedAt: string | null;
  if (runningMs !== null) {
    state = 'running';
    blockers.push('already-running');
    if (staleRunning) blockers.push('stale-running');
    nextAllowedAt = null;
  } else if (paused) {
    state = 'paused';
    blockers.push('paused');
    nextAllowedAt = new Date(pausedUntilMs!).toISOString();
  } else if (outsideWindow) {
    state = 'outside-window';
    blockers.push('outside-window');
    nextAllowedAt = new Date(nextWindowStartMs!).toISOString();
  } else if (due) {
    state = 'due';
    nextAllowedAt = new Date(nowMs).toISOString();
  } else {
    state = 'waiting';
    blockers.push('not-due-yet');
    nextAllowedAt = new Date(effectiveDueMs).toISOString();
  }
  if (late) blockers.push('late');
  if (!enabled) blockers.push('disabled-fail-closed');

  const runnable = state === 'due';
  let plannedRuns = 0;
  let skippedMissed = 0;
  let remainingMissed = 0;
  if (due) {
    if (s.catchUpPolicy === 'skip-missed') {
      plannedRuns = runnable ? 1 : 0;
      skippedMissed = missedSlots - 1;
    } else {
      plannedRuns = runnable ? Math.min(missedSlots, cfg.maxCatchUp) : 0;
      remainingMissed = missedSlots - Math.min(missedSlots, cfg.maxCatchUp);
    }
  }

  const runAllowed = enabled && runnable;
  return {
    enabled,
    scheduleId: s.scheduleId,
    sourceId: s.sourceId,
    state,
    nextDueAt: new Date(nextDueMs).toISOString(),
    jitterOffsetMs: offset,
    effectiveDueAt: new Date(effectiveDueMs).toISOString(),
    due,
    missedSlots,
    plannedRuns,
    skippedMissed,
    remainingMissed,
    lateByMs,
    late,
    runningForMs,
    staleRunning,
    nextAllowedAt,
    runAllowed,
    blockers,
    passed: enabled && !staleRunning && !late && (state === 'due' || state === 'waiting'),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceSchedulerRunAllowed(
  summary: SourceSchedulerSummary,
  enabled = false,
): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-scheduler: fail-closed, scheduler gate disabled');
  }
  if (!summary.runAllowed) {
    throw new Error(
      `source-scheduler: ${summary.scheduleId} run not allowed (state=${summary.state}, nextDue=${summary.nextDueAt}, missed=${summary.missedSlots}, blockers=${summary.blockers.join(',')})`,
    );
  }
}

export function summarizeSourceSchedulers(
  summaries: SourceSchedulerSummary[],
  enabled = false,
): SourceSchedulerBatchSummary {
  const ids = summaries.map((s) => s.scheduleId);
  if (new Set(ids).size !== ids.length) {
    throw new Error('source-scheduler: duplicate scheduleId in batch, no double counting');
  }
  const by = (state: SourceSchedulerState) =>
    summaries.filter((s) => s.state === state).map((s) => s.scheduleId);
  return {
    enabled,
    total: summaries.length,
    dueScheduleIds: by('due'),
    waitingScheduleIds: by('waiting'),
    runningScheduleIds: by('running'),
    pausedScheduleIds: by('paused'),
    outsideWindowScheduleIds: by('outside-window'),
    totalMissedSlots: summaries.reduce((sum, s) => sum + s.missedSlots, 0),
    passed:
      enabled && summaries.length > 0 && summaries.every((s) => s.passed),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
