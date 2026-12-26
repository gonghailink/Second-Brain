// 数据源自动化获取闹钟例程响铃口径 · 自动化获取升级第二十七片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官 16:14 原文订正:不是新起
//  炉灶,是现役农场加引擎管线升级成总线触发、会员开关、偏差验收——农场定时器
//  一天四跑自动推 GitHub 湖,引擎管线 CF Worker 每日跑 D1 五表
//  · liudi-auto-s1w44-1225)
//
// 本片是第八片 schedule(槽位数学)之上的闹钟响铃层,只建口径模型
// (纯内存状态机),不真跑、不真设定时器、不碰 D1、不推仓:
// - 农场四跑/管线日跑频次与槽位判定归第八片,本片只管「铃」:tick 到期
//   响铃、同一槽位不重响、漏跑多个槽位合并成一铃(不逐槽连环响),
//   被合并的错过槽数如实记在铃上,不抹账不冒充逐槽跑过。
// - 响铃不是真跑:铃只表示「该跑了」,真跑仍归现役农场与引擎管线;
//   确认(ack)须带证据引用,确认才记第八片的跑次账(覆盖到最近到期槽),
//   无证据确认直接抛,不垫跑次、不自销偏差。
// - 超时未确认升偏差:响铃超过宽限(grace)仍无人确认,升一条
//   alarm-unacked 偏差供指挥官验收清单,同一铃只升一次不重复刷;
//   升偏差后仍可带证据确认,确认不自动销偏差(销账归偏差验收片)。
// - 默认关 fail-closed(enabled 默认 false):关着 tick 恒不响、确认与
//   升偏差断言直接抛,不因到期自动响铃或真跑。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false;
//   偏差三处(parser-compat/official-gate-registry/disconnected-pending)
//   未闭合,220/221/222 为指挥官报数未独立核验,本片不翻任何真数。

import {
  createAutoAcquireSchedule,
  dueAutoAcquireRoutines,
  markAutoAcquireScheduleRun,
  type AutoAcquireRoutineKind,
  type AutoAcquireSchedule,
} from './doors-auto-acquire-schedule';

export type AutoAcquireAlarmStatus = 'ringing' | 'acked' | 'escalated';

export interface AutoAcquireAlarm {
  alarmId: string;
  kind: AutoAcquireRoutineKind;
  /** 本铃覆盖的最近到期槽位(第八片口径)。 */
  dueSlotAt: string;
  /** 未跑槽位数(含 dueSlotAt);>1 即漏跑合并成一铃。 */
  missedSlots: number;
  /** 被合并掉的错过槽数 = missedSlots - 1,不逐槽连环响。 */
  coalescedMissed: number;
  firedAt: string;
  status: AutoAcquireAlarmStatus;
  ackedAt: string | null;
  ackEvidenceRef: string | null;
  escalatedAt: string | null;
}

export interface AutoAcquireAlarmDeviation {
  kind: 'alarm-unacked';
  alarmId: string;
  routineKind: AutoAcquireRoutineKind;
  dueSlotAt: string;
  firedAt: string;
  escalatedAt: string;
  /** 升偏差不自动销:确认后仍须指挥官逐项验收销账。 */
  closed: false;
}

