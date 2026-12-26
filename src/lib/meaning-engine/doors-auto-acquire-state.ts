// 数据源自动化获取状态口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收 · liudi-new-s5w180-1225)
//
// 与过渡片(transition)/队列健康片(queue-health)/观察片(observation)的分工:
// 过渡管一轮每一步许从哪推到哪,队列健康管积压与停摆总判,观察管修后观察期;
// 本片管每个源「当前状态」这张快照本身可不可信——状态词表、版本新旧、
// 观测新鲜度、终态完整性、问题态有没有下一步。状态看着正常≠自动化真在跑:
// - 状态词表写死不自创:idle/queued/running/waiting-legal-gate/
//   waiting-deviation-review/paused/degraded/disconnected/failed/
//   quarantined/completed/retired/unknown。unknown 是明标看不清,不是
//   健康状态,恒挡 passed,不拿未知垫正常;词表外状态直接抛。
// - 版本只进不退防旧盖新:每源快照带 stateVersion,新快照版本须严格大于
//   现有版本、观测时刻不得早于现有观测,旧快照/同版本重放覆盖一律抛,
//   不许迟到旧账把新状态盖回去(与栅栏片管下游写入高水位分工,本片管
//   状态账本身)。
// - 终态不复活:completed/retired 后再来任何新状态一律抛,重开走另账;
//   completed 须目录卡读回+偏差验收证据且批准人不得是责任席,retired
//   须指挥官批准证据,缺件逐源点名 incomplete,不拿状态名冒充闭环。
// - 问题态须有下一步:degraded/disconnected/failed/quarantined/unknown
//   须 blockerReason+nextAction+nextActionOwner 三齐,paused 须
//   pauseReason+resumeCondition,缺件逐源点名;问题态本身恒挡 passed,
//   不自动恢复、不自动放行。
// - 新鲜度分开判:观测时刻在未来逐源点名 futureObservations 不采信;
//   观测年龄超 maxObservationAgeMinutes(可配,默认 60 只是口径起点)
//   逐源点名 staleObservations,旧状态不冒充当前状态;running 须
//   runId+lastProgressAt,静默超 maxRunningSilenceMinutes(可配,默认
//   120 只是口径起点)点名 stalledRunning;waiting-* 须 nextExpectedAt,
//   过期未动点名 overdueWaiting。阈值全可配,不写死冒充现役真值。
// - 覆盖对账:调用方注入应有源清单,未登记者逐项点名 uncovered,分母
//   未注入/为零覆盖率恒 null 不垫数;空账恒不通过。
// - 默认关 fail-closed:enabled 默认 false,关着写入快照直接抛,汇总只读
//   出数但 passed 恒 false,断言恒抛。本片纯内存口径模型,不真跑、不真抓、
//   不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   completed 只是本账内状态名,≠已送达≠闭环≠验收;220/221/222 为指挥官
//   报数,本席未独立核验,不进状态判定。

export type AutoAcquireStateKind =
  | 'idle' | 'queued' | 'running'
  | 'waiting-legal-gate' | 'waiting-deviation-review'
  | 'paused' | 'degraded' | 'disconnected' | 'failed' | 'quarantined'
  | 'completed' | 'retired' | 'unknown';

export const AUTO_ACQUIRE_STATE_KINDS: readonly AutoAcquireStateKind[] = [
  'idle', 'queued', 'running',
  'waiting-legal-gate', 'waiting-deviation-review',
  'paused', 'degraded', 'disconnected', 'failed', 'quarantined',
  'completed', 'retired', 'unknown',
];

export type AutoAcquireStateCategory =
  | 'active' | 'waiting' | 'paused' | 'problem' | 'terminal' | 'unknown';

export const AUTO_ACQUIRE_STATE_CATEGORY: Readonly<
  Record<AutoAcquireStateKind, AutoAcquireStateCategory>
> = {
  idle: 'active',
  queued: 'active',
  running: 'active',
  'waiting-legal-gate': 'waiting',
  'waiting-deviation-review': 'waiting',
  paused: 'paused',
  degraded: 'problem',
  disconnected: 'problem',
  failed: 'problem',
  quarantined: 'problem',
  completed: 'terminal',
  retired: 'terminal',
  unknown: 'unknown',
};

const PROBLEM_STATES: ReadonlySet<AutoAcquireStateKind> = new Set([
  'degraded', 'disconnected', 'failed', 'quarantined', 'unknown',
]);
const WAITING_STATES: ReadonlySet<AutoAcquireStateKind> = new Set([
  'waiting-legal-gate', 'waiting-deviation-review',
]);
const TERMINAL_STATES: ReadonlySet<AutoAcquireStateKind> = new Set([
  'completed', 'retired',
]);

