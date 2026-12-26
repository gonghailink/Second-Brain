// 意义引擎释放包调度口径 · 真接线新功能片 (liudi-new-s3w121-1225, 2026-12-25)
//
// 建在释放包路由/派发/决策片之上:路由管走哪条道,派发管
// 分派给谁,本片管调度本身——什么时候发、排进哪个时隙、
// 容量够不够、依赖齐没齐,排上表不等于已真发出:
// - 调度绑死包:每案须 schedulingCaseId+packetRef+packetDigest
//   (64 位十六进制)+doorCount+备包人+申请人+上游 go 决策
//   引用+路线引用;摘要坏逐件点名恒挡。调度后包摘要变了
//   (currentDigest 不全等)恒挡须重新调度,不拿旧排期罩新包。
//   声称已发出/已送达直接抛:调度只排时,不等于已发出。
// - 时窗写死不含糊:windowStart<windowEnd、scheduledAt 须在
//   窗内、预估时长须装得进窗且不越 deadline 与排期到期;
//   时区偏移分钟数必填且在 -720..840,时刻一律带偏移解析,
//   不猜本地时区。窗未到 awaiting-window、窗已过
//   window-expired 恒挡不自动顺延,临近窗关 dueSoon。
// - 黑窗与依赖:黑窗(blackout)区间逐件登记,排期与黑窗
//   重叠判 blackout-conflict 恒挡;依赖引用须全在已就绪
//   清单内,缺依赖 awaiting-dependency 逐件点名,不抢跑。
// - 容量分账防挤爆:同一 slotId 的调度门数合计超单槽容量
//   (可配)逐案点名 capacity-exceeded;预估 D1 读量如实
//   登记,预算未注入恒 null 不垫判定并挡就绪,超预算恒挡。
// - 顺序确定不挑好看的报:就绪案按 deadline→优先级→
//   scheduledAt→caseId 确定性排序;normal 案等待超饥饿线
//   (可配)逐件点名 starved,不让低优先无限期饿死。抢占
//   (preempt)只许指挥官带理由+证据,非指挥官抢占恒挡。
// - 改期有界:rescheduleCount>0 须上一排期引用+成因登记,
//   改期次数封顶可配;排期人不得是备包人,排期须时刻+
//   证据、不得在未来。范围 full 须等于 doorCount,partial
//   未调度门数如实报 remainingDoorCount 但整批恒不通过;
//   幂等键批内唯一、同包只许一笔未终态调度,防双排期。
//   生效未到 awaiting-effective,异议未消恒挡,取代/召回
//   moot,空批恒不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常出数,schedulingClear 恒空、passed 恒 false、断言抛。
//   调度 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本调度模型内在册调度案 0 个,真数未翻。
// 本片只判读释放包调度案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketSchedulingPriority = 'normal' | 'high' | 'critical';
export type SendPacketRescheduleCause =
  | 'window-missed'
  | 'dependency-delayed'
  | 'capacity-full'
  | 'commander-order';

