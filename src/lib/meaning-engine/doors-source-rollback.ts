// 意义引擎源回滚口径 · 真接线新功能片 (liudi-new-s2w106-1225, 2026-12-25)
//
// 管"源版本回滚登记得对不对、批没批、快照对不对版、回滚期间
// 抓到的数据怎么处置、回没回成、验没验过、会不会反复横跳":
// 与升级分工——升级管版本跃迁本身(升上去),本片管降下来这一段
// (触发原因/目标版本/恢复点/数据处置/冷却防横跳);与维护分工——
// 维护管维护作业的回滚预案,本片管真回滚案本身的治理账;
// 与黑窗分工——黑窗管禁抓时段净空,本片只答回滚挡不挡、
// 回滚账闭不闭合。
// - 版本只认语义版本 x.y.z:fromVersion/toVersion/currentVersion
//   坏形直接抛;toVersion 须严格小于 fromVersion,升版/原地
//   "回滚"直接抛不猜——升版走升级另账,不冒充回滚。
// - 触发六类分账:regression/data-corruption/security/
//   compatibility/performance/legal,种类外直接抛;
//   unknown 不是合法触发——原因没查清不许回滚掩盖问题,
//   登记 unknown 直接抛,先查根因另账。
// - 批准门:security/legal/data-corruption 三类须 approvalRef,
//   缺失逐件点名 rollback-unapproved;主版本降级(反向破坏性)
//   须 compatibilityRef + reverseMigrationRef 双齐,缺一逐件
//   点名 missing-compatibility/missing-reverse-migration——
//   降回去同样是破坏性变更,不许裸降。
// - 恢复点对版:snapshotRef 必填,缺失点名 missing-snapshot;
//   snapshotVersion 在场须等于 toVersion,对不上点名
//   snapshot-version-mismatch——拿别的版本的快照恢复不算数;
//   snapshotAt 在场须不晚于 scheduledStart,晚于直接抛。
// - 数据处置必填:dataDisposition 只认 discard/quarantine/
//   reprocess/keep-verified,缺失点名 missing-data-disposition,
//   种类外直接抛;discard(丢弃回滚窗数据)须 approvalRef,
//   无批准点名 discard-unapproved,不许悄悄丢数据。
// - 责任双席 ownerSeat/backupSeat 双齐且不得同席,缺席/同席
//   点名 owner-backup;防重演 preventionRef 必填,缺失点名
//   missing-prevention——只回滚不堵根因不算闭环。计划类须够
//   公告提前量,不足点名 short-notice;emergency=true 紧急
//   回滚免提前量但须 approvalRef+reason 双齐,缺一逐件点名
//   emergency-unapproved/emergency-unreasoned,不借紧急绕门。
//   计划时长超上限点名 overlong,不无限期占源。
// - 目标版本寿终:toVersionEolAt 在场且 scheduledStart 已到/
//   已过寿终,点名 target-eol——回滚到已寿终版本不许。
// - 完成须核验:completedAt 须带 verificationRef+verificationAt,
//   缺一逐件点名 unverified-completion;核验早于完成直接抛,
//   核验迟于完成超上限逐件点名 late-verification。未核验的
//   完成不进回滚链、不算当前版本依据。
// - 失败须留痕:failedAt 须带 failureReason+failureEvidenceRef,
//   缺一逐件点名 rollback-failure-unproven;失败未终局的源
//   状态判 failed 挡抓取——回滚失败版本不明不许继续抓,
//   须新一单回滚/升级在失败之后完成核验才解 failed 判读。
// - 取消须留痕:cancelledAt 须带 cancelReason+
//   cancelEvidenceRef,缺一逐件点名 cancelled-unproven;取消的
//   回滚不进链、不挡抓取,但留痕缺口照样挡 passed。完成与
//   失败/取消同时在场直接抛,不猜终态。
// - 回滚链连续:已核验完成的回滚按完成时刻排链,后一笔
//   fromVersion 须等于前一笔 toVersion,断链逐件点名
//   rollback-chain-gap;当前版本 currentVersion 须等于链尾
//   toVersion(无已完成时须等于首笔未终态 fromVersion),
//   对不上点名 version-drift——账上版本与实跑不一致不许 passed。
// - 防反复横跳:冷却期内(completedAt 起 cooldownMs 内)有新的
//   未终态回滚排期,逐件点名 rollback-in-cooldown;窗口内
//   (flapWindowMs)已核验完成回滚达 flapThreshold 笔,点名
//   rollback-flapping——升上去降下来反复横跳须指挥官复核,
//   passed 恒 false,不逐件当个案放行。
// - 状态判读:进行中(active,左闭右开)/临近(upcoming,下一
//   回滚在 warnUpcomingMs 内)/逾期未完成(overdue,计划终点
//   已过且未终态)/失败未解(failed)/净空(clear)/无登记
//   (unknown-no-evidence,没登记≠不用回滚)。重叠的未终态
//   回滚逐对点名 overlapping-rollback;进行中段链式合并报
//   clearAt,不拿第一单终点冒充净空。恰到 scheduledStart
//   算进行中、恰到 scheduledEnd 未完成算逾期。
// - 拟抓撞回滚逐件点名:plannedRuns 落在未终态回滚计划区间
//   内逐件列 impactedRunIds 并挡 passed,不静默顺延;拟抓须
//   证据、runId 重复直接抛。
// - 证据必填防双计:每单须 rollbackId+sourceId+evidenceRef+
//   announcedAt,id 重复/异源混入/起止倒置/公告在未来/完成
//   或核验或失败或取消时刻在未来直接抛。
// - 参数全可配不写死:默认值只是口径起点不冒充定版数值;
//   坏提前量/坏时长上限/坏预警带/坏核验时限/坏冷却期/
//   坏横跳窗/坏横跳阈值直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   (状态/回滚链/横跳/撞回滚照常点名)但 fetchAllowed 恒
//   false、passed 恒 false、断言恒抛,不垫放行。
// - 本片只判读回滚不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进回滚账
//   冒充实测。