export interface AutoAcquireStateSnapshotInput {
  sourceId: string;
  state: AutoAcquireStateKind;
  /** 每源状态版本,正整数,只进不退。 */
  stateVersion: number;
  /** 进入当前状态时刻,不得晚于 observedAt。 */
  sinceAt: string;
  /** 本次观测时刻。 */
  observedAt: string;
  owner: string;
  evidenceRef: string;
  /** running 必填(完整性判读):当前轮次。 */
  runId?: string | null;
  /** running 必填(完整性判读):最近进展时刻。 */
  lastProgressAt?: string | null;
  /** waiting-* 必填(完整性判读):预期下一步时刻。 */
  nextExpectedAt?: string | null;
  /** 问题态必填(完整性判读):卡因/下一步/下一步责任席。 */
  blockerReason?: string | null;
  nextAction?: string | null;
  nextActionOwner?: string | null;
  /** paused 必填(完整性判读):暂停理由/恢复条件。 */
  pauseReason?: string | null;
  resumeCondition?: string | null;
  /** completed 必填(完整性判读):目录卡读回+偏差验收证据。 */
  catalogReadbackEvidenceRef?: string | null;
  deviationEvidenceRef?: string | null;
  /** completed 批准人不得是 owner;retired 只认 commander。 */
  approver?: string | null;
  approveEvidenceRef?: string | null;
}

export interface AutoAcquireStateOptions {
  enabled?: boolean;
  /** 观测年龄上限分钟(可配,默认 60 只是口径起点)。 */
  maxObservationAgeMinutes?: number;
  /** running 静默上限分钟(可配,默认 120 只是口径起点)。 */
  maxRunningSilenceMinutes?: number;
}

export interface AutoAcquireStateSummary {
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  sourceCount: number;
  snapshotCount: number;
  byState: Record<AutoAcquireStateKind, number>;
  byCategory: Record<AutoAcquireStateCategory, number>;
  /** 问题态逐源点名(含 unknown),恒挡 passed。 */
  problemSources: string[];
  unknownSources: string[];
  /** 状态完整性缺件逐源点名(缺证据/缺下一步/缺批准等)。 */
  incomplete: string[];
  staleObservations: string[];
  futureObservations: string[];
  overdueWaiting: string[];
  stalledRunning: string[];
  uncovered: string[];
  coverageRate: number | null;
  passed: boolean;
  blockers: string[];
}

interface SourceState {
  snapshot: AutoAcquireStateSnapshotInput;
  observedMs: number;
  snapshots: number;
}

function reqText(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`auto-acquire-state: ${field} 必填`);
  }
  return value;
}

function hasText(value: unknown): boolean {
  return typeof value === 'string' && value.trim() !== '';
}

function parseMs(value: string, field: string): number {
  const ms = Date.parse(reqText(value, field));
  if (!Number.isFinite(ms)) throw new Error(`auto-acquire-state: ${field} 不是合法时刻`);
  return ms;
}

function optMs(value: string | null | undefined, field: string): number | null {
  if (value == null) return null;
  return parseMs(value, field);
}

function isStateKind(value: unknown): value is AutoAcquireStateKind {
  return typeof value === 'string'
    && (AUTO_ACQUIRE_STATE_KINDS as readonly string[]).includes(value);
}

export class AutoAcquireStateLedger {
  private readonly enabled: boolean;
  private readonly maxObservationAgeMs: number;
  private readonly maxRunningSilenceMs: number;
  private readonly sources = new Map<string, SourceState>();

  constructor(options: AutoAcquireStateOptions = {}) {
    this.enabled = options.enabled === true;
    const maxAge = options.maxObservationAgeMinutes ?? 60;
    if (!Number.isFinite(maxAge) || maxAge <= 0) {
      throw new Error('auto-acquire-state: maxObservationAgeMinutes 须为正数');
    }
    this.maxObservationAgeMs = maxAge * 60_000;
    const maxSilence = options.maxRunningSilenceMinutes ?? 120;
    if (!Number.isFinite(maxSilence) || maxSilence <= 0) {
      throw new Error('auto-acquire-state: maxRunningSilenceMinutes 须为正数');
    }
    this.maxRunningSilenceMs = maxSilence * 60_000;
  }

  private assertEnabled(action: string): void {
    if (!this.enabled) {
      throw new Error(`auto-acquire-state: 默认关,${action} 不执行(fail-closed)`);
    }
  }

