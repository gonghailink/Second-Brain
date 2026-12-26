// 意义引擎源黑窗口径 · 真接线新功能片 (liudi-new-s2w102-1225, 2026-12-25)
//
// 管"源方禁抓黑窗本身登记得对不对、现在挡不挡、拟抓会不会撞上":
// 与窗口分工——窗口管开放时段与黑窗覆盖的当下判读,本片管黑窗
// 台账的治理(种类/公告提前量/延期/提前解除/重叠合并/拟抓撞窗);
// 与调度分工——调度管下一轮到期与欠账,本片只答黑窗挡不挡。
// - 种类五类分账:maintenance/holiday 为计划类,须够公告提前量
//   (announcedAt 到 startsAt 不足 minNoticeMs 逐件点名
//   short-notice);incident/source-ban/legal-hold 为突发/强制类,
//   公告晚于开始不算短公告,但证据照样必填。种类外直接抛,
//   不自创类;超长黑窗(时长超 maxDurationMs)逐件点名 overlong,
//   不拿一纸公告无限期封源。
// - 延期只延不缩、须证据:extendedFromEndsAt 在场须早于现
//   endsAt 且不早于 startsAt,缩短/倒置直接抛;延期无证据逐件
//   点名 extension-unproven——但 fail-closed,现 endsAt 照样
//   算挡,不拿证据缺口当放行口子。
// - 提前解除须证据:liftedAt 在场且带 liftEvidenceRef 才采信,
//   有效终点提前到 liftedAt;无证据解除逐件点名
//   lift-unproven 且不采信,黑窗照挡到 endsAt——口头说解了
//   不算解。liftedAt 早于 startsAt 或晚于 endsAt 直接抛。
// - 重叠/相接合并算净空时刻:当前生效黑窗与紧接重叠/相接的
//   后续黑窗链式合并,clearAt 报整段净空时刻,不拿第一扇的
//   终点冒充能抓(下一扇还挡着)。恰到 startsAt 算挡、恰到
//   有效终点算净空,左闭右开。
// - 拟抓撞窗逐件点名:plannedRuns 落在任一黑窗有效区间内逐件
//   列 impactedRunIds 并挡 passed,不静默顺延;拟抓须证据、
//   runId 重复直接抛。临近黑窗(nextBlackoutStartsAt 在
//   warnUpcomingMs 内)明标 upcoming,还能抓但不算 passed。
// - 证据必填防双计:每扇黑窗须 id+sourceId+evidenceRef+
//   announcedAt,id 重复/异源混入/起止倒置/公告在未来直接抛。
//   无黑窗登记恒 unknown-no-evidence 不通过——没登记≠没有黑窗。
// - 参数全可配不写死:默认值只是口径起点不冒充定版数值;
//   坏提前量/坏时长上限/坏预警带直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   (生效/临近/净空/撞窗照常点名)但 fetchAllowed 恒 false、
//   passed 恒 false、断言恒抛,不垫放行。
// - 本片只判读黑窗不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进黑窗账
//   冒充实测。

export type SourceBlackoutKind =
  | 'maintenance'
  | 'holiday'
  | 'incident'
  | 'source-ban'
  | 'legal-hold';

const KINDS: SourceBlackoutKind[] = [
  'maintenance',
  'holiday',
  'incident',
  'source-ban',
  'legal-hold',
];
const PLANNED_KINDS: SourceBlackoutKind[] = ['maintenance', 'holiday'];

export interface SourceBlackoutRecord {
  blackoutId: string;
  sourceId: string;
  kind: SourceBlackoutKind;
  startsAt: string;
  endsAt: string;
  /** 公告/登记时刻;计划类须够提前量,突发类可晚于开始。 */
  announcedAt: string;
  evidenceRef: string;
  /** 提前解除时刻;须带 liftEvidenceRef 才采信。 */
  liftedAt?: string | null;
  liftEvidenceRef?: string | null;
  /** 延期前的原终点;在场即声明延期过,须早于现 endsAt。 */
  extendedFromEndsAt?: string | null;
  extensionEvidenceRef?: string | null;
}

export interface SourcePlannedRun {
  runId: string;
  plannedAt: string;
  evidenceRef: string;
}

export interface SourceBlackoutInput {
  sourceId: string;
  blackouts: SourceBlackoutRecord[];
  plannedRuns?: SourcePlannedRun[];
  now: string;
}