export type SourceRollbackTrigger =
  | 'regression'
  | 'data-corruption'
  | 'security'
  | 'compatibility'
  | 'performance'
  | 'legal';

export type SourceRollbackDataDisposition =
  | 'discard'
  | 'quarantine'
  | 'reprocess'
  | 'keep-verified';

export interface SourceRollbackRecord {
  rollbackId: string;
  sourceId: string;
  /** 回滚前(问题)版本。 */
  fromVersion: string;
  /** 回滚目标版本,须严格小于 fromVersion。 */
  toVersion: string;
  trigger: SourceRollbackTrigger;
  scheduledStart: string;
  scheduledEnd: string;
  announcedAt: string;
  evidenceRef: string;
  reason?: string | null;
  emergency?: boolean;
  approvalRef?: string | null;
  ownerSeat?: string | null;
  backupSeat?: string | null;
  snapshotRef?: string | null;
  snapshotVersion?: string | null;
  snapshotAt?: string | null;
  dataDisposition?: SourceRollbackDataDisposition | null;
  compatibilityRef?: string | null;
  reverseMigrationRef?: string | null;
  preventionRef?: string | null;
  toVersionEolAt?: string | null;
  completedAt?: string | null;
  verificationRef?: string | null;
  verificationAt?: string | null;
  failedAt?: string | null;
  failureReason?: string | null;
  failureEvidenceRef?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  cancelEvidenceRef?: string | null;
}

export interface SourceRollbackPlannedRun {
  runId: string;
  plannedAt: string;
  evidenceRef: string;
}

export interface SourceRollbackInput {
  sourceId: string;
  currentVersion: string;
  rollbacks: SourceRollbackRecord[];
  plannedRuns?: SourceRollbackPlannedRun[];
  now: string;
}

export interface SourceRollbackConfig {
  minNoticeMs?: number;
  maxDurationMs?: number;
  warnUpcomingMs?: number;
  maxVerificationDelayMs?: number;
  cooldownMs?: number;
  flapWindowMs?: number;
  flapThreshold?: number;
}

export type SourceRollbackState =
  | 'clear'
  | 'active'
  | 'upcoming'
  | 'overdue'
  | 'failed'
  | 'unknown-no-evidence';

