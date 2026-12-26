// 意义引擎源升级口径 · 真接线新功能片 (liudi-new-s2w104-1225, 2026-12-25)
//
// 管"源版本升级登记得对不对、批没批、灰没灰度、验没验过、
// 当前版本对不对得上、旧版本到没到寿终":
// 与维护分工——维护管维护作业治理(种类/任务/回滚预案/核验),
// 本片管版本跃迁本身(语义版本/破坏性变更/迁移与兼容/灰度/
// 批准/版本链连续/寿终);与黑窗分工——黑窗管禁抓时段净空,
// 本片只答升级挡不挡、升级账闭不闭合。
// - 版本只认语义版本 x.y.z:fromVersion/toVersion/currentVersion
//   坏形直接抛;toVersion 须严格大于 fromVersion,降级/原地
//   "升级"直接抛不猜——降级走回滚另账,不冒充升级。
// - 破坏性变更分账:主版本跃升判 breaking;breaking 须批准
//   approvalRef + 迁移计划 migrationPlanRef + 兼容说明
//   compatibilityRef 三齐,缺一逐件点名 breaking-unapproved/
//   missing-migration/missing-compatibility。非 breaking 缺迁移
//   计划照样点名 missing-migration——升级没迁移计划不算备齐。
// - 回滚预案 rollbackPlanRef 必填,缺失点名 missing-rollback;
//   责任双席 ownerSeat/backupSeat 双齐且不得同席,缺席/同席
//   点名 owner-backup。计划类升级须够公告提前量,不足点名
//   short-notice;计划时长超上限点名 overlong,不无限期占源。
// - 灰度门:canaryPercent 在场须为 0..100 整数,越界直接抛;
//   灰度未满 100 却声称完成,点名 canary-incomplete;灰度在场
//   须带 canaryEvidenceRef,缺失点名 canary-unproven;breaking
//   升级无灰度登记(canaryPercent 缺失)点名 missing-canary,
//   不许破坏性变更一把全量。
// - 版本链连续:已核验完成的升级按完成时刻排链,后一笔
//   fromVersion 须等于前一笔 toVersion,断链逐件点名
//   version-chain-gap;当前版本 currentVersion 须等于链尾
//   toVersion(无已完成升级时须等于首笔 fromVersion,无任何
//   登记时只报 unknown),对不上点名 version-drift——账上版本
//   与实跑版本不一致不许 passed。
// - 完成须核验:completedAt 须带 verificationRef+verificationAt,
//   缺一逐件点名 unverified-completion;核验早于完成直接抛,
//   核验迟于完成超上限逐件点名 late-verification。未核验的
//   完成不进版本链、不算当前版本依据。
// - 回滚须留痕:rolledBackAt 须带 rollbackReason+
//   rollbackEvidenceRef,缺一逐件点名 rollback-unproven;回滚
//   的升级不进版本链;回滚后冷却期内(rolledBackAt 起
//   rollbackCooldownMs 内)有新的未终态升级排期,逐件点名
//   upgrade-after-rollback——刚回滚就再冲不许静默。完成与
//   回滚/取消同时在场直接抛,不猜终态。
// - 取消须留痕:cancelledAt 须带 cancelReason+
//   cancelEvidenceRef,缺一逐件点名 cancelled-unproven;取消的
//   升级不进版本链、不挡抓取,但留痕缺口照样挡 passed。
// - 寿终判读:currentVersionEolAt 在场且 now 已到/已过,判
//   eol 挡抓取——旧版本寿终还继续抓不许;寿终在预警带内
//   且无未终态升级排期,判 eol-upcoming 不算 passed;有排期
//   覆盖则按排期状态判,不拿寿终预警掩盖已排升级。
// - 状态判读:进行中(active,左闭右开)/临近(upcoming,下一
//   升级在 warnUpcomingMs 内)/逾期未完成(overdue,计划终点
//   已过且未完成未回滚未取消)/寿终(eol)/寿终临近
//   (eol-upcoming)/净空(clear)/无登记(unknown-no-evidence,
//   没登记≠不用升级)。重叠的未终态升级逐对点名
//   overlapping-upgrade;进行中段链式合并报 clearAt,不拿
//   第一单终点冒充净空。恰到 scheduledStart 算进行中、恰到
//   scheduledEnd 未完成算逾期、恰到寿终算 eol。
// - 拟抓撞升级逐件点名:plannedRuns 落在未终态升级计划区间
//   内逐件列 impactedRunIds 并挡 passed,不静默顺延;拟抓须
//   证据、runId 重复直接抛。
// - 证据必填防双计:每单须 upgradeId+sourceId+evidenceRef+
//   announcedAt,id 重复/异源混入/起止倒置/公告在未来/完成
//   或核验或回滚或取消时刻在未来直接抛。
// - 参数全可配不写死:默认值只是口径起点不冒充定版数值;
//   坏提前量/坏时长上限/坏预警带/坏核验时限/坏冷却期直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   (状态/版本链/寿终/撞升级照常点名)但 fetchAllowed 恒
//   false、passed 恒 false、断言恒抛,不垫放行。
// - 本片只判读升级不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进升级账
//   冒充实测。

