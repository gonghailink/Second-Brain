// 意义引擎源维护口径 · 真接线新功能片 (liudi-new-s2w103-1225, 2026-12-25)
//
// 管"源维护本身登记得对不对、做没做完、验没验过、到期没到期":
// 与黑窗分工——黑窗管禁抓时段台账与净空时刻,本片管维护作业
// 治理(种类/公告/责任席/任务清单/回滚预案/完成核验/维护周期);
// 与调度分工——调度管抓取轮次到期与欠账,本片只答维护挡不挡、
// 维护本身闭不闭合。
// - 种类五类分账:schema/parser/endpoint/dependency/infra,种类外
//   直接抛不自创类。计划类维护须够公告提前量(announcedAt 到
//   scheduledStart 不足 minNoticeMs 逐件点名 short-notice);
//   超长维护(计划时长超 maxDurationMs)逐件点名 overlong,
//   不拿一纸维护单无限期占源。
// - 责任双席:ownerSeat 与 backupSeat 须双齐且不得同席,缺席/
//   同席逐件点名;回滚预案 rollbackPlanRef 必填,缺失逐件点名
//   missing-rollback——没回滚预案的维护不算备齐。
// - 任务清单闭合:tasks 须非空,taskId 重复直接抛;声称完成
//   (completedAt 在场)但任务未全 done 或 done 无证据,逐件点名
//   incomplete-tasks,不拿完成时刻掩盖任务没做完。
// - 完成须核验:completedAt 在场须带 verificationRef +
//   verificationAt,缺一逐件点名 unverified-completion;核验早于
//   完成直接抛,核验迟于完成超 maxVerificationDelayMs 逐件
//   点名 late-verification。未核验的完成不计入上次维护时刻。
// - 取消须留痕:cancelledAt 在场须带 cancelReason +
//   cancelEvidenceRef,缺一逐件点名 cancelled-unproven;取消的
//   维护不计完成、不挡抓取,但留痕缺口照样挡 passed。完成与
//   取消同时在场直接抛,不猜终态。
// - 状态判读:进行中(active,左闭右开)/临近(upcoming,下一
//   维护在 warnUpcomingMs 内)/逾期未完成(overdue,计划终点已
//   过且未完成未取消)/维护到期(due,上次核验完成距今超
//   maxIntervalMs)/净空(clear)/无登记(unknown-no-evidence,
//   没登记≠不用维护)。重叠的未终态维护逐对点名
//   overlapping-maintenance;进行中段链式合并报 clearAt,不拿
//   第一单终点冒充净空。恰到 scheduledStart 算进行中、恰到
//   scheduledEnd 未完成算逾期。
// - 拟抓撞维护逐件点名:plannedRuns 落在未终态维护计划区间内
//   逐件列 impactedRunIds 并挡 passed,不静默顺延;拟抓须证据、
//   runId 重复直接抛。
// - 证据必填防双计:每单须 maintenanceId+sourceId+evidenceRef+
//   announcedAt,id 重复/异源混入/起止倒置/公告在未来/完成或
//   核验或取消时刻在未来直接抛。
// - 参数全可配不写死:默认值只是口径起点不冒充定版数值;
//   坏提前量/坏时长上限/坏预警带/坏核验时限/坏维护周期直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   (状态/逾期/到期/撞维护照常点名)但 fetchAllowed 恒 false、
//   passed 恒 false、断言恒抛,不垫放行。
// - 本片只判读维护不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进维护账
//   冒充实测。

export type SourceMaintenanceKind =
  | 'schema'
  | 'parser'
  | 'endpoint'
  | 'dependency'
  | 'infra';

const KINDS: SourceMaintenanceKind[] = [
  'schema',
  'parser',
  'endpoint',
  'dependency',
  'infra',
];

export interface SourceMaintenanceTask {
  taskId: string;
  done: boolean;
  evidenceRef?: string | null;
}

export interface SourceMaintenanceRecord {
  maintenanceId: string;
  sourceId: string;
  kind: SourceMaintenanceKind;
  scheduledStart: string;
  scheduledEnd: string;
  /** 公告/登记时刻;须够提前量。 */
  announcedAt: string;
  evidenceRef: string;
  ownerSeat?: string | null;
  backupSeat?: string | null;
  rollbackPlanRef?: string | null;
  tasks: SourceMaintenanceTask[];
  completedAt?: string | null;
  verificationRef?: string | null;
  verificationAt?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  cancelEvidenceRef?: string | null;
}

