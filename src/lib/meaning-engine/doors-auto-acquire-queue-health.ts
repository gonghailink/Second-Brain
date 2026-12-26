// 数据源自动化获取队列健康口径 · 自动化获取升级第二十八片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官 16:14 原文订正:不是新起
//  炉灶,是现役农场加引擎管线升级成总线触发、会员开关、偏差验收,增源只改队列
//  · liudi-auto-s1w45-1225)
//
// 本片只建队列健康判定口径模型(纯函数判定),不真跑、不碰 D1、不推仓:
// - 健康三看:积压(backlog 未完成项数与最老积压年龄)、偏差率
//   (带未销偏差项占比)、停摆(有积压且全队无进展超过停摆阈值)。
//   三看任一越线即不健康,逐项点名原因,不拿总分掩盖单项越线。
// - 空不健康:队列为空(无登记项)恒判 empty 不健康——空队列只说明
//   没登记,不说明自动化在跑;无观测证据的快照直接抛,不垫判定。
// - 阈值可配不写死:积压年龄上限/偏差率上限/停摆阈值由登记方给,
//   默认值只是口径起点,不冒充现役真实阈值(真实值本席无证据,不垫数)。
// - 默认关 fail-closed(enabled 默认 false):关着时只读判定照常,
//   healthy 恒 false、健康断言直接抛,不因判定健康自动开闸真跑。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false;
//   220/221/222 为指挥官报数,明标未独立核验,不进健康判定冒充实测。

export type AutoAcquireQueueItemStatus =
  | 'pending'
  | 'runnable'
  | 'blocked-deviation'
  | 'disconnected'
  | 'done';

export interface AutoAcquireQueueHealthItem {
  doorId: string;
  status: AutoAcquireQueueItemStatus;
  enqueuedAt: string;
  /** 最近一次有进展时刻;null 表示入队后从未有进展。 */
  lastProgressAt: string | null;
  /** 该项未销偏差数;非负整数。 */
  openDeviations: number;
}

export interface AutoAcquireQueueHealthThresholds {
  /** 最老积压年龄上限(分钟),超过即积压越线。 */
  maxBacklogAgeMinutes: number;
  /** 带未销偏差项占比上限(0–1),超过即偏差率越线。 */
  maxDeviationRate: number;
  /** 停摆阈值(分钟):有积压且距最近进展超过此值即停摆。 */
  stallThresholdMinutes: number;
}

export const AUTO_ACQUIRE_QUEUE_HEALTH_DEFAULT_THRESHOLDS: AutoAcquireQueueHealthThresholds = {
  maxBacklogAgeMinutes: 1440,
  maxDeviationRate: 0.2,
  stallThresholdMinutes: 360,
};

export interface AutoAcquireQueueHealthSnapshotInput {
  observedAt: string;
  /** 观测证据指针必填,无证据不判定。 */
  evidenceRef: string;
  items: AutoAcquireQueueHealthItem[];
  thresholds?: Partial<AutoAcquireQueueHealthThresholds>;
}

export type AutoAcquireQueueHealthVerdict =
  | 'healthy'
  | 'degraded'
  | 'stalled'
  | 'empty';