export interface SendPacketSchedulingConfig {
  /** 释放包调度开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 单个时隙可排调度门数上限,可配。 */
  slotCapacityDoors: number;
  /** 预估 D1 读量预算;未注入恒 null 不垫判定并挡就绪。 */
  estimatedReadBudget: number | null;
  /** 改期次数封顶,可配。 */
  maxReschedules: number;
  /** normal 案等待饥饿线小时数,可配;超线点名 starved。 */
  starvationHours: number;
  /** 临近窗关提醒小时数,可配。 */
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_SCHEDULING_CONFIG: SendPacketSchedulingConfig = {
  enabled: false,
  slotCapacityDoors: 20,
  estimatedReadBudget: null,
  maxReschedules: 3,
  starvationHours: 72,
  dueSoonHours: 2,
};

export const SEND_PACKET_SCHEDULING_SNAPSHOT = {
  snapshotAt: '2026-12-25T18:09:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  schedulingClear: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketBlackoutWindow {
  startAt: string;
  endAt: string;
  reason: string;
}

export interface SendPacketSchedulingCase {
  schedulingCaseId: string;
  packetRef: string;
  packetDigest?: string | null;
  currentDigest?: string | null;
  doorCount: number;
  /** 本次调度门数;full 须等于 doorCount。 */
  schedulingDoorCount: number;
  scope: 'full' | 'partial';
  preparedBy: string;
  requestedBy: string;
  /** 上游 go 决策引用;必填,无 go 不许调度。 */
  goDecisionRef?: string | null;
  /** 上游路线引用;必填,无路线不许调度。 */
  routeRef?: string | null;
  priority: SendPacketSchedulingPriority;
  slotId: string;
  windowStartAt: string;
  windowEndAt: string;
  scheduledAt: string;
  /** 时区偏移分钟数必填 -720..840,不猜本地时区。 */
  timezoneOffsetMinutes: number;
  estimatedDurationMinutes: number;
  deadlineAt: string;
  /** 依赖引用与已就绪依赖引用;缺一 awaiting-dependency。 */
  dependencyRefs?: string[];
  readyDependencyRefs?: string[];
  blackoutWindows?: SendPacketBlackoutWindow[];
  /** 预估 D1 读量;超预算恒挡,预算未注入挡就绪。 */
  estimatedReads: number;
  /** 入队时刻;算等待与饥饿。 */
  queuedAt: string;
  schedulerId: string;
  scheduleDecisionAt?: string | null;
  scheduleEvidenceRef?: string | null;
  rescheduleCount: number;
  previousScheduleRef?: string | null;
  rescheduleCause?: SendPacketRescheduleCause | null;
  /** 抢占只许指挥官带理由+证据。 */
  preemptedBy?: string | null;
  preemptReason?: string | null;
  preemptEvidenceRef?: string | null;
  effectiveAt?: string | null;
  expiresAt?: string | null;
  objectionOpen?: boolean;
  superseded?: boolean;
  recalled?: boolean;
  idempotencyKey: string;
  claimedSent?: boolean;
  claimedDelivered?: boolean;
}

export type SendPacketSchedulingVerdict =
  | 'ready'
  | 'awaiting-window'
  | 'window-expired'
  | 'awaiting-dependency'
  | 'blackout-conflict'
  | 'deadline-missed'
  | 'capacity-exceeded'
  | 'awaiting-effective'
  | 'blocked'
  | 'moot';

export interface SendPacketSchedulingResult {
  schedulingCaseId: string;
  verdict: SendPacketSchedulingVerdict;
  reasons: string[];
  remainingDoorCount: number;
  waitingHours: number | null;
  starved: boolean;
  dueSoon: boolean;
  missingDependencies: string[];
}

export interface SendPacketSchedulingSummary {
  enabled: boolean;
  total: number;
  ready: number;
  awaitingWindow: number;
  windowExpired: number;
  awaitingDependency: number;
  blackoutConflict: number;
  deadlineMissed: number;
  capacityExceeded: number;
  awaitingEffective: number;
  blocked: number;
  moot: number;
  starvedCases: string[];
  schedulingClear: string[];
  /** 就绪案确定性顺序:deadline→优先级→scheduledAt→caseId。 */
  executionOrder: string[];
  estimatedReadBudget: number | null;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  results: SendPacketSchedulingResult[];
}

const DIGEST_RE = /^[0-9a-f]{64}$/;
const PRIORITY_WEIGHT: Record<SendPacketSchedulingPriority, number> = {
  critical: 0,
  high: 1,
  normal: 2,
};

function parseTime(value: string | null | undefined): number | null {
  if (!value) return null;
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : null;
}

function validateConfig(config: SendPacketSchedulingConfig): void {
  if (!Number.isInteger(config.slotCapacityDoors) || config.slotCapacityDoors <= 0) {
    throw new Error('slotCapacityDoors must be a positive integer');
  }
  if (
    config.estimatedReadBudget !== null &&
    (!Number.isFinite(config.estimatedReadBudget) || config.estimatedReadBudget < 0)
  ) {
    throw new Error('estimatedReadBudget must be null or >= 0');
  }
  if (!Number.isInteger(config.maxReschedules) || config.maxReschedules < 0) {
    throw new Error('maxReschedules must be an integer >= 0');
  }
  if (!Number.isFinite(config.starvationHours) || config.starvationHours <= 0) {
    throw new Error('starvationHours must be > 0');
  }
  if (!Number.isFinite(config.dueSoonHours) || config.dueSoonHours < 0) {
    throw new Error('dueSoonHours must be >= 0');
  }
}

export function evaluateSendPacketScheduling(
  cases: SendPacketSchedulingCase[],
  nowIso: string,
  config: SendPacketSchedulingConfig = DEFAULT_SEND_PACKET_SCHEDULING_CONFIG,
): SendPacketSchedulingSummary {
  validateConfig(config);
  const now = parseTime(nowIso);
  if (now === null) throw new Error('nowIso must be a valid ISO time');

  const seenKeys = new Set<string>();
  const activePackets = new Set<string>();
  const slotLoad = new Map<string, number>();
  for (const c of cases) {
    if (!c.superseded && !c.recalled) {
      slotLoad.set(c.slotId, (slotLoad.get(c.slotId) ?? 0) + c.schedulingDoorCount);
    }
  }

  const results: SendPacketSchedulingResult[] = cases.map((c) => {
    if (c.claimedSent || c.claimedDelivered) {
      throw new Error(`scheduling case ${c.schedulingCaseId} claims sent/delivered`);
    }
    const reasons: string[] = [];
    let verdict: SendPacketSchedulingVerdict = 'ready';
    const block = (reason: string) => {
      reasons.push(reason);
      if (verdict === 'ready') verdict = 'blocked';
    };

    if (!c.packetDigest || !DIGEST_RE.test(c.packetDigest)) block('bad-digest');
    if (c.currentDigest != null && c.currentDigest !== c.packetDigest) {
      block('digest-changed');
    }
    if (!c.goDecisionRef) block('missing-go-decision');
    if (!c.routeRef) block('missing-route');
    if (!Number.isInteger(c.doorCount) || c.doorCount <= 0) block('bad-door-count');
    if (!Number.isInteger(c.schedulingDoorCount) || c.schedulingDoorCount <= 0) {
      block('bad-scheduling-door-count');
    }
    if (c.scope === 'full' && c.schedulingDoorCount !== c.doorCount) {
      block('full-scope-mismatch');
    }
    if (c.schedulingDoorCount > c.doorCount) block('scheduling-exceeds-doors');
    const remainingDoorCount = Math.max(0, c.doorCount - c.schedulingDoorCount);
    if (c.scope === 'partial') block('partial-scope');

    if (
      !Number.isInteger(c.timezoneOffsetMinutes) ||
      c.timezoneOffsetMinutes < -720 ||
      c.timezoneOffsetMinutes > 840
    ) {
      block('bad-timezone-offset');
    }
    const windowStart = parseTime(c.windowStartAt);
    const windowEnd = parseTime(c.windowEndAt);
    const scheduled = parseTime(c.scheduledAt);
    const deadline = parseTime(c.deadlineAt);
    const queued = parseTime(c.queuedAt);
    if (windowStart === null || windowEnd === null || scheduled === null || deadline === null || queued === null) {
      block('bad-time');
    }
    if (!Number.isFinite(c.estimatedDurationMinutes) || c.estimatedDurationMinutes <= 0) {
      block('bad-duration');
    }
    let dueSoon = false;
    if (windowStart !== null && windowEnd !== null && scheduled !== null && deadline !== null) {
      if (windowStart >= windowEnd) block('window-inverted');
      if (scheduled < windowStart || scheduled >= windowEnd) block('scheduled-outside-window');
      const finish = scheduled + c.estimatedDurationMinutes * 60_000;
      if (finish > windowEnd) block('duration-exceeds-window');
      if (finish > deadline) {
        reasons.push('deadline-missed');
        if (verdict === 'ready') verdict = 'deadline-missed';
      }
      if (now >= windowEnd) {
        reasons.push('window-expired');
        if (verdict === 'ready') verdict = 'window-expired';
      } else if (now < windowStart) {
        reasons.push('awaiting-window');
        if (verdict === 'ready') verdict = 'awaiting-window';
      }
      dueSoon = windowEnd - now <= config.dueSoonHours * 3_600_000 && now < windowEnd;
    }
    const expires = parseTime(c.expiresAt);
    if (c.expiresAt != null && expires === null) block('bad-expires-at');
    if (expires !== null && scheduled !== null && scheduled >= expires) block('schedule-expired');
    const effective = parseTime(c.effectiveAt);
    if (c.effectiveAt != null && effective === null) block('bad-effective-at');
    if (effective !== null && now < effective) {
      reasons.push('awaiting-effective');
      if (verdict === 'ready') verdict = 'awaiting-effective';
    }

    const deps = c.dependencyRefs ?? [];
    const readyDeps = new Set(c.readyDependencyRefs ?? []);
    const missingDependencies = deps.filter((d) => !readyDeps.has(d));
    if (missingDependencies.length > 0) {
      reasons.push('awaiting-dependency');
      if (verdict === 'ready') verdict = 'awaiting-dependency';
    }

    if (scheduled !== null) {
      const finish = scheduled + c.estimatedDurationMinutes * 60_000;
      for (const b of c.blackoutWindows ?? []) {
        const bs = parseTime(b.startAt);
        const be = parseTime(b.endAt);
        if (bs === null || be === null || bs >= be || !b.reason) {
          block('bad-blackout-window');
          continue;
        }
        if (scheduled < be && finish > bs) {
          reasons.push('blackout-conflict');
          if (verdict === 'ready') verdict = 'blackout-conflict';
        }
      }
    }

    if (!c.superseded && !c.recalled && (slotLoad.get(c.slotId) ?? 0) > config.slotCapacityDoors) {
      reasons.push('capacity-exceeded');
      if (verdict === 'ready') verdict = 'capacity-exceeded';
    }
    if (!Number.isFinite(c.estimatedReads) || c.estimatedReads < 0) block('bad-estimated-reads');
    if (config.estimatedReadBudget === null) block('read-budget-missing');
    else if (c.estimatedReads > config.estimatedReadBudget) block('read-budget-exceeded');

    if (c.schedulerId === c.preparedBy) block('self-scheduled');
    const decisionAt = parseTime(c.scheduleDecisionAt);
    if (decisionAt === null || !c.scheduleEvidenceRef) block('missing-schedule-evidence');
    if (decisionAt !== null && decisionAt > now) block('decision-in-future');

    if (!Number.isInteger(c.rescheduleCount) || c.rescheduleCount < 0) block('bad-reschedule-count');
    if (c.rescheduleCount > config.maxReschedules) block('reschedule-cap-exceeded');
    if (c.rescheduleCount > 0 && (!c.previousScheduleRef || !c.rescheduleCause)) {
      block('reschedule-without-cause');
    }
    if (c.preemptedBy != null) {
      if (c.preemptedBy !== 'commander' || !c.preemptReason || !c.preemptEvidenceRef) {
        block('preempt-not-commander');
      }
    }
    if (c.objectionOpen) block('objection-open');

    if (seenKeys.has(c.idempotencyKey)) block('duplicate-idempotency-key');
    seenKeys.add(c.idempotencyKey);
    if (!c.superseded && !c.recalled) {
      if (activePackets.has(c.packetRef)) block('duplicate-active-packet');
      activePackets.add(c.packetRef);
    }
    if (c.superseded || c.recalled) {
      verdict = 'moot';
      reasons.push(c.superseded ? 'superseded' : 'recalled');
    }

    const waitingHours = queued !== null ? Math.max(0, (now - queued) / 3_600_000) : null;
    const starved =
      c.priority === 'normal' && waitingHours !== null && waitingHours > config.starvationHours;
    if (starved) reasons.push('starved');

    return {
      schedulingCaseId: c.schedulingCaseId,
      verdict,
      reasons,
      remainingDoorCount,
      waitingHours,
      starved,
      dueSoon,
      missingDependencies,
    };
  });

  const byId = new Map(cases.map((c) => [c.schedulingCaseId, c]));
  const executionOrder = results
    .filter((r) => r.verdict === 'ready')
    .sort((a, b) => {
      const ca = byId.get(a.schedulingCaseId)!;
      const cb = byId.get(b.schedulingCaseId)!;
      return (
        (parseTime(ca.deadlineAt) ?? 0) - (parseTime(cb.deadlineAt) ?? 0) ||
        PRIORITY_WEIGHT[ca.priority] - PRIORITY_WEIGHT[cb.priority] ||
        (parseTime(ca.scheduledAt) ?? 0) - (parseTime(cb.scheduledAt) ?? 0) ||
        ca.schedulingCaseId.localeCompare(cb.schedulingCaseId)
      );
    })
    .map((r) => r.schedulingCaseId);

  const count = (v: SendPacketSchedulingVerdict) => results.filter((r) => r.verdict === v).length;
  const ready = count('ready');
  const passed = config.enabled && cases.length > 0 && ready === cases.length;

  return {
    enabled: config.enabled,
    total: cases.length,
    ready,
    awaitingWindow: count('awaiting-window'),
    windowExpired: count('window-expired'),
    awaitingDependency: count('awaiting-dependency'),
    blackoutConflict: count('blackout-conflict'),
    deadlineMissed: count('deadline-missed'),
    capacityExceeded: count('capacity-exceeded'),
    awaitingEffective: count('awaiting-effective'),
    blocked: count('blocked'),
    moot: count('moot'),
    starvedCases: results.filter((r) => r.starved).map((r) => r.schedulingCaseId),
    schedulingClear: config.enabled ? executionOrder : [],
    executionOrder,
    estimatedReadBudget: config.estimatedReadBudget,
    passed,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
    results,
  };
}

export function assertSendPacketSchedulingClear(
  summary: SendPacketSchedulingSummary,
): void {
  if (!summary.enabled) throw new Error('send packet scheduling is disabled (default off)');
  if (!summary.passed) throw new Error('send packet scheduling not clear');
}