export interface AutoAcquireAlarmRoutine {
  enabled: boolean;
  graceMinutes: number;
  schedule: AutoAcquireSchedule;
  alarms: Map<string, AutoAcquireAlarm>;
  deviations: AutoAcquireAlarmDeviation[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseIso(iso: string, label: string): number {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) {
    throw new Error(`auto-acquire-alarm-routine: invalid ${label} ${iso}`);
  }
  return ms;
}

function assertEnabled(state: AutoAcquireAlarmRoutine): void {
  if (!state.enabled) {
    throw new Error(
      'auto-acquire-alarm-routine: alarm routine disabled (fail-closed), no ring/ack',
    );
  }
}

/**
 * 建闹钟例程:锚点由登记方给(不冒充现役真实钟点),宽限须为正数分钟,
 * 默认关。频次口径(农场四跑/管线日跑)归第八片 schedule。
 */
export function createAutoAcquireAlarmRoutine(
  anchors: { farm: string; enginePipeline: string },
  opts: { enabled?: boolean; graceMinutes?: number } = {},
): AutoAcquireAlarmRoutine {
  const graceMinutes = opts.graceMinutes ?? 60;
  if (!Number.isFinite(graceMinutes) || graceMinutes <= 0) {
    throw new Error(
      `auto-acquire-alarm-routine: graceMinutes must be positive, got ${graceMinutes}`,
    );
  }
  const enabled = opts.enabled ?? false;
  return {
    enabled,
    graceMinutes,
    schedule: createAutoAcquireSchedule(anchors, enabled),
    alarms: new Map<string, AutoAcquireAlarm>(),
    deviations: [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * tick 响铃:默认关恒不响(fail-closed)。开着时每条到期例程只响一铃,
 * 漏跑多个槽位合并进同一铃(missedSlots 如实记);同一槽位已有铃
 * (响着/已确认/已升偏差)不重响。响铃不是真跑,不执行抓取/推送/管线。
 */
export function tickAutoAcquireAlarms(
  state: AutoAcquireAlarmRoutine,
  nowIso: string,
): AutoAcquireAlarm[] {
  if (!state.enabled) return [];
  parseIso(nowIso, 'nowIso');
  const fired: AutoAcquireAlarm[] = [];
  for (const due of dueAutoAcquireRoutines(state.schedule, nowIso)) {
    const alarmId = `${due.kind}@${due.dueSlotAt}`;
    if (state.alarms.has(alarmId)) continue;
    const alarm: AutoAcquireAlarm = {
      alarmId,
      kind: due.kind,
      dueSlotAt: due.dueSlotAt,
      missedSlots: due.missedSlots,
      coalescedMissed: due.missedSlots - 1,
      firedAt: nowIso,
      status: 'ringing',
      ackedAt: null,
      ackEvidenceRef: null,
      escalatedAt: null,
    };
    state.alarms.set(alarmId, alarm);
    fired.push(alarm);
  }
  return fired;
}

/**
 * 确认响铃:须带证据引用,无证据直接抛不垫跑次。确认才记第八片跑次账
 * (覆盖到确认时最近到期槽,漏跑合并数如实累计)。未知铃/重复确认抛。
 * 已升偏差的铃确认后状态转 acked,但偏差不自动销,仍待指挥官验收。
 */
export function ackAutoAcquireAlarm(
  state: AutoAcquireAlarmRoutine,
  alarmId: string,
  ack: { evidenceRef: string; ackedAt: string },
): AutoAcquireAlarm {
  assertEnabled(state);
  if (!ack.evidenceRef || !ack.evidenceRef.trim()) {
    throw new Error('auto-acquire-alarm-routine: ack requires evidenceRef');
  }
  parseIso(ack.ackedAt, 'ackedAt');
  const alarm = state.alarms.get(alarmId);
  if (!alarm) {
    throw new Error(`auto-acquire-alarm-routine: unknown alarm ${alarmId}`);
  }
  if (alarm.status === 'acked') {
    throw new Error(`auto-acquire-alarm-routine: alarm ${alarmId} already acked`);
  }
  // 先记跑次账(未到期会抛),记成再翻铃状态,不留半账。
  markAutoAcquireScheduleRun(state.schedule, alarm.kind, ack.ackedAt);
  alarm.status = 'acked';
  alarm.ackedAt = ack.ackedAt;
  alarm.ackEvidenceRef = ack.evidenceRef;
  return alarm;
}

/**
 * 超时未确认升偏差:响铃超过宽限仍 ringing 的铃升一条 alarm-unacked
 * 偏差,同一铃只升一次。默认关直接抛,不静默升账。
 */
export function escalateOverdueAutoAcquireAlarms(
  state: AutoAcquireAlarmRoutine,
  nowIso: string,
): AutoAcquireAlarmDeviation[] {
  assertEnabled(state);
  const now = parseIso(nowIso, 'nowIso');
  const raised: AutoAcquireAlarmDeviation[] = [];
  for (const alarm of state.alarms.values()) {
    if (alarm.status !== 'ringing') continue;
    const firedMs = parseIso(alarm.firedAt, 'firedAt');
    if (now - firedMs <= state.graceMinutes * 60_000) continue;
    alarm.status = 'escalated';
    alarm.escalatedAt = nowIso;
    const deviation: AutoAcquireAlarmDeviation = {
      kind: 'alarm-unacked',
      alarmId: alarm.alarmId,
      routineKind: alarm.kind,
      dueSlotAt: alarm.dueSlotAt,
      firedAt: alarm.firedAt,
      escalatedAt: nowIso,
      closed: false,
    };
    state.deviations.push(deviation);
    raised.push(deviation);
  }
  return raised;
}

export interface AutoAcquireAlarmSummary {
  fired: number;
  ringing: number;
  acked: number;
  escalated: number;
  openDeviations: number;
  /** 至少响过一铃且无响着/升偏差的铃才算全确认;空清单不算通过。 */
  allAcked: boolean;
}

export function summarizeAutoAcquireAlarms(
  state: AutoAcquireAlarmRoutine,
): AutoAcquireAlarmSummary {
  let ringing = 0;
  let acked = 0;
  let escalated = 0;
  for (const alarm of state.alarms.values()) {
    if (alarm.status === 'ringing') ringing += 1;
    else if (alarm.status === 'acked') acked += 1;
    else escalated += 1;
  }
  const fired = state.alarms.size;
  return {
    fired,
    ringing,
    acked,
    escalated,
    openDeviations: state.deviations.filter((d) => !d.closed).length,
    allAcked: fired > 0 && ringing === 0 && escalated === 0,
  };
}

export const AUTO_ACQUIRE_ALARM_ROUTINE_SNAPSHOT = {
  farm: { runsPerDay: 4, intervalMinutes: 360, target: 'github-lake' },
  enginePipeline: { runsPerDay: 1, intervalMinutes: 1440, target: 'd1-five-tables' },
  ringRule: 'one-alarm-per-due-routine-missed-slots-coalesced-no-re-ring',
  ackRule: 'evidence-required-ack-books-run-no-evidence-no-run-count',
  escalationRule: 'unacked-past-grace-raises-alarm-unacked-deviation-once',
  defaultEnabled: false,
  openDeviations: [
    'parser-compat',
    'official-gate-registry',
    'disconnected-pending',
  ],
  commanderReported220to222IndependentlyVerified: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
