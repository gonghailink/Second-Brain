// 数据源自动化获取闹钟例程口径 · 自动化获取升级第八片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官 16:14 原文订正:不是新起
//  炉灶,是现役农场加引擎管线升级成总线触发、会员开关、偏差验收——农场定时器
//  一天四跑自动推 GitHub 湖,引擎管线 CF Worker 每日跑 D1 五表
//  · liudi-auto-s1w25-1225)
//
// 本片只建闹钟例程口径模型(纯内存状态机),不真跑、不碰 D1、不推仓:
// - 两条现役例程:农场(farm)一天四跑推 GitHub 湖;引擎管线(engine-pipeline)
//   每日一跑 D1 五表。本片只钉频次与目标口径,锚点钟点由登记方给,
//   不冒充现役真实钟点(真实钟点本席无证据,不垫数)。
// - 到期判定:槽位 = 锚点 + k×间隔;now 落到某槽位之后且该槽未跑即到期,
//   锚点之前不到期。默认关 fail-closed(enabled 默认 false),关着时到期
//   名单恒空、记账/真跑断言直接抛,不因到期自动真跑。
// - 错过补跑不堆积:停摆错过多个槽位,只欠一次补跑(owedRuns 恒 1),
//   补跑记账覆盖到最近槽位,下次回到未来第一个槽位,不把积压逐槽重跑;
//   被合并的错过槽数如实记 coalescedMissed,不抹账不冒充逐槽跑过。
// - 记账不是真跑:markAutoAcquireScheduleRun 只记 lastRunSlot/runCount,
//   不执行抓取/推送/管线;真跑仍归现役农场与引擎管线,本片不提供真跑函数。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type AutoAcquireRoutineKind = 'farm' | 'engine-pipeline';

export interface AutoAcquireRoutine {
  kind: AutoAcquireRoutineKind;
  /** 每日跑数:农场 4、引擎管线 1(指挥官 16:14 口径)。 */
  runsPerDay: number;
  /** 槽位间隔(分钟)= 1440 / runsPerDay。 */
  intervalMinutes: number;
  /** 槽位锚点(登记方给的首槽时刻);本片不钉真实钟点。 */
  anchorAt: string;
  /** 最近一次记账覆盖到的槽位;null 表示从未记账跑过。 */
  lastRunSlotAt: string | null;
  runCount: number;
  /** 被补跑合并掉的错过槽位累计数(不逐槽重跑,如实记账)。 */
  coalescedMissedTotal: number;
}

export interface AutoAcquireSchedule {
  enabled: boolean;
  routines: Map<AutoAcquireRoutineKind, AutoAcquireRoutine>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireDueRoutine {
  kind: AutoAcquireRoutineKind;
  /** 最近一个已到期未跑槽位。 */
  dueSlotAt: string;
  /** 未跑槽位数(含 dueSlotAt);>1 即有错过积压。 */
  missedSlots: number;
  /** 欠跑次数:错过补跑不堆积,恒为 1。 */
  owedRuns: 1;
  coalesced: boolean;
}

export interface AutoAcquireScheduleRunRecord {
  kind: AutoAcquireRoutineKind;
  ranAt: string;
  /** 本次记账覆盖到的槽位(最近到期槽,不逐槽补)。 */
  coveredSlotAt: string;
  missedSlots: number;
  /** 本次被合并的错过槽数 = missedSlots - 1。 */
  coalescedMissed: number;
}

const ROUTINE_RUNS_PER_DAY: Record<AutoAcquireRoutineKind, number> = {
  farm: 4,
  'engine-pipeline': 1,
};

function parseIso(iso: string, label: string): number {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) {
    throw new Error(`auto-acquire-schedule: invalid ${label} ${iso}`);
  }
  return ms;
}

function makeRoutine(kind: AutoAcquireRoutineKind, anchorAt: string): AutoAcquireRoutine {
  parseIso(anchorAt, `anchorAt for ${kind}`);
  const runsPerDay = ROUTINE_RUNS_PER_DAY[kind];
  return {
    kind,
    runsPerDay,
    intervalMinutes: 1440 / runsPerDay,
    anchorAt,
    lastRunSlotAt: null,
    runCount: 0,
    coalescedMissedTotal: 0,
  };
}