export interface SourceBlackoutConfig {
  /** 计划类公告提前量下限,可配非负整数;默认 24 小时只是口径起点。 */
  minNoticeMs?: number;
  /** 单扇黑窗时长上限,可配正整数;默认 30 天只是口径起点。 */
  maxDurationMs?: number;
  /** 下一黑窗在此带内标 upcoming,可配非负整数;默认 24 小时只是口径起点。 */
  warnUpcomingMs?: number;
}

export type SourceBlackoutState =
  | 'clear'
  | 'active'
  | 'upcoming'
  | 'unknown-no-evidence';

export interface SourceBlackoutSummary {
  enabled: boolean;
  sourceId: string;
  state: SourceBlackoutState;
  activeBlackoutIds: string[];
  upcomingBlackoutIds: string[];
  /** 下一扇未生效黑窗开始时刻;无恒 null 不编造。 */
  nextBlackoutStartsAt: string | null;
  /** 当前生效段链式合并后的净空时刻;无生效黑窗恒 null。 */
  clearAt: string | null;
  /** 拟抓落在黑窗有效区间内的 runId,逐件点名。 */
  impactedRunIds: string[];
  /** 台账治理问题逐件点名(short-notice/overlong/lift-unproven/extension-unproven)。 */
  issues: string[];
  blockers: string[];
  /** 关着/生效中/无登记/有治理问题恒 false,不垫放行。 */
  fetchAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceBlackoutBatchSummary {
  enabled: boolean;
  total: number;
  clearSourceIds: string[];
  activeSourceIds: string[];
  upcomingSourceIds: string[];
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

function checkConfig(config: SourceBlackoutConfig): Required<SourceBlackoutConfig> {
  const minNoticeMs = config.minNoticeMs ?? DAY;
  const maxDurationMs = config.maxDurationMs ?? 30 * DAY;
  const warnUpcomingMs = config.warnUpcomingMs ?? DAY;
  if (!Number.isInteger(minNoticeMs) || minNoticeMs < 0)
    throw new Error('bad minNoticeMs');
  if (!Number.isInteger(maxDurationMs) || maxDurationMs <= 0)
    throw new Error('bad maxDurationMs');
  if (!Number.isInteger(warnUpcomingMs) || warnUpcomingMs < 0)
    throw new Error('bad warnUpcomingMs');
  return { minNoticeMs, maxDurationMs, warnUpcomingMs };
}

interface Effective {
  id: string;
  start: number;
  end: number;
}

export function evaluateSourceBlackout(
  input: SourceBlackoutInput,
  config: SourceBlackoutConfig = {},
  enabled = false,
): SourceBlackoutSummary {
  const cfg = checkConfig(config);
  const now = parseTime(input.now, 'now');
  const issues: string[] = [];
  const seen = new Set<string>();
  const effective: Effective[] = [];

  for (const b of input.blackouts) {
    if (!b.blackoutId || seen.has(b.blackoutId))
      throw new Error(`duplicate blackoutId: ${b.blackoutId}`);
    seen.add(b.blackoutId);
    if (b.sourceId !== input.sourceId)
      throw new Error(`foreign source blackout: ${b.blackoutId}`);
    if (!KINDS.includes(b.kind)) throw new Error(`bad kind: ${b.kind}`);
    if (!b.evidenceRef) throw new Error(`missing evidenceRef: ${b.blackoutId}`);
    const start = parseTime(b.startsAt, 'startsAt');
    const end = parseTime(b.endsAt, 'endsAt');
    const announced = parseTime(b.announcedAt, 'announcedAt');
    if (end <= start) throw new Error(`blackout ends before start: ${b.blackoutId}`);
    if (announced > now) throw new Error(`announced in future: ${b.blackoutId}`);
    if (PLANNED_KINDS.includes(b.kind) && start - announced < cfg.minNoticeMs)
      issues.push(`short-notice:${b.blackoutId}`);
    if (end - start > cfg.maxDurationMs) issues.push(`overlong:${b.blackoutId}`);

    if (b.extendedFromEndsAt != null) {
      const from = parseTime(b.extendedFromEndsAt, 'extendedFromEndsAt');
      if (from < start || from >= end)
        throw new Error(`extension does not extend: ${b.blackoutId}`);
      if (!b.extensionEvidenceRef) issues.push(`extension-unproven:${b.blackoutId}`);
    }

    let effEnd = end;
    if (b.liftedAt != null) {
      const lifted = parseTime(b.liftedAt, 'liftedAt');
      if (lifted < start || lifted > end)
        throw new Error(`liftedAt outside blackout: ${b.blackoutId}`);
      if (b.liftEvidenceRef) effEnd = lifted;
      else issues.push(`lift-unproven:${b.blackoutId}`);
    }
    effective.push({ id: b.blackoutId, start, end: effEnd });
  }

  const runIds = new Set<string>();
  const impactedRunIds: string[] = [];
  for (const run of input.plannedRuns ?? []) {
    if (!run.runId || runIds.has(run.runId))
      throw new Error(`duplicate runId: ${run.runId}`);
    runIds.add(run.runId);
    if (!run.evidenceRef) throw new Error(`missing run evidenceRef: ${run.runId}`);
    const at = parseTime(run.plannedAt, 'plannedAt');
    if (effective.some((e) => at >= e.start && at < e.end))
      impactedRunIds.push(run.runId);
  }

  const sorted = [...effective].sort((x, y) => x.start - y.start || x.end - y.end);
  const active = sorted.filter((e) => now >= e.start && now < e.end);
  const future = sorted.filter((e) => e.start > now);
  const next = future[0] ?? null;
  const upcoming =
    next && next.start - now <= cfg.warnUpcomingMs ? [next] : [];

  let clearAt: string | null = null;
  if (active.length > 0) {
    let mergedEnd = Math.max(...active.map((e) => e.end));
    for (const e of sorted) {
      if (e.start <= mergedEnd && e.end > mergedEnd) mergedEnd = e.end;
    }
    // 链式再扫一遍:合并后新终点可能再接上更远的扇。
    let grew = true;
    while (grew) {
      grew = false;
      for (const e of sorted) {
        if (e.start <= mergedEnd && e.end > mergedEnd) {
          mergedEnd = e.end;
          grew = true;
        }
      }
    }
    clearAt = new Date(mergedEnd).toISOString();
  }

  const state: SourceBlackoutState =
    input.blackouts.length === 0
      ? 'unknown-no-evidence'
      : active.length > 0
        ? 'active'
        : upcoming.length > 0
          ? 'upcoming'
          : 'clear';

  const blockers: string[] = [];
  if (!enabled) blockers.push('disabled');
  if (state === 'unknown-no-evidence') blockers.push('unknown-no-evidence');
  if (state === 'active') blockers.push('blackout-active');
  if (state === 'upcoming') blockers.push('blackout-upcoming');
  for (const id of impactedRunIds) blockers.push(`planned-run-impacted:${id}`);
  for (const issue of issues) blockers.push(issue);

  const fetchAllowed =
    enabled && state !== 'active' && state !== 'unknown-no-evidence' && issues.length === 0;
  const passed = fetchAllowed && state === 'clear' && impactedRunIds.length === 0;

  return {
    enabled,
    sourceId: input.sourceId,
    state,
    activeBlackoutIds: active.map((e) => e.id),
    upcomingBlackoutIds: upcoming.map((e) => e.id),
    nextBlackoutStartsAt: next ? new Date(next.start).toISOString() : null,
    clearAt,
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

export function assertSourceBlackoutFetchAllowed(s: SourceBlackoutSummary): void {
  if (!s.fetchAllowed)
    throw new Error(`source blackout fail-closed: ${s.blockers.join(',')}`);
}

export function summarizeSourceBlackouts(
  inputs: SourceBlackoutInput[],
  config: SourceBlackoutConfig = {},
  enabled = false,
): SourceBlackoutBatchSummary {
  const summaries = inputs.map((i) => evaluateSourceBlackout(i, config, enabled));
  const by = (state: SourceBlackoutState) =>
    summaries.filter((s) => s.state === state).map((s) => s.sourceId);
  return {
    enabled,
    total: summaries.length,
    clearSourceIds: by('clear'),
    activeSourceIds: by('active'),
    upcomingSourceIds: by('upcoming'),
    unknownSourceIds: by('unknown-no-evidence'),
    passed:
      enabled && summaries.length > 0 && summaries.every((s) => s.passed),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