export interface SourceMaintenancePlannedRun {
  runId: string;
  plannedAt: string;
  evidenceRef: string;
}

export interface SourceMaintenanceInput {
  sourceId: string;
  maintenances: SourceMaintenanceRecord[];
  plannedRuns?: SourceMaintenancePlannedRun[];
  now: string;
}

export interface SourceMaintenanceConfig {
  /** 公告提前量下限,可配非负整数;默认 24 小时只是口径起点。 */
  minNoticeMs?: number;
  /** 单单计划时长上限,可配正整数;默认 7 天只是口径起点。 */
  maxDurationMs?: number;
  /** 下一维护在此带内标 upcoming,可配非负整数;默认 24 小时只是口径起点。 */
  warnUpcomingMs?: number;
  /** 完成到核验的时限,可配正整数;默认 24 小时只是口径起点。 */
  maxVerificationDelayMs?: number;
  /** 两次核验完成的最大间隔,可配正整数;默认 90 天只是口径起点。 */
  maxIntervalMs?: number;
}

export type SourceMaintenanceState =
  | 'clear'
  | 'active'
  | 'upcoming'
  | 'overdue'
  | 'due'
  | 'unknown-no-evidence';

export interface SourceMaintenanceSummary {
  enabled: boolean;
  sourceId: string;
  state: SourceMaintenanceState;
  activeMaintenanceIds: string[];
  upcomingMaintenanceIds: string[];
  overdueMaintenanceIds: string[];
  /** 下一未终态维护开始时刻;无恒 null 不编造。 */
  nextMaintenanceStartsAt: string | null;
  /** 进行中段链式合并后的净空时刻;无进行中恒 null。 */
  clearAt: string | null;
  /** 上次核验完成的完成时刻;无恒 null 不垫。 */
  lastVerifiedCompletedAt: string | null;
  /** 上次核验完成 + maxIntervalMs;无上次恒 null。 */
  nextDueAt: string | null;
  /** 拟抓落在未终态维护区间内的 runId,逐件点名。 */
  impactedRunIds: string[];
  /** 治理问题逐件点名(short-notice/overlong/missing-rollback 等)。 */
  issues: string[];
  blockers: string[];
  /** 关着/进行中/逾期/到期/无登记/有治理问题恒 false,不垫放行。 */
  fetchAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceMaintenanceBatchSummary {
  enabled: boolean;
  total: number;
  clearSourceIds: string[];
  activeSourceIds: string[];
  upcomingSourceIds: string[];
  overdueSourceIds: string[];
  dueSourceIds: string[];
  unknownSourceIds: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

function parseTime(value: string, label: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`bad time ${label}: ${value}`);
  return t;
}

function checkConfig(
  config: SourceMaintenanceConfig,
): Required<SourceMaintenanceConfig> {
  const minNoticeMs = config.minNoticeMs ?? DAY;
  const maxDurationMs = config.maxDurationMs ?? 7 * DAY;
  const warnUpcomingMs = config.warnUpcomingMs ?? DAY;
  const maxVerificationDelayMs = config.maxVerificationDelayMs ?? DAY;
  const maxIntervalMs = config.maxIntervalMs ?? 90 * DAY;
  if (!Number.isInteger(minNoticeMs) || minNoticeMs < 0)
    throw new Error('bad minNoticeMs');
  if (!Number.isInteger(maxDurationMs) || maxDurationMs <= 0)
    throw new Error('bad maxDurationMs');
  if (!Number.isInteger(warnUpcomingMs) || warnUpcomingMs < 0)
    throw new Error('bad warnUpcomingMs');
  if (!Number.isInteger(maxVerificationDelayMs) || maxVerificationDelayMs <= 0)
    throw new Error('bad maxVerificationDelayMs');
  if (!Number.isInteger(maxIntervalMs) || maxIntervalMs <= 0)
    throw new Error('bad maxIntervalMs');
  return {
    minNoticeMs,
    maxDurationMs,
    warnUpcomingMs,
    maxVerificationDelayMs,
    maxIntervalMs,
  };
}

interface Window {
  id: string;
  start: number;
  end: number;
}

export function evaluateSourceMaintenance(
  input: SourceMaintenanceInput,
  config: SourceMaintenanceConfig = {},
  enabled = false,
): SourceMaintenanceSummary {
  const cfg = checkConfig(config);
  const now = parseTime(input.now, 'now');
  const issues: string[] = [];
  const seen = new Set<string>();
  const open: Window[] = [];
  let lastVerifiedCompleted: number | null = null;

  for (const m of input.maintenances) {
    if (!m.maintenanceId || seen.has(m.maintenanceId))
      throw new Error(`duplicate maintenanceId: ${m.maintenanceId}`);
    seen.add(m.maintenanceId);
    if (m.sourceId !== input.sourceId)
      throw new Error(`foreign source maintenance: ${m.maintenanceId}`);
    if (!KINDS.includes(m.kind)) throw new Error(`bad kind: ${m.kind}`);
    if (!m.evidenceRef)
      throw new Error(`missing evidenceRef: ${m.maintenanceId}`);
    const start = parseTime(m.scheduledStart, 'scheduledStart');
    const end = parseTime(m.scheduledEnd, 'scheduledEnd');
    const announced = parseTime(m.announcedAt, 'announcedAt');
    if (end <= start)
      throw new Error(`maintenance ends before start: ${m.maintenanceId}`);
    if (announced > now)
      throw new Error(`announced in future: ${m.maintenanceId}`);
    if (m.completedAt != null && m.cancelledAt != null)
      throw new Error(`both completed and cancelled: ${m.maintenanceId}`);
    if (start - announced < cfg.minNoticeMs)
      issues.push(`short-notice:${m.maintenanceId}`);
    if (end - start > cfg.maxDurationMs)
      issues.push(`overlong:${m.maintenanceId}`);
    if (!m.ownerSeat || !m.backupSeat || m.ownerSeat === m.backupSeat)
      issues.push(`owner-backup:${m.maintenanceId}`);
    if (!m.rollbackPlanRef)
      issues.push(`missing-rollback:${m.maintenanceId}`);

    const taskIds = new Set<string>();
    for (const task of m.tasks) {
      if (!task.taskId || taskIds.has(task.taskId))
        throw new Error(`duplicate taskId: ${m.maintenanceId}/${task.taskId}`);
      taskIds.add(task.taskId);
    }
    if (m.tasks.length === 0) issues.push(`no-tasks:${m.maintenanceId}`);

    if (m.cancelledAt != null) {
      const cancelled = parseTime(m.cancelledAt, 'cancelledAt');
      if (cancelled > now)
        throw new Error(`cancelled in future: ${m.maintenanceId}`);
      if (!m.cancelReason || !m.cancelEvidenceRef)
        issues.push(`cancelled-unproven:${m.maintenanceId}`);
      continue;
    }

    if (m.completedAt != null) {
      const completed = parseTime(m.completedAt, 'completedAt');
      if (completed > now)
        throw new Error(`completed in future: ${m.maintenanceId}`);
      if (m.tasks.some((t) => !t.done || !t.evidenceRef))
        issues.push(`incomplete-tasks:${m.maintenanceId}`);
      if (!m.verificationRef || m.verificationAt == null) {
        issues.push(`unverified-completion:${m.maintenanceId}`);
      } else {
        const verified = parseTime(m.verificationAt, 'verificationAt');
        if (verified > now)
          throw new Error(`verification in future: ${m.maintenanceId}`);
        if (verified < completed)
          throw new Error(`verification before completion: ${m.maintenanceId}`);
        if (verified - completed > cfg.maxVerificationDelayMs)
          issues.push(`late-verification:${m.maintenanceId}`);
        if (
          m.tasks.length > 0 &&
          m.tasks.every((t) => t.done && t.evidenceRef) &&
          (lastVerifiedCompleted === null || completed > lastVerifiedCompleted)
        )
          lastVerifiedCompleted = completed;
      }
      continue;
    }

    open.push({ id: m.maintenanceId, start, end });
  }

  const sortedOpen = [...open].sort((x, y) => x.start - y.start || x.end - y.end);
  for (let i = 0; i < sortedOpen.length; i++) {
    for (let j = i + 1; j < sortedOpen.length; j++) {
      if (sortedOpen[j].start < sortedOpen[i].end)
        issues.push(
          `overlapping-maintenance:${sortedOpen[i].id}+${sortedOpen[j].id}`,
        );
    }
  }

  const runIds = new Set<string>();
  const impactedRunIds: string[] = [];
  for (const run of input.plannedRuns ?? []) {
    if (!run.runId || runIds.has(run.runId))
      throw new Error(`duplicate runId: ${run.runId}`);
    runIds.add(run.runId);
    if (!run.evidenceRef) throw new Error(`missing run evidenceRef: ${run.runId}`);
    const at = parseTime(run.plannedAt, 'plannedAt');
    if (open.some((w) => at >= w.start && at < w.end))
      impactedRunIds.push(run.runId);
  }

  const active = sortedOpen.filter((w) => now >= w.start && now < w.end);
  const overdue = sortedOpen.filter((w) => now >= w.end);
  const future = sortedOpen.filter((w) => w.start > now);
  const next = future[0] ?? null;
  const upcoming =
    next && next.start - now <= cfg.warnUpcomingMs ? [next] : [];

  let clearAt: string | null = null;
  if (active.length > 0) {
    let mergedEnd = Math.max(...active.map((w) => w.end));
    let grew = true;
    while (grew) {
      grew = false;
      for (const w of sortedOpen) {
        if (w.start <= mergedEnd && w.end > mergedEnd) {
          mergedEnd = w.end;
          grew = true;
        }
      }
    }
    clearAt = new Date(mergedEnd).toISOString();
  }

  const nextDue =
    lastVerifiedCompleted === null
      ? null
      : lastVerifiedCompleted + cfg.maxIntervalMs;
  const due =
    input.maintenances.length > 0 &&
    (lastVerifiedCompleted === null || (nextDue !== null && now >= nextDue)) &&
    active.length === 0 &&
    overdue.length === 0;

  const state: SourceMaintenanceState =
    input.maintenances.length === 0
      ? 'unknown-no-evidence'
      : active.length > 0
        ? 'active'
        : overdue.length > 0
          ? 'overdue'
          : upcoming.length > 0
            ? 'upcoming'
            : due
              ? 'due'
              : 'clear';

  const blockers: string[] = [];
  if (!enabled) blockers.push('disabled');
  if (state === 'unknown-no-evidence') blockers.push('unknown-no-evidence');
  if (state === 'active') blockers.push('maintenance-active');
  if (state === 'upcoming') blockers.push('maintenance-upcoming');
  if (state === 'overdue') blockers.push('maintenance-overdue');
  if (state === 'due') blockers.push('maintenance-due');
  for (const id of impactedRunIds) blockers.push(`planned-run-impacted:${id}`);
  for (const issue of issues) blockers.push(issue);

  const fetchAllowed =
    enabled &&
    (state === 'clear' || state === 'upcoming') &&
    issues.length === 0;
  const passed = fetchAllowed && state === 'clear' && impactedRunIds.length === 0;

  return {
    enabled,
    sourceId: input.sourceId,
    state,
    activeMaintenanceIds: active.map((w) => w.id),
    upcomingMaintenanceIds: upcoming.map((w) => w.id),
    overdueMaintenanceIds: overdue.map((w) => w.id),
    nextMaintenanceStartsAt: next ? new Date(next.start).toISOString() : null,
    clearAt,
    lastVerifiedCompletedAt:
      lastVerifiedCompleted === null
        ? null
        : new Date(lastVerifiedCompleted).toISOString(),
    nextDueAt: nextDue === null ? null : new Date(nextDue).toISOString(),
    impactedRunIds,
    issues,
    blockers,
    fetchAllowed,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceMaintenanceFetchAllowed(
  s: SourceMaintenanceSummary,
): void {
  if (!s.fetchAllowed)
    throw new Error(`source maintenance fail-closed: ${s.blockers.join(',')}`);
}

export function summarizeSourceMaintenances(
  inputs: SourceMaintenanceInput[],
  config: SourceMaintenanceConfig = {},
  enabled = false,
): SourceMaintenanceBatchSummary {
  const summaries = inputs.map((i) => evaluateSourceMaintenance(i, config, enabled));
  const by = (state: SourceMaintenanceState) =>
    summaries.filter((s) => s.state === state).map((s) => s.sourceId);
  return {
    enabled,
    total: summaries.length,
    clearSourceIds: by('clear'),
    activeSourceIds: by('active'),
    upcomingSourceIds: by('upcoming'),
    overdueSourceIds: by('overdue'),
    dueSourceIds: by('due'),
    unknownSourceIds: by('unknown-no-evidence'),
    passed: enabled && summaries.length > 0 && summaries.every((s) => s.passed),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