/** 建闹钟例程:两条现役例程齐登记,锚点由登记方给,默认关。 */
export function createAutoAcquireSchedule(
  anchors: { farm: string; enginePipeline: string },
  enabled = false,
): AutoAcquireSchedule {
  return {
    enabled,
    routines: new Map<AutoAcquireRoutineKind, AutoAcquireRoutine>([
      ['farm', makeRoutine('farm', anchors.farm)],
      ['engine-pipeline', makeRoutine('engine-pipeline', anchors.enginePipeline)],
    ]),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** afterIso 之后第一个槽位;锚点之前以锚点为首槽。 */
export function nextAutoAcquireSlotAt(
  routine: AutoAcquireRoutine,
  afterIso: string,
): string {
  const anchor = parseIso(routine.anchorAt, 'anchorAt');
  const after = parseIso(afterIso, 'afterIso');
  if (after < anchor) return new Date(anchor).toISOString();
  const intervalMs = routine.intervalMinutes * 60_000;
  const k = Math.floor((after - anchor) / intervalMs) + 1;
  return new Date(anchor + k * intervalMs).toISOString();
}

/** 最近一个 <= now 的槽位;now 在锚点之前返回 null。 */
function latestSlotAtOrBefore(routine: AutoAcquireRoutine, nowMs: number): number | null {
  const anchor = parseIso(routine.anchorAt, 'anchorAt');
  if (nowMs < anchor) return null;
  const intervalMs = routine.intervalMinutes * 60_000;
  const k = Math.floor((nowMs - anchor) / intervalMs);
  return anchor + k * intervalMs;
}

function dueOf(routine: AutoAcquireRoutine, nowMs: number): AutoAcquireDueRoutine | null {
  const latest = latestSlotAtOrBefore(routine, nowMs);
  if (latest === null) return null;
  const anchor = parseIso(routine.anchorAt, 'anchorAt');
  const intervalMs = routine.intervalMinutes * 60_000;
  const lastRun = routine.lastRunSlotAt === null
    ? null
    : parseIso(routine.lastRunSlotAt, 'lastRunSlotAt');
  if (lastRun !== null && latest <= lastRun) return null;
  const missedSlots = lastRun === null
    ? Math.floor((latest - anchor) / intervalMs) + 1
    : Math.round((latest - lastRun) / intervalMs);
  return {
    kind: routine.kind,
    dueSlotAt: new Date(latest).toISOString(),
    missedSlots,
    owedRuns: 1,
    coalesced: missedSlots > 1,
  };
}

/** 到期名单:默认关时恒空(fail-closed),不因到期自动真跑。 */
export function dueAutoAcquireRoutines(
  schedule: AutoAcquireSchedule,
  nowIso: string,
): AutoAcquireDueRoutine[] {
  if (!schedule.enabled) return [];
  const now = parseIso(nowIso, 'nowIso');
  const due: AutoAcquireDueRoutine[] = [];
  for (const routine of schedule.routines.values()) {
    const d = dueOf(routine, now);
    if (d) due.push(d);
  }
  return due;
}

/** 真跑前断言:开关关直接抛,本片不提供真跑函数。 */
export function assertAutoAcquireScheduleAllowed(schedule: AutoAcquireSchedule): void {
  if (!schedule.enabled) {
    throw new Error('auto-acquire-schedule: schedule disabled (fail-closed), no run');
  }
}

/**
 * 补跑/到期跑记账:只记账不真跑。错过多个槽位只记一次,
 * 覆盖到最近到期槽,被合并的错过槽数如实累计,不堆积逐槽重跑。
 * 未到期记账直接抛,不垫跑次。
 */
export function markAutoAcquireScheduleRun(
  schedule: AutoAcquireSchedule,
  kind: AutoAcquireRoutineKind,
  ranAtIso: string,
): AutoAcquireScheduleRunRecord {
  assertAutoAcquireScheduleAllowed(schedule);
  const routine = schedule.routines.get(kind);
  if (!routine) throw new Error(`auto-acquire-schedule: unknown routine ${kind}`);
  const ranAt = parseIso(ranAtIso, 'ranAtIso');
  const due = dueOf(routine, ranAt);
  if (!due) {
    throw new Error(`auto-acquire-schedule: routine ${kind} not due at ${ranAtIso}`);
  }
  routine.lastRunSlotAt = due.dueSlotAt;
  routine.runCount += 1;
  const coalescedMissed = due.missedSlots - 1;
  routine.coalescedMissedTotal += coalescedMissed;
  return {
    kind,
    ranAt: ranAtIso,
    coveredSlotAt: due.dueSlotAt,
    missedSlots: due.missedSlots,
    coalescedMissed,
  };
}

export const AUTO_ACQUIRE_SCHEDULE_SNAPSHOT = {
  farm: { runsPerDay: 4, intervalMinutes: 360, target: 'github-lake' },
  enginePipeline: { runsPerDay: 1, intervalMinutes: 1440, target: 'd1-five-tables' },
  catchUpRule: 'coalesce-to-one-run-no-backlog-stacking',
  anchorRule: 'anchor-supplied-by-registrar-no-real-clock-claimed',
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