  apply(input: AutoAcquireStateSnapshotInput): AutoAcquireStateSnapshotInput {
    this.assertEnabled('写入状态快照');
    const sourceId = reqText(input?.sourceId, 'sourceId');
    if (!isStateKind(input.state)) {
      throw new Error(`auto-acquire-state: state 状态外不自创: ${String(input.state)}`);
    }
    if (!Number.isInteger(input.stateVersion) || input.stateVersion < 1) {
      throw new Error('auto-acquire-state: stateVersion 须为正整数');
    }
    reqText(input.owner, 'owner');
    reqText(input.evidenceRef, 'evidenceRef');
    const sinceMs = parseMs(input.sinceAt, 'sinceAt');
    const observedMs = parseMs(input.observedAt, 'observedAt');
    if (sinceMs > observedMs) {
      throw new Error(`auto-acquire-state: 源 ${sourceId} sinceAt 晚于 observedAt,状态时点不纯净`);
    }
    const lastProgressMs = optMs(input.lastProgressAt, 'lastProgressAt');
    if (lastProgressMs != null && lastProgressMs > observedMs) {
      throw new Error(`auto-acquire-state: 源 ${sourceId} lastProgressAt 晚于观测时刻,不采信`);
    }
    optMs(input.nextExpectedAt, 'nextExpectedAt');

    const existing = this.sources.get(sourceId);
    if (existing) {
      if (TERMINAL_STATES.has(existing.snapshot.state)) {
        throw new Error(
          `auto-acquire-state: 源 ${sourceId} 已终态 ${existing.snapshot.state},不复活,重开走另账`,
        );
      }
      if (input.stateVersion <= existing.snapshot.stateVersion) {
        throw new Error(
          `auto-acquire-state: 源 ${sourceId} 版本 ${input.stateVersion} 不大于现有 ${existing.snapshot.stateVersion},旧快照不盖新状态`,
        );
      }
      if (observedMs < existing.observedMs) {
        throw new Error(`auto-acquire-state: 源 ${sourceId} 观测时刻倒退,迟到旧账不采信`);
      }
    }
    const stored: AutoAcquireStateSnapshotInput = { ...input };
    this.sources.set(sourceId, {
      snapshot: stored,
      observedMs,
      snapshots: (existing?.snapshots ?? 0) + 1,
    });
    return { ...stored };
  }

  stateOf(sourceId: string): AutoAcquireStateKind {
    const entry = this.sources.get(sourceId);
    if (!entry) throw new Error(`auto-acquire-state: 源 ${sourceId} 未登记`);
    return entry.snapshot.state;
  }

  snapshotOf(sourceId: string): AutoAcquireStateSnapshotInput {
    const entry = this.sources.get(sourceId);
    if (!entry) throw new Error(`auto-acquire-state: 源 ${sourceId} 未登记`);
    return { ...entry.snapshot };
  }

  /** 完整性缺件判读:缺件不抛、逐源点名,状态照记但恒不通过。 */
  private incompletenessReasons(s: AutoAcquireStateSnapshotInput): string[] {
    const reasons: string[] = [];
    if (s.state === 'running') {
      if (!hasText(s.runId)) reasons.push('running 缺 runId');
      if (!hasText(s.lastProgressAt)) reasons.push('running 缺 lastProgressAt');
    }
    if (WAITING_STATES.has(s.state) && !hasText(s.nextExpectedAt)) {
      reasons.push(`${s.state} 缺 nextExpectedAt`);
    }
    if (PROBLEM_STATES.has(s.state)) {
      if (!hasText(s.blockerReason)) reasons.push(`${s.state} 缺 blockerReason`);
      if (!hasText(s.nextAction)) reasons.push(`${s.state} 缺 nextAction`);
      if (!hasText(s.nextActionOwner)) reasons.push(`${s.state} 缺 nextActionOwner`);
    }
    if (s.state === 'paused') {
      if (!hasText(s.pauseReason)) reasons.push('paused 缺 pauseReason');
      if (!hasText(s.resumeCondition)) reasons.push('paused 缺 resumeCondition');
    }
    if (s.state === 'completed') {
      if (!hasText(s.catalogReadbackEvidenceRef)) reasons.push('completed 缺目录卡读回证据');
      if (!hasText(s.deviationEvidenceRef)) reasons.push('completed 缺偏差验收证据');
      if (!hasText(s.approver)) reasons.push('completed 缺批准人');
      else if (s.approver === s.owner) reasons.push('completed 批准人是责任席,自批不采信');
      if (!hasText(s.approveEvidenceRef)) reasons.push('completed 缺批准证据');
    }
    if (s.state === 'retired') {
      if (s.approver !== 'commander') reasons.push('retired 非指挥官批准不采信');
      if (!hasText(s.approveEvidenceRef)) reasons.push('retired 缺批准证据');
    }
    return reasons;
  }