export interface SourceUpgradeRecord {
  upgradeId: string;
  sourceId: string;
  fromVersion: string;
  toVersion: string;
  scheduledStart: string;
  scheduledEnd: string;
  /** 公告/登记时刻;须够提前量。 */
  announcedAt: string;
  evidenceRef: string;
  ownerSeat?: string | null;
  backupSeat?: string | null;
  migrationPlanRef?: string | null;
  compatibilityRef?: string | null;
  rollbackPlanRef?: string | null;
  /** 破坏性变更批准证据;非 breaking 可缺。 */
  approvalRef?: string | null;
  /** 灰度百分比 0..100 整数;breaking 必填。 */
  canaryPercent?: number | null;
  canaryEvidenceRef?: string | null;
  completedAt?: string | null;
  verificationRef?: string | null;
  verificationAt?: string | null;
  rolledBackAt?: string | null;
  rollbackReason?: string | null;
  rollbackEvidenceRef?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  cancelEvidenceRef?: string | null;
}

export interface SourceUpgradePlannedRun {
  runId: string;
  plannedAt: string;
  evidenceRef: string;
}

export interface SourceUpgradeInput {
  sourceId: string;
  /** 实跑当前版本,须与版本链对版。 */
  currentVersion: string;
  /** 当前版本寿终时刻;缺失恒 null 不垫判定。 */
  currentVersionEolAt?: string | null;
  upgrades: SourceUpgradeRecord[];
  plannedRuns?: SourceUpgradePlannedRun[];
  now: string;
}

export interface SourceUpgradeConfig {
  /** 公告提前量下限,可配非负整数;默认 24 小时只是口径起点。 */
  minNoticeMs?: number;
  /** 单单计划时长上限,可配正整数;默认 7 天只是口径起点。 */
  maxDurationMs?: number;
  /** 下一升级/寿终在此带内预警,可配非负整数;默认 7 天只是口径起点。 */
  warnUpcomingMs?: number;
  /** 完成到核验的时限,可配正整数;默认 24 小时只是口径起点。 */
  maxVerificationDelayMs?: number;
  /** 回滚后冷却期,可配非负整数;默认 7 天只是口径起点。 */
  rollbackCooldownMs?: number;
}

export type SourceUpgradeState =
  | 'clear'
  | 'active'
  | 'upcoming'
  | 'overdue'
  | 'eol'
  | 'eol-upcoming'
  | 'unknown-no-evidence';