export interface SourceRollbackSummary {
  enabled: boolean;
  sourceId: string;
  state: SourceRollbackState;
  currentVersion: string;
  chainHeadVersion: string | null;
  majorDowngradeIds: string[];
  activeRollbackIds: string[];
  upcomingRollbackIds: string[];
  overdueRollbackIds: string[];
  failedRollbackIds: string[];
  completedRollbackCount: number;
  nextRollbackStartsAt: string | null;
  clearAt: string | null;
  impactedRunIds: string[];
  issues: string[];
  blockers: string[];
  fetchAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceRollbackBatchSummary {
  enabled: boolean;
  total: number;
  clearSourceIds: string[];
  activeSourceIds: string[];
  upcomingSourceIds: string[];
  overdueSourceIds: string[];
  failedSourceIds: string[];
  unknownSourceIds: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const TRIGGERS: SourceRollbackTrigger[] = [
  'regression',
  'data-corruption',
  'security',
  'compatibility',
  'performance',
  'legal',
];
const APPROVAL_TRIGGERS: SourceRollbackTrigger[] = [
  'data-corruption',
  'security',
  'legal',
];
const DISPOSITIONS: SourceRollbackDataDisposition[] = [
  'discard',
  'quarantine',
  'reprocess',
  'keep-verified',
];

function parseTime(value: string, label: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`bad time ${label}: ${value}`);
  return t;
}

type Semver = [number, number, number];

function parseVersion(value: string, label: string): Semver {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(value);
  if (!m) throw new Error(`bad version ${label}: ${value}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function compareVersion(a: Semver, b: Semver): number {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

function checkConfig(
  config: SourceRollbackConfig,
): Required<SourceRollbackConfig> {
  const minNoticeMs = config.minNoticeMs ?? DAY;
  const maxDurationMs = config.maxDurationMs ?? 7 * DAY;
  const warnUpcomingMs = config.warnUpcomingMs ?? 7 * DAY;
  const maxVerificationDelayMs = config.maxVerificationDelayMs ?? DAY;
  const cooldownMs = config.cooldownMs ?? 7 * DAY;
  const flapWindowMs = config.flapWindowMs ?? 30 * DAY;
  const flapThreshold = config.flapThreshold ?? 3;
  if (!Number.isInteger(minNoticeMs) || minNoticeMs < 0)
    throw new Error('bad minNoticeMs');
  if (!Number.isInteger(maxDurationMs) || maxDurationMs <= 0)
    throw new Error('bad maxDurationMs');
  if (!Number.isInteger(warnUpcomingMs) || warnUpcomingMs < 0)
    throw new Error('bad warnUpcomingMs');
  if (!Number.isInteger(maxVerificationDelayMs) || maxVerificationDelayMs <= 0)
    throw new Error('bad maxVerificationDelayMs');
  if (!Number.isInteger(cooldownMs) || cooldownMs < 0)
    throw new Error('bad cooldownMs');
  if (!Number.isInteger(flapWindowMs) || flapWindowMs <= 0)
    throw new Error('bad flapWindowMs');
  if (!Number.isInteger(flapThreshold) || flapThreshold <= 0)
    throw new Error('bad flapThreshold');
  return {
    minNoticeMs,
    maxDurationMs,
    warnUpcomingMs,
    maxVerificationDelayMs,
    cooldownMs,
    flapWindowMs,
    flapThreshold,
  };
}

interface Window {
  id: string;
  start: number;
  end: number;
}

interface CompletedRollback {
  id: string;
  fromVersion: string;
  toVersion: string;
  completed: number;
}

export function evaluateSourceRollback(
  input: SourceRollbackInput,
  config: SourceRollbackConfig = {},
  enabled = false,
): SourceRollbackSummary {
  const cfg = checkConfig(config);
  const now = parseTime(input.now, 'now');
  parseVersion(input.currentVersion, 'currentVersion');
  const issues: string[] = [];
  const seen = new Set<string>();
  const open: Window[] = [];
  const majorDowngradeIds: string[] = [];
  const completedChain: CompletedRollback[] = [];
  const failedList: { id: string; failed: number }[] = [];

  for (const r of input.rollbacks) {
    if (!r.rollbackId || seen.has(r.rollbackId))
      throw new Error(`duplicate rollbackId: ${r.rollbackId}`);
    seen.add(r.rollbackId);
    if (r.sourceId !== input.sourceId)
      throw new Error(`foreign source rollback: ${r.rollbackId}`);
    if (!r.evidenceRef) throw new Error(`missing evidenceRef: ${r.rollbackId}`);
    if (!TRIGGERS.includes(r.trigger))
      throw new Error(`bad trigger: ${r.rollbackId}`);
    const from = parseVersion(r.fromVersion, 'fromVersion');
    const to = parseVersion(r.toVersion, 'toVersion');
    if (compareVersion(to, from) >= 0)
      throw new Error(`rollback not decreasing: ${r.rollbackId}`);
    const start = parseTime(r.scheduledStart, 'scheduledStart');
    const end = parseTime(r.scheduledEnd, 'scheduledEnd');
    const announced = parseTime(r.announcedAt, 'announcedAt');
    if (end <= start) throw new Error(`rollback ends before start: ${r.rollbackId}`);
    if (announced > now) throw new Error(`announced in future: ${r.rollbackId}`);
    const terminalCount = [r.completedAt, r.failedAt, r.cancelledAt].filter(
      (v) => v != null,
    ).length;
    if (terminalCount > 1)
      throw new Error(`multiple terminal states: ${r.rollbackId}`);

    const major = to[0] < from[0];
    if (major) {
      majorDowngradeIds.push(r.rollbackId);
      if (!r.compatibilityRef)
        issues.push(`missing-compatibility:${r.rollbackId}`);
      if (!r.reverseMigrationRef)
        issues.push(`missing-reverse-migration:${r.rollbackId}`);
    }
    if (APPROVAL_TRIGGERS.includes(r.trigger) && !r.approvalRef)
      issues.push(`rollback-unapproved:${r.rollbackId}`);
    if (!r.snapshotRef) issues.push(`missing-snapshot:${r.rollbackId}`);
    if (r.snapshotVersion != null) {
      parseVersion(r.snapshotVersion, 'snapshotVersion');
      if (r.snapshotVersion !== r.toVersion)
        issues.push(`snapshot-version-mismatch:${r.rollbackId}`);
    }
    if (r.snapshotAt != null) {
      const snapshotAt = parseTime(r.snapshotAt, 'snapshotAt');
      if (snapshotAt > start)
        throw new Error(`snapshot after rollback start: ${r.rollbackId}`);
    }
    if (r.dataDisposition == null) {
      issues.push(`missing-data-disposition:${r.rollbackId}`);
    } else {
      if (!DISPOSITIONS.includes(r.dataDisposition))
        throw new Error(`bad dataDisposition: ${r.rollbackId}`);
      if (r.dataDisposition === 'discard' && !r.approvalRef)
        issues.push(`discard-unapproved:${r.rollbackId}`);
    }
    if (!r.ownerSeat || !r.backupSeat || r.ownerSeat === r.backupSeat)
      issues.push(`owner-backup:${r.rollbackId}`);
    if (!r.preventionRef) issues.push(`missing-prevention:${r.rollbackId}`);
    if (r.emergency) {
      if (!r.approvalRef) issues.push(`emergency-unapproved:${r.rollbackId}`);
      if (!r.reason) issues.push(`emergency-unreasoned:${r.rollbackId}`);
    } else if (start - announced < cfg.minNoticeMs) {
      issues.push(`short-notice:${r.rollbackId}`);
    }
    if (end - start > cfg.maxDurationMs) issues.push(`overlong:${r.rollbackId}`);
    if (r.toVersionEolAt != null) {
      const eol = parseTime(r.toVersionEolAt, 'toVersionEolAt');
      if (start >= eol) issues.push(`target-eol:${r.rollbackId}`);
    }

    if (r.cancelledAt != null) {
      const cancelled = parseTime(r.cancelledAt, 'cancelledAt');
      if (cancelled > now) throw new Error(`cancelled in future: ${r.rollbackId}`);
      if (!r.cancelReason || !r.cancelEvidenceRef)
        issues.push(`cancelled-unproven:${r.rollbackId}`);
      continue;
    }
    if (r.failedAt != null) {
      const failed = parseTime(r.failedAt, 'failedAt');
      if (failed > now) throw new Error(`failed in future: ${r.rollbackId}`);
      if (!r.failureReason || !r.failureEvidenceRef)
        issues.push(`rollback-failure-unproven:${r.rollbackId}`);
      failedList.push({ id: r.rollbackId, failed });
      continue;
    }
    if (r.completedAt != null) {
      const completed = parseTime(r.completedAt, 'completedAt');
      if (completed > now) throw new Error(`completed in future: ${r.rollbackId}`);
      if (!r.verificationRef || r.verificationAt == null) {
        issues.push(`unverified-completion:${r.rollbackId}`);
      } else {
        const verified = parseTime(r.verificationAt, 'verificationAt');
        if (verified > now)
          throw new Error(`verification in future: ${r.rollbackId}`);
        if (verified < completed)
          throw new Error(`verification before completion: ${r.rollbackId}`);
        if (verified - completed > cfg.maxVerificationDelayMs)
          issues.push(`late-verification:${r.rollbackId}`);
        completedChain.push({
          id: r.rollbackId,
          fromVersion: r.fromVersion,
          toVersion: r.toVersion,
          completed,
        });
      }
      continue;
    }
    open.push({ id: r.rollbackId, start, end });
  }

  completedChain.sort((a, b) => a.completed - b.completed);
  for (let i = 1; i < completedChain.length; i++) {
    if (completedChain[i].fromVersion !== completedChain[i - 1].toVersion)
      issues.push(`rollback-chain-gap:${completedChain[i].id}`);
  }
  const chainHead =
    completedChain.length > 0
      ? completedChain[completedChain.length - 1].toVersion
      : null;
  if (chainHead !== null && input.currentVersion !== chainHead)
    issues.push('version-drift');
  if (chainHead === null && input.rollbacks.length > 0) {
    const firstFrom = [...input.rollbacks]
      .filter((r) => r.cancelledAt == null && r.failedAt == null)
      .sort(
        (a, b) =>
          parseTime(a.scheduledStart, 'scheduledStart') -
          parseTime(b.scheduledStart, 'scheduledStart'),
      )[0]?.fromVersion;
    if (firstFrom !== undefined && input.currentVersion !== firstFrom)
      issues.push('version-drift');
  }

  // 失败未解:失败之后无已核验完成的新单解局。
  const lastCompleted =
    completedChain.length > 0
      ? completedChain[completedChain.length - 1].completed
      : null;
  const unresolvedFailed = failedList.filter(
    (f) => lastCompleted === null || f.failed > lastCompleted,
  );

  for (const w of open) {
    if (
      completedChain.some(
        (c) => w.start >= c.completed && w.start - c.completed < cfg.cooldownMs,
      )
    )
      issues.push(`rollback-in-cooldown:${w.id}`);
  }
  const recentCompleted = completedChain.filter(
    (c) => now - c.completed < cfg.flapWindowMs,
  );
  if (recentCompleted.length >= cfg.flapThreshold)
    issues.push('rollback-flapping');

  const sortedOpen = [...open].sort((x, y) => x.start - y.start || x.end - y.end);
  for (let i = 0; i < sortedOpen.length; i++) {
    for (let j = i + 1; j < sortedOpen.length; j++) {
      if (sortedOpen[j].start < sortedOpen[i].end)
        issues.push(
          `overlapping-rollback:${sortedOpen[i].id}+${sortedOpen[j].id}`,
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
  const upcoming = next && next.start - now <= cfg.warnUpcomingMs ? [next] : [];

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

  const state: SourceRollbackState =
    input.rollbacks.length === 0
      ? 'unknown-no-evidence'
      : active.length > 0
        ? 'active'
        : overdue.length > 0
          ? 'overdue'
          : unresolvedFailed.length > 0
            ? 'failed'
            : upcoming.length > 0
              ? 'upcoming'
              : 'clear';

  const blockers: string[] = [];
  if (!enabled) blockers.push('disabled');
  if (state === 'unknown-no-evidence') blockers.push('unknown-no-evidence');
  if (state === 'active') blockers.push('rollback-active');
  if (state === 'upcoming') blockers.push('rollback-upcoming');
  if (state === 'overdue') blockers.push('rollback-overdue');
  if (state === 'failed') blockers.push('rollback-failed');
  for (const id of impactedRunIds) blockers.push(`planned-run-impacted:${id}`);
  for (const issue of issues) blockers.push(issue);

  const fetchAllowed =
    enabled && (state === 'clear' || state === 'upcoming') && issues.length === 0;
  const passed = fetchAllowed && state === 'clear' && impactedRunIds.length === 0;

  return {
    enabled,
    sourceId: input.sourceId,
    state,
    currentVersion: input.currentVersion,
    chainHeadVersion: chainHead,
    majorDowngradeIds,
    activeRollbackIds: active.map((w) => w.id),
    upcomingRollbackIds: upcoming.map((w) => w.id),
    overdueRollbackIds: overdue.map((w) => w.id),
    failedRollbackIds: unresolvedFailed.map((f) => f.id),
    completedRollbackCount: completedChain.length,
    nextRollbackStartsAt: next ? new Date(next.start).toISOString() : null,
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

export function assertSourceRollbackFetchAllowed(
  s: SourceRollbackSummary,
): void {
  if (!s.fetchAllowed)
    throw new Error(`source rollback fail-closed: ${s.blockers.join(',')}`);
}

export function summarizeSourceRollbacks(
  inputs: SourceRollbackInput[],
  config: SourceRollbackConfig = {},
  enabled = false,
): SourceRollbackBatchSummary {
  const summaries = inputs.map((i) => evaluateSourceRollback(i, config, enabled));
  const by = (state: SourceRollbackState) =>
    summaries.filter((s) => s.state === state).map((s) => s.sourceId);
  return {
    enabled,
    total: summaries.length,
    clearSourceIds: by('clear'),
    activeSourceIds: by('active'),
    upcomingSourceIds: by('upcoming'),
    overdueSourceIds: by('overdue'),
    failedSourceIds: by('failed'),
    unknownSourceIds: by('unknown-no-evidence'),
    passed: enabled && summaries.length > 0 && summaries.every((s) => s.passed),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