export interface AutoAcquireQueueHealth {
  enabled: boolean;
  verdict: AutoAcquireQueueHealthVerdict;
  healthy: boolean;
  totalItems: number;
  backlogItems: number;
  doneItems: number;
  disconnectedItems: number;
  /** 最老积压年龄(分钟);无积压为 null,不垫 0 冒充无积压已核。 */
  oldestBacklogAgeMinutes: number | null;
  itemsWithOpenDeviations: number;
  totalOpenDeviations: number;
  /** 带未销偏差项占比;空队列为 null,不垫 0 冒充偏差率已核。 */
  deviationRate: number | null;
  /** 距最近一次进展(分钟);从未有进展为 null。 */
  minutesSinceLastProgress: number | null;
  stalled: boolean;
  /** 不健康原因逐项点名;healthy 时为空。 */
  reasons: string[];
  thresholds: AutoAcquireQueueHealthThresholds;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const AUTO_ACQUIRE_QUEUE_HEALTH_SNAPSHOT = {
  defaultEnabled: false,
  emptyIsHealthy: false,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  repaired: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

const STATUSES: ReadonlySet<string> = new Set([
  'pending',
  'runnable',
  'blocked-deviation',
  'disconnected',
  'done',
]);

function parseIso(iso: string, label: string): number {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) {
    throw new Error(`auto-acquire-queue-health: invalid ${label} ${iso}`);
  }
  return ms;
}

function resolveThresholds(
  partial?: Partial<AutoAcquireQueueHealthThresholds>,
): AutoAcquireQueueHealthThresholds {
  const t = { ...AUTO_ACQUIRE_QUEUE_HEALTH_DEFAULT_THRESHOLDS, ...partial };
  if (!Number.isFinite(t.maxBacklogAgeMinutes) || t.maxBacklogAgeMinutes <= 0) {
    throw new Error('auto-acquire-queue-health: maxBacklogAgeMinutes must be positive');
  }
  if (!Number.isFinite(t.maxDeviationRate) || t.maxDeviationRate < 0 || t.maxDeviationRate > 1) {
    throw new Error('auto-acquire-queue-health: maxDeviationRate must be within 0..1');
  }
  if (!Number.isFinite(t.stallThresholdMinutes) || t.stallThresholdMinutes <= 0) {
    throw new Error('auto-acquire-queue-health: stallThresholdMinutes must be positive');
  }
  return t;
}

export function assessAutoAcquireQueueHealth(
  input: AutoAcquireQueueHealthSnapshotInput,
  enabled = false,
): AutoAcquireQueueHealth {
  if (!input.evidenceRef || !input.evidenceRef.trim()) {
    throw new Error('auto-acquire-queue-health: evidenceRef required, no evidence no verdict');
  }
  const observedMs = parseIso(input.observedAt, 'observedAt');
  const thresholds = resolveThresholds(input.thresholds);

  const seen = new Set<string>();
  let backlogItems = 0;
  let doneItems = 0;
  let disconnectedItems = 0;
  let itemsWithOpenDeviations = 0;
  let totalOpenDeviations = 0;
  let oldestBacklogAgeMinutes: number | null = null;
  let lastProgressMs: number | null = null;

  for (const item of input.items) {
    if (!item.doorId || !item.doorId.trim()) {
      throw new Error('auto-acquire-queue-health: doorId required');
    }
    if (seen.has(item.doorId)) {
      throw new Error(`auto-acquire-queue-health: duplicate doorId ${item.doorId}`);
    }
    seen.add(item.doorId);
    if (!STATUSES.has(item.status)) {
      throw new Error(`auto-acquire-queue-health: invalid status ${item.status}`);
    }
    if (!Number.isInteger(item.openDeviations) || item.openDeviations < 0) {
      throw new Error(`auto-acquire-queue-health: openDeviations must be non-negative integer for ${item.doorId}`);
    }
    const enqueuedMs = parseIso(item.enqueuedAt, `enqueuedAt for ${item.doorId}`);
    if (enqueuedMs > observedMs) {
      throw new Error(`auto-acquire-queue-health: enqueuedAt after observedAt for ${item.doorId}`);
    }
    if (item.lastProgressAt !== null) {
      const progressMs = parseIso(item.lastProgressAt, `lastProgressAt for ${item.doorId}`);
      if (progressMs > observedMs) {
        throw new Error(`auto-acquire-queue-health: lastProgressAt after observedAt for ${item.doorId}`);
      }
      if (lastProgressMs === null || progressMs > lastProgressMs) {
        lastProgressMs = progressMs;
      }
    }
    if (item.openDeviations > 0) itemsWithOpenDeviations += 1;
    totalOpenDeviations += item.openDeviations;
    if (item.status === 'done') {
      doneItems += 1;
    } else {
      backlogItems += 1;
      if (item.status === 'disconnected') disconnectedItems += 1;
      const ageMinutes = (observedMs - enqueuedMs) / 60000;
      if (oldestBacklogAgeMinutes === null || ageMinutes > oldestBacklogAgeMinutes) {
        oldestBacklogAgeMinutes = ageMinutes;
      }
    }
  }

  const totalItems = input.items.length;
  const deviationRate = totalItems === 0 ? null : itemsWithOpenDeviations / totalItems;
  const minutesSinceLastProgress =
    lastProgressMs === null ? null : (observedMs - lastProgressMs) / 60000;
  // 停摆:有积压,且从未有进展、或距最近进展超过阈值。
  const stalled =
    backlogItems > 0 &&
    (minutesSinceLastProgress === null ||
      minutesSinceLastProgress > thresholds.stallThresholdMinutes);

  const reasons: string[] = [];
  if (!enabled) reasons.push('disabled-fail-closed');
  if (totalItems === 0) reasons.push('empty-queue-not-healthy');
  if (
    oldestBacklogAgeMinutes !== null &&
    oldestBacklogAgeMinutes > thresholds.maxBacklogAgeMinutes
  ) {
    reasons.push('backlog-age-over-threshold');
  }
  if (deviationRate !== null && deviationRate > thresholds.maxDeviationRate) {
    reasons.push('deviation-rate-over-threshold');
  }
  if (disconnectedItems > 0) reasons.push('disconnected-items-present');
  if (stalled) reasons.push('stalled-no-progress');

  const verdict: AutoAcquireQueueHealthVerdict =
    totalItems === 0 ? 'empty' : stalled ? 'stalled' : reasons.length > 0 ? 'degraded' : 'healthy';

  return {
    enabled,
    verdict,
    healthy: enabled && verdict === 'healthy',
    totalItems,
    backlogItems,
    doneItems,
    disconnectedItems,
    oldestBacklogAgeMinutes,
    itemsWithOpenDeviations,
    totalOpenDeviations,
    deviationRate,
    minutesSinceLastProgress,
    stalled,
    reasons,
    thresholds,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertAutoAcquireQueueHealthy(health: AutoAcquireQueueHealth): void {
  if (!health.enabled) {
    throw new Error('auto-acquire-queue-health: fail-closed, queue health gate disabled');
  }
  if (!health.healthy) {
    throw new Error(
      `auto-acquire-queue-health: not healthy (${health.verdict}): ${health.reasons.join(', ')}`,
    );
  }
}