export interface SourceUpgradeSummary {
  enabled: boolean;
  sourceId: string;
  state: SourceUpgradeState;
  currentVersion: string;
  /** 版本链尾 toVersion;无已核验完成恒 null 不垫。 */
  chainHeadVersion: string | null;
  breakingUpgradeIds: string[];
  activeUpgradeIds: string[];
  upcomingUpgradeIds: string[];
  overdueUpgradeIds: string[];
  /** 下一未终态升级开始时刻;无恒 null 不编造。 */
  nextUpgradeStartsAt: string | null;
  /** 进行中段链式合并后的净空时刻;无进行中恒 null。 */
  clearAt: string | null;
  currentVersionEolAt: string | null;
  /** 拟抓落在未终态升级区间内的 runId,逐件点名。 */
  impactedRunIds: string[];
  /** 治理问题逐件点名(breaking-unapproved/version-drift 等)。 */
  issues: string[];
  blockers: string[];
  /** 关着/进行中/逾期/寿终/无登记/有治理问题恒 false,不垫放行。 */
  fetchAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceUpgradeBatchSummary {
  enabled: boolean;
  total: number;
  clearSourceIds: string[];
  activeSourceIds: string[];
  upcomingSourceIds: string[];
  overdueSourceIds: string[];
  eolSourceIds: string[];
  eolUpcomingSourceIds: string[];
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
  config: SourceUpgradeConfig,
): Required<SourceUpgradeConfig> {
  const minNoticeMs = config.minNoticeMs ?? DAY;
  const maxDurationMs = config.maxDurationMs ?? 7 * DAY;
  const warnUpcomingMs = config.warnUpcomingMs ?? 7 * DAY;
  const maxVerificationDelayMs = config.maxVerificationDelayMs ?? DAY;
  const rollbackCooldownMs = config.rollbackCooldownMs ?? 7 * DAY;
  if (!Number.isInteger(minNoticeMs) || minNoticeMs < 0)
    throw new Error('bad minNoticeMs');
  if (!Number.isInteger(maxDurationMs) || maxDurationMs <= 0)
    throw new Error('bad maxDurationMs');
  if (!Number.isInteger(warnUpcomingMs) || warnUpcomingMs < 0)
    throw new Error('bad warnUpcomingMs');
  if (!Number.isInteger(maxVerificationDelayMs) || maxVerificationDelayMs <= 0)
    throw new Error('bad maxVerificationDelayMs');
  if (!Number.isInteger(rollbackCooldownMs) || rollbackCooldownMs < 0)
    throw new Error('bad rollbackCooldownMs');
  return {
    minNoticeMs,
    maxDurationMs,
    warnUpcomingMs,
    maxVerificationDelayMs,
    rollbackCooldownMs,
  };
}

interface Window {
  id: string;
  start: number;
  end: number;
}

interface CompletedUpgrade {
  id: string;
  fromVersion: string;
  toVersion: string;
  completed: number;
}

export function evaluateSourceUpgrade(
  input: SourceUpgradeInput,
  config: SourceUpgradeConfig = {},
  enabled = false,
): SourceUpgradeSummary {
  const cfg = checkConfig(config);
  const now = parseTime(input.now, 'now');
  parseVersion(input.currentVersion, 'currentVersion');
  const eol =
    input.currentVersionEolAt == null
      ? null
      : parseTime(input.currentVersionEolAt, 'currentVersionEolAt');
  const issues: string[] = [];
  const seen = new Set<string>();
  const open: Window[] = [];
  const breakingUpgradeIds: string[] = [];
  const completedChain: CompletedUpgrade[] = [];
  const rolledBackAtList: number[] = [];

  for (const u of input.upgrades) {
    if (!u.upgradeId || seen.has(u.upgradeId))
      throw new Error(`duplicate upgradeId: ${u.upgradeId}`);
    seen.add(u.upgradeId);
    if (u.sourceId !== input.sourceId)
      throw new Error(`foreign source upgrade: ${u.upgradeId}`);
    if (!u.evidenceRef) throw new Error(`missing evidenceRef: ${u.upgradeId}`);
    const from = parseVersion(u.fromVersion, 'fromVersion');
    const to = parseVersion(u.toVersion, 'toVersion');
    if (compareVersion(to, from) <= 0)
      throw new Error(`upgrade not increasing: ${u.upgradeId}`);
    const start = parseTime(u.scheduledStart, 'scheduledStart');
    const end = parseTime(u.scheduledEnd, 'scheduledEnd');
    const announced = parseTime(u.announcedAt, 'announcedAt');
    if (end <= start) throw new Error(`upgrade ends before start: ${u.upgradeId}`);
    if (announced > now) throw new Error(`announced in future: ${u.upgradeId}`);
    const terminalCount = [u.completedAt, u.rolledBackAt, u.cancelledAt].filter(
      (v) => v != null,
    ).length;
    if (terminalCount > 1)
      throw new Error(`multiple terminal states: ${u.upgradeId}`);

    const breaking = to[0] > from[0];
    if (breaking) {
      breakingUpgradeIds.push(u.upgradeId);
      if (!u.approvalRef) issues.push(`breaking-unapproved:${u.upgradeId}`);
      if (!u.compatibilityRef)
        issues.push(`missing-compatibility:${u.upgradeId}`);
      if (u.canaryPercent == null)
        issues.push(`missing-canary:${u.upgradeId}`);
    }
    if (!u.migrationPlanRef) issues.push(`missing-migration:${u.upgradeId}`);
    if (!u.rollbackPlanRef) issues.push(`missing-rollback:${u.upgradeId}`);
    if (!u.ownerSeat || !u.backupSeat || u.ownerSeat === u.backupSeat)
      issues.push(`owner-backup:${u.upgradeId}`);
    if (start - announced < cfg.minNoticeMs)
      issues.push(`short-notice:${u.upgradeId}`);
    if (end - start > cfg.maxDurationMs) issues.push(`overlong:${u.upgradeId}`);
    if (u.canaryPercent != null) {
      if (
        !Number.isInteger(u.canaryPercent) ||
        u.canaryPercent < 0 ||
        u.canaryPercent > 100
      )
        throw new Error(`bad canaryPercent: ${u.upgradeId}`);
      if (!u.canaryEvidenceRef)
        issues.push(`canary-unproven:${u.upgradeId}`);
      if (u.completedAt != null && u.canaryPercent < 100)
        issues.push(`canary-incomplete:${u.upgradeId}`);
    }

    if (u.cancelledAt != null) {
      const cancelled = parseTime(u.cancelledAt, 'cancelledAt');
      if (cancelled > now) throw new Error(`cancelled in future: ${u.upgradeId}`);
      if (!u.cancelReason || !u.cancelEvidenceRef)
        issues.push(`cancelled-unproven:${u.upgradeId}`);
      continue;
    }
    if (u.rolledBackAt != null) {
      const rolledBack = parseTime(u.rolledBackAt, 'rolledBackAt');
      if (rolledBack > now)
        throw new Error(`rolled back in future: ${u.upgradeId}`);
      if (!u.rollbackReason || !u.rollbackEvidenceRef)
        issues.push(`rollback-unproven:${u.upgradeId}`);
      rolledBackAtList.push(rolledBack);
      continue;
    }
    if (u.completedAt != null) {
      const completed = parseTime(u.completedAt, 'completedAt');
      if (completed > now) throw new Error(`completed in future: ${u.upgradeId}`);
      if (!u.verificationRef || u.verificationAt == null) {
        issues.push(`unverified-completion:${u.upgradeId}`);
      } else {
        const verified = parseTime(u.verificationAt, 'verificationAt');
        if (verified > now)
          throw new Error(`verification in future: ${u.upgradeId}`);
        if (verified < completed)
          throw new Error(`verification before completion: ${u.upgradeId}`);
        if (verified - completed > cfg.maxVerificationDelayMs)
          issues.push(`late-verification:${u.upgradeId}`);
        completedChain.push({
          id: u.upgradeId,
          fromVersion: u.fromVersion,
          toVersion: u.toVersion,
          completed,
        });
      }
      continue;
    }
    open.push({ id: u.upgradeId, start, end });
  }

  completedChain.sort((a, b) => a.completed - b.completed);
  for (let i = 1; i < completedChain.length; i++) {
    if (completedChain[i].fromVersion !== completedChain[i - 1].toVersion)
      issues.push(`version-chain-gap:${completedChain[i].id}`);
  }
  const chainHead =
    completedChain.length > 0
      ? completedChain[completedChain.length - 1].toVersion
      : null;
  if (chainHead !== null && input.currentVersion !== chainHead)
    issues.push('version-drift');
  if (
    chainHead === null &&
    input.upgrades.length > 0 &&
    completedChain.length === 0
  ) {
    const firstFrom = [...input.upgrades]
      .filter((u) => u.cancelledAt == null && u.rolledBackAt == null)
      .sort(
        (a, b) =>
          parseTime(a.scheduledStart, 'scheduledStart') -
          parseTime(b.scheduledStart, 'scheduledStart'),
      )[0]?.fromVersion;
    if (firstFrom !== undefined && input.currentVersion !== firstFrom)
      issues.push('version-drift');
  }

  for (const w of open) {
    if (
      rolledBackAtList.some(
        (rb) => w.start >= rb && w.start - rb < cfg.rollbackCooldownMs,
      )
    )
      issues.push(`upgrade-after-rollback:${w.id}`);
  }

  const sortedOpen = [...open].sort((x, y) => x.start - y.start || x.end - y.end);
  for (let i = 0; i < sortedOpen.length; i++) {
    for (let j = i + 1; j < sortedOpen.length; j++) {
      if (sortedOpen[j].start < sortedOpen[i].end)
        issues.push(`overlapping-upgrade:${sortedOpen[i].id}+${sortedOpen[j].id}`);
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

  const eolReached = eol !== null && now >= eol;
  const eolUpcoming =
    eol !== null &&
    !eolReached &&
    eol - now <= cfg.warnUpcomingMs &&
    sortedOpen.length === 0;

  const state: SourceUpgradeState =
    input.upgrades.length === 0
      ? 'unknown-no-evidence'
      : active.length > 0
        ? 'active'
        : overdue.length > 0
          ? 'overdue'
          : eolReached
            ? 'eol'
            : upcoming.length > 0
              ? 'upcoming'
              : eolUpcoming
                ? 'eol-upcoming'
                : 'clear';

  const blockers: string[] = [];
  if (!enabled) blockers.push('disabled');
  if (state === 'unknown-no-evidence') blockers.push('unknown-no-evidence');
  if (state === 'active') blockers.push('upgrade-active');
  if (state === 'upcoming') blockers.push('upgrade-upcoming');
  if (state === 'overdue') blockers.push('upgrade-overdue');
  if (state === 'eol') blockers.push('version-eol');
  if (state === 'eol-upcoming') blockers.push('version-eol-upcoming');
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
    breakingUpgradeIds,
    activeUpgradeIds: active.map((w) => w.id),
    upcomingUpgradeIds: upcoming.map((w) => w.id),
    overdueUpgradeIds: overdue.map((w) => w.id),
    nextUpgradeStartsAt: next ? new Date(next.start).toISOString() : null,
    clearAt,
    currentVersionEolAt: eol === null ? null : new Date(eol).toISOString(),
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

export function assertSourceUpgradeFetchAllowed(s: SourceUpgradeSummary): void {
  if (!s.fetchAllowed)
    throw new Error(`source upgrade fail-closed: ${s.blockers.join(',')}`);
}

export function summarizeSourceUpgrades(
  inputs: SourceUpgradeInput[],
  config: SourceUpgradeConfig = {},
  enabled = false,
): SourceUpgradeBatchSummary {
  const summaries = inputs.map((i) => evaluateSourceUpgrade(i, config, enabled));
  const by = (state: SourceUpgradeState) =>
    summaries.filter((s) => s.state === state).map((s) => s.sourceId);
  return {
    enabled,
    total: summaries.length,
    clearSourceIds: by('clear'),
    activeSourceIds: by('active'),
    upcomingSourceIds: by('upcoming'),
    overdueSourceIds: by('overdue'),
    eolSourceIds: by('eol'),
    eolUpcomingSourceIds: by('eol-upcoming'),
    unknownSourceIds: by('unknown-no-evidence'),
    passed: enabled && summaries.length > 0 && summaries.every((s) => s.passed),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