  summary(now: string, expectedSourceIds?: readonly string[] | null): AutoAcquireStateSummary {
    const nowMs = parseMs(now, 'now');
    const byState = Object.fromEntries(
      AUTO_ACQUIRE_STATE_KINDS.map((s) => [s, 0]),
    ) as Record<AutoAcquireStateKind, number>;
    const byCategory: Record<AutoAcquireStateCategory, number> = {
      active: 0, waiting: 0, paused: 0, problem: 0, terminal: 0, unknown: 0,
    };
    const problemSources: string[] = [];
    const unknownSources: string[] = [];
    const incomplete: string[] = [];
    const staleObservations: string[] = [];
    const futureObservations: string[] = [];
    const overdueWaiting: string[] = [];
    const stalledRunning: string[] = [];
    let snapshotCount = 0;

    for (const [sourceId, entry] of this.sources) {
      const s = entry.snapshot;
      byState[s.state] += 1;
      byCategory[AUTO_ACQUIRE_STATE_CATEGORY[s.state]] += 1;
      snapshotCount += entry.snapshots;
      if (PROBLEM_STATES.has(s.state)) problemSources.push(sourceId);
      if (s.state === 'unknown') unknownSources.push(sourceId);
      if (this.incompletenessReasons(s).length > 0) incomplete.push(sourceId);
      if (entry.observedMs > nowMs) futureObservations.push(sourceId);
      else if (nowMs - entry.observedMs > this.maxObservationAgeMs) {
        staleObservations.push(sourceId);
      }
      if (WAITING_STATES.has(s.state) && hasText(s.nextExpectedAt)) {
        if (parseMs(s.nextExpectedAt as string, 'nextExpectedAt') < nowMs) {
          overdueWaiting.push(sourceId);
        }
      }
      if (s.state === 'running' && hasText(s.lastProgressAt)) {
        const progressMs = parseMs(s.lastProgressAt as string, 'lastProgressAt');
        if (nowMs - progressMs > this.maxRunningSilenceMs) stalledRunning.push(sourceId);
      }
    }
    for (const list of [
      problemSources, unknownSources, incomplete, staleObservations,
      futureObservations, overdueWaiting, stalledRunning,
    ]) list.sort();

    let uncovered: string[] = [];
    let coverageRate: number | null = null;
    if (expectedSourceIds != null && expectedSourceIds.length > 0) {
      const expected = [...new Set(expectedSourceIds.map((id) => reqText(id, 'expectedSourceIds[]')))];
      uncovered = expected.filter((id) => !this.sources.has(id)).sort();
      coverageRate = (expected.length - uncovered.length) / expected.length;
    }

    const blockers: string[] = [];
    if (!this.enabled) blockers.push('默认关(fail-closed)');
    if (this.sources.size === 0) blockers.push('空账恒不通过');
    if (problemSources.length > 0) blockers.push(`问题态未处置: ${problemSources.join(',')}`);
    if (incomplete.length > 0) blockers.push(`状态完整性缺件: ${incomplete.join(',')}`);
    if (staleObservations.length > 0) blockers.push(`观测过期不冒充当前: ${staleObservations.join(',')}`);
    if (futureObservations.length > 0) blockers.push(`未来观测不采信: ${futureObservations.join(',')}`);
    if (overdueWaiting.length > 0) blockers.push(`等待过期未动: ${overdueWaiting.join(',')}`);
    if (stalledRunning.length > 0) blockers.push(`running 静默超上限: ${stalledRunning.join(',')}`);
    if (uncovered.length > 0) blockers.push(`应有源未登记: ${uncovered.join(',')}`);

    return {
      enabled: this.enabled,
      delivered: false,
      accepted: false,
      price: null,
      chainClosed: false,
      sourceCount: this.sources.size,
      snapshotCount,
      byState,
      byCategory,
      problemSources,
      unknownSources,
      incomplete,
      staleObservations,
      futureObservations,
      overdueWaiting,
      stalledRunning,
      uncovered,
      coverageRate,
      passed: blockers.length === 0,
      blockers,
    };
  }

  assertPassed(now: string, expectedSourceIds?: readonly string[] | null): AutoAcquireStateSummary {
    const s = this.summary(now, expectedSourceIds);
    if (!s.passed) {
      throw new Error(`auto-acquire-state: 不通过: ${s.blockers.join('; ')}`);
    }
    return s;
  }
}
