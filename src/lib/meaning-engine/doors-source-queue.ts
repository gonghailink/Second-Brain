// 意义引擎源队列口径 · 真接线新功能片 (liudi-new-s2w99-1225, 2026-12-25)
//
// 管"待抓作业排队等名额时谁先谁后、队列装不装得下":与排序
// 分工——排序管源与源之间谁更合法健康,本片管已入队作业的
// 先后;与并发分工——并发管在飞名额,本片管还没轮到的等待者;
// 与备选切换分工——切换管失败后换谁,本片不换源只排队。
// - 优先级+老化防饿死:critical/high/normal/low 四档基础分,
//   等待每满一个 agingIntervalMs 加一分,加分封顶——低优先
//   等久了能越过后来的普通/高优先,不被无限插队饿死;封顶防
//   老化分冲掉 critical 的先行权。同分严格 FIFO(入队时刻,
//   再 queueId 定序),同输入恒同队序不漂移。
// - 双层容量同时算:全队队列上限与单源队列上限任一装不下
//   拟入队作业恒挡并逐层点名,防一个源把队列灌满堵死全队。
//   作业计单位 sizeUnits 可注入(默认 1),大作业多占,不透支。
// - 过期不静默丢:queued 作业过了 deadlineAt 逐件点名
//   expiredQueueIds 并挡出队——须显式取消/重排另账,不拿
//   "过期了"悄悄扔掉作业冒充队列干净。恰到 deadline 即过期。
// - 饿死预警:等待超过 starvationAfterMs 逐件点名,passed
//   恒 false;低水位:任一层深度比例 >= warnDepthRatio 明标
//   deep 还能入队但点名,不掩盖快满了。
// - 去重防双排:同 dedupKey 的 queued/running 作业重复入队
//   直接抛——同一件事不排两遍;已 done/failed/cancelled 的
//   同 key 可再排(新一轮另账)。无 dedupKey 不去重不猜。
// - 状态账不许含糊:running 须 startedAt、done/failed 须
//   finishedAt 且不早于入队,cancelled 须 cancelledAt;queued
//   不得带 startedAt/finishedAt/cancelledAt,坏账直接抛。
// - 空账与排空分开:一件作业账都没有恒 unknown-no-evidence
//   不通过(没账≠队列健康);有账且无 queued 是 drained
//   排空,如实报不冒充有活可出。
// - 证据必填防双计:每件须 queueId+sourceId+evidenceRef+
//   enqueuedAt,queueId 重复/未来入队/坏优先级/坏单位抛。
// - 参数全可配不写死:默认值只是口径起点不冒充定版数值;
//   单源上限超全队上限/坏老化线/坏比例直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读照常
//   但 dequeueAllowed/enqueueAllowed 恒 false、passed 恒
//   false、断言恒抛。队首照常点名供判读,不垫放行。
// - 本片只判读队列不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数未翻。
//   220/221/222 为指挥官报数,明标未独立核验,不进队列账
//   冒充实测。

export type SourceQueuePriority = 'critical' | 'high' | 'normal' | 'low';
export type SourceQueueStatus = 'queued' | 'running' | 'done' | 'failed' | 'cancelled';

export interface SourceQueueEntry {
  queueId: string;
  sourceId: string;
  priority: SourceQueuePriority;
  status: SourceQueueStatus;
  /** 本作业占队列单位,可注入须正整数;默认 1。 */
  sizeUnits?: number;
  /** 同 key 的 queued/running 不许重复排;不给不去重。 */
  dedupKey?: string;
  evidenceRef: string;
  enqueuedAt: string;
  /** queued 过了此时刻即过期点名挡出队;恰到即过期。 */
  deadlineAt?: string;
  /** running/done/failed 必填;queued/cancelled 不得带。 */
  startedAt?: string;
  /** done/failed 必填;其余不得带。 */
  finishedAt?: string;
  /** cancelled 必填;其余不得带。 */
  cancelledAt?: string;
}

export interface SourceQueueInput {
  /** 本次判读的源(单源容量据此算);队序看全队 queued。 */
  sourceId: string;
  entries: SourceQueueEntry[];
  /** 拟入队作业占单位,可注入须正整数;默认 1。 */
  plannedSizeUnits?: number;
  now: string;
}

export interface SourceQueueConfig {
  maxQueuedUnits?: number;
  perSourceMaxQueuedUnits?: number;
  /** 等待每满此时长老化 +1 分,可配须正整数;默认 5 分钟只是口径起点。 */
  agingIntervalMs?: number;
  /** 老化加分封顶,可配须非负整数;默认 15 只是口径起点。 */
  maxAgingBoost?: number;
  /** 等待超过此时长标饿死预警,可配须正整数;默认 60 分钟只是口径起点。 */
  starvationAfterMs?: number;
  /** 任一层深度比例 >= 此值标 deep,可配 0..1;默认 0.8 只是口径起点。 */
  warnDepthRatio?: number;
}

export type SourceQueueState = 'ready' | 'deep' | 'full' | 'drained' | 'unknown-no-evidence';

export interface SourceQueueOrderedEntry {
  queueId: string;
  sourceId: string;
  priority: SourceQueuePriority;
  baseScore: number;
  agingBoost: number;
  effectiveScore: number;
  waitedMs: number;
  sizeUnits: number;
}

export interface SourceQueueSummary {
  enabled: boolean;
  sourceId: string;
  state: SourceQueueState;
  /** 全队 queued 按有效分降序、同分 FIFO 的队序;无 queued 恒空。 */
  order: SourceQueueOrderedEntry[];
  /** 队首 queueId;无 queued 恒 null 不垫假队首。 */
  headQueueId: string | null;
  queuedCount: number;
  queuedUnits: number;
  perSourceQueuedUnits: number;
  plannedSizeUnits: number;
  /** queued 过 deadline 逐件点名,挡出队不静默丢。 */
  expiredQueueIds: string[];
  /** 等待超饿死线逐件点名。 */
  starvingQueueIds: string[];
  /** 最老 queued 等待时长;无 queued 恒 null 不垫数。 */
  oldestWaitedMs: number | null;
  /** 关着/过期在场/无队首恒 false,不垫放行。 */
  dequeueAllowed: boolean;
  /** 关着/任一层装不下恒 false。 */
  enqueueAllowed: boolean;
  blockers: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface SourceQueueBatchSummary {
  enabled: boolean;
  total: number;
  readySourceIds: string[];
  deepSourceIds: string[];
  fullSourceIds: string[];
  drainedSourceIds: string[];
  unknownSourceIds: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const SOURCE_QUEUE_SNAPSHOT = {
  defaultEnabled: false,
  states: ['ready', 'deep', 'full', 'drained', 'unknown-no-evidence'],
  priorities: ['critical', 'high', 'normal', 'low'],
  baseScores: { critical: 30, high: 20, normal: 10, low: 0 },
  evidenceRequired: true,
  emptyIsPass: false,
  expiredSilentlyDropped: false,
  duplicateActiveDedupKeyAllowed: false,
  overdraftAllowed: false,
  defaultMaxQueuedUnits: 100,
  defaultPerSourceMaxQueuedUnits: 20,
  defaultAgingIntervalMs: 5 * 60 * 1000,
  defaultMaxAgingBoost: 15,
  defaultStarvationAfterMs: 60 * 60 * 1000,
  defaultWarnDepthRatio: 0.8,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  repaired: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

interface ResolvedConfig {
  maxQueuedUnits: number;
  perSourceMaxQueuedUnits: number;
  agingIntervalMs: number;
  maxAgingBoost: number;
  starvationAfterMs: number;
  warnDepthRatio: number;
}

function positiveInt(value: number, name: string): number {
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`source-queue: invalid ${name} ${value}`);
  }
  return value;
}

function resolveConfig(config: SourceQueueConfig): ResolvedConfig {
  const maxQueuedUnits = positiveInt(
    config.maxQueuedUnits ?? SOURCE_QUEUE_SNAPSHOT.defaultMaxQueuedUnits,
    'maxQueuedUnits',
  );
  const perSourceMaxQueuedUnits = positiveInt(
    config.perSourceMaxQueuedUnits ?? SOURCE_QUEUE_SNAPSHOT.defaultPerSourceMaxQueuedUnits,
    'perSourceMaxQueuedUnits',
  );
  if (perSourceMaxQueuedUnits > maxQueuedUnits) {
    throw new Error(
      `source-queue: perSourceMaxQueuedUnits ${perSourceMaxQueuedUnits} above maxQueuedUnits ${maxQueuedUnits}`,
    );
  }
  const agingIntervalMs = positiveInt(
    config.agingIntervalMs ?? SOURCE_QUEUE_SNAPSHOT.defaultAgingIntervalMs,
    'agingIntervalMs',
  );
  const maxAgingBoost = config.maxAgingBoost ?? SOURCE_QUEUE_SNAPSHOT.defaultMaxAgingBoost;
  if (!Number.isInteger(maxAgingBoost) || maxAgingBoost < 0) {
    throw new Error(`source-queue: invalid maxAgingBoost ${maxAgingBoost}`);
  }
  const starvationAfterMs = positiveInt(
    config.starvationAfterMs ?? SOURCE_QUEUE_SNAPSHOT.defaultStarvationAfterMs,
    'starvationAfterMs',
  );
  const warnDepthRatio = config.warnDepthRatio ?? SOURCE_QUEUE_SNAPSHOT.defaultWarnDepthRatio;
  if (!Number.isFinite(warnDepthRatio) || warnDepthRatio < 0 || warnDepthRatio > 1) {
    throw new Error(`source-queue: invalid warnDepthRatio ${warnDepthRatio}`);
  }
  return {
    maxQueuedUnits,
    perSourceMaxQueuedUnits,
    agingIntervalMs,
    maxAgingBoost,
    starvationAfterMs,
    warnDepthRatio,
  };
}

const PRIORITIES: SourceQueuePriority[] = ['critical', 'high', 'normal', 'low'];
const STATUSES: SourceQueueStatus[] = ['queued', 'running', 'done', 'failed', 'cancelled'];

export function evaluateSourceQueue(
  input: SourceQueueInput,
  config: SourceQueueConfig = {},
  enabled = false,
): SourceQueueSummary {
  const cfg = resolveConfig(config);
  if (!input.sourceId || !input.sourceId.trim()) {
    throw new Error('source-queue: sourceId required');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) {
    throw new Error(`source-queue: invalid now for ${input.sourceId}`);
  }
  const plannedSizeUnits = positiveInt(input.plannedSizeUnits ?? 1, 'plannedSizeUnits');

  const seen = new Set<string>();
  const activeDedupKeys = new Map<string, string>();
  for (const entry of input.entries) {
    if (!entry.queueId || !entry.queueId.trim()) {
      throw new Error('source-queue: queueId required');
    }
    if (seen.has(entry.queueId)) {
      throw new Error(`source-queue: duplicate queueId ${entry.queueId}, no double counting`);
    }
    seen.add(entry.queueId);
    if (!entry.sourceId || !entry.sourceId.trim()) {
      throw new Error(`source-queue: entry sourceId required for ${entry.queueId}`);
    }
    if (!entry.evidenceRef || !entry.evidenceRef.trim()) {
      throw new Error(`source-queue: evidenceRef required for ${entry.queueId}, no evidence no queueing`);
    }
    if (!PRIORITIES.includes(entry.priority)) {
      throw new Error(`source-queue: invalid priority for ${entry.queueId}`);
    }
    if (!STATUSES.includes(entry.status)) {
      throw new Error(`source-queue: invalid status for ${entry.queueId}`);
    }
    positiveInt(entry.sizeUnits ?? 1, 'sizeUnits');
    const enqueuedMs = Date.parse(entry.enqueuedAt);
    if (!Number.isFinite(enqueuedMs)) {
      throw new Error(`source-queue: invalid enqueuedAt for ${entry.queueId}`);
    }
    if (enqueuedMs > nowMs) {
      throw new Error(`source-queue: future entry ${entry.queueId}`);
    }
    if (entry.deadlineAt !== undefined) {
      const deadlineMs = Date.parse(entry.deadlineAt);
      if (!Number.isFinite(deadlineMs) || deadlineMs <= enqueuedMs) {
        throw new Error(`source-queue: invalid deadlineAt for ${entry.queueId}`);
      }
    }
    const startedMs = entry.startedAt === undefined ? null : Date.parse(entry.startedAt);
    const finishedMs = entry.finishedAt === undefined ? null : Date.parse(entry.finishedAt);
    const cancelledMs = entry.cancelledAt === undefined ? null : Date.parse(entry.cancelledAt);
    if (entry.status === 'queued') {
      if (startedMs !== null || finishedMs !== null || cancelledMs !== null) {
        throw new Error(`source-queue: queued entry ${entry.queueId} must not carry started/finished/cancelled, no guessing`);
      }
    } else if (entry.status === 'running') {
      if (startedMs === null || !Number.isFinite(startedMs) || startedMs < enqueuedMs || startedMs > nowMs) {
        throw new Error(`source-queue: invalid startedAt for running entry ${entry.queueId}`);
      }
      if (finishedMs !== null || cancelledMs !== null) {
        throw new Error(`source-queue: running entry ${entry.queueId} must not carry finished/cancelled`);
      }
    } else if (entry.status === 'done' || entry.status === 'failed') {
      if (startedMs === null || !Number.isFinite(startedMs) || startedMs < enqueuedMs) {
        throw new Error(`source-queue: invalid startedAt for ${entry.status} entry ${entry.queueId}`);
      }
      if (finishedMs === null || !Number.isFinite(finishedMs) || finishedMs < startedMs || finishedMs > nowMs) {
        throw new Error(`source-queue: invalid finishedAt for ${entry.status} entry ${entry.queueId}`);
      }
      if (cancelledMs !== null) {
        throw new Error(`source-queue: ${entry.status} entry ${entry.queueId} must not carry cancelledAt`);
      }
    } else {
      if (cancelledMs === null || !Number.isFinite(cancelledMs) || cancelledMs < enqueuedMs || cancelledMs > nowMs) {
        throw new Error(`source-queue: invalid cancelledAt for cancelled entry ${entry.queueId}`);
      }
      if (startedMs !== null || finishedMs !== null) {
        throw new Error(`source-queue: cancelled entry ${entry.queueId} must not carry started/finished`);
      }
    }
    if (entry.dedupKey !== undefined) {
      if (!entry.dedupKey.trim()) {
        throw new Error(`source-queue: empty dedupKey for ${entry.queueId}`);
      }
      if (entry.status === 'queued' || entry.status === 'running') {
        const prior = activeDedupKeys.get(entry.dedupKey);
        if (prior !== undefined) {
          throw new Error(
            `source-queue: duplicate active dedupKey ${entry.dedupKey} (${prior} and ${entry.queueId}), same work not queued twice`,
          );
        }
        activeDedupKeys.set(entry.dedupKey, entry.queueId);
      }
    }
  }

  const units = (e: SourceQueueEntry) => e.sizeUnits ?? 1;
  const queued = input.entries.filter((e) => e.status === 'queued');
  const queuedUnits = queued.reduce((sum, e) => sum + units(e), 0);
  const perSourceQueuedUnits = queued
    .filter((e) => e.sourceId === input.sourceId)
    .reduce((sum, e) => sum + units(e), 0);

  const order: SourceQueueOrderedEntry[] = queued
    .map((e) => {
      const waitedMs = nowMs - Date.parse(e.enqueuedAt);
      const agingBoost = Math.min(cfg.maxAgingBoost, Math.floor(waitedMs / cfg.agingIntervalMs));
      const baseScore = SOURCE_QUEUE_SNAPSHOT.baseScores[e.priority];
      return {
        queueId: e.queueId,
        sourceId: e.sourceId,
        priority: e.priority,
        baseScore,
        agingBoost,
        effectiveScore: baseScore + agingBoost,
        waitedMs,
        sizeUnits: units(e),
        enqueuedMs: Date.parse(e.enqueuedAt),
      };
    })
    .sort(
      (a, b) =>
        b.effectiveScore - a.effectiveScore ||
        a.enqueuedMs - b.enqueuedMs ||
        a.queueId.localeCompare(b.queueId),
    )
    .map(({ enqueuedMs: _enqueuedMs, ...rest }) => rest);

  const expiredQueueIds = queued
    .filter((e) => e.deadlineAt !== undefined && nowMs >= Date.parse(e.deadlineAt))
    .map((e) => e.queueId);
  const starvingQueueIds = order.filter((o) => o.waitedMs > cfg.starvationAfterMs).map((o) => o.queueId);
  const oldestWaitedMs = order.length ? Math.max(...order.map((o) => o.waitedMs)) : null;
  const headQueueId = order.length ? order[0].queueId : null;

  const base = {
    enabled,
    sourceId: input.sourceId,
    order,
    headQueueId,
    queuedCount: queued.length,
    queuedUnits,
    perSourceQueuedUnits,
    plannedSizeUnits,
    expiredQueueIds,
    starvingQueueIds,
    oldestWaitedMs,
    delivered: false as const,
    accepted: false as const,
    price: null,
    chainClosed: false as const,
  };

  if (input.entries.length === 0) {
    return {
      ...base,
      state: 'unknown-no-evidence',
      dequeueAllowed: false,
      enqueueAllowed: false,
      blockers: ['no-evidence'],
      passed: false,
    };
  }

  const capacityBlockers: string[] = [];
  if (plannedSizeUnits > cfg.maxQueuedUnits - queuedUnits) capacityBlockers.push('queue-full');
  if (plannedSizeUnits > cfg.perSourceMaxQueuedUnits - perSourceQueuedUnits) {
    capacityBlockers.push('per-source-queue-full');
  }
  const blockers: string[] = [...capacityBlockers];
  if (expiredQueueIds.length > 0) blockers.push('expired-queued-entries');
  if (starvingQueueIds.length > 0) blockers.push('starving-queued-entries');
  if (!enabled) blockers.push('disabled-fail-closed');

  const enqueueAllowed = enabled && capacityBlockers.length === 0;
  const dequeueAllowed = enabled && headQueueId !== null && expiredQueueIds.length === 0;

  if (queued.length === 0) {
    return {
      ...base,
      state: 'drained',
      dequeueAllowed: false,
      enqueueAllowed,
      blockers,
      passed: enabled && expiredQueueIds.length === 0,
    };
  }
  if (capacityBlockers.length > 0) {
    return { ...base, state: 'full', dequeueAllowed, enqueueAllowed, blockers, passed: false };
  }
  const deep =
    queuedUnits / cfg.maxQueuedUnits >= cfg.warnDepthRatio ||
    perSourceQueuedUnits / cfg.perSourceMaxQueuedUnits >= cfg.warnDepthRatio;
  return {
    ...base,
    state: deep ? 'deep' : 'ready',
    dequeueAllowed,
    enqueueAllowed,
    blockers,
    passed: enabled && !deep && expiredQueueIds.length === 0 && starvingQueueIds.length === 0,
  };
}

export function assertSourceQueueDequeueAllowed(summary: SourceQueueSummary, enabled = false): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-queue: fail-closed, queue gate disabled');
  }
  if (!summary.dequeueAllowed) {
    throw new Error(
      `source-queue: ${summary.sourceId} dequeue not allowed (state=${summary.state}, head=${summary.headQueueId}, expired=${summary.expiredQueueIds.join(',')}, blockers=${summary.blockers.join(',')})`,
    );
  }
}

export function assertSourceQueueEnqueueAllowed(summary: SourceQueueSummary, enabled = false): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-queue: fail-closed, queue gate disabled');
  }
  if (!summary.enqueueAllowed) {
    throw new Error(
      `source-queue: ${summary.sourceId} enqueue not allowed (state=${summary.state}, queuedUnits=${summary.queuedUnits}, perSourceQueuedUnits=${summary.perSourceQueuedUnits}, planned=${summary.plannedSizeUnits}, blockers=${summary.blockers.join(',')})`,
    );
  }
}

export function summarizeSourceQueues(
  summaries: SourceQueueSummary[],
  enabled = false,
): SourceQueueBatchSummary {
  const ids = summaries.map((s) => s.sourceId);
  if (new Set(ids).size !== ids.length) {
    throw new Error('source-queue: duplicate sourceId in batch');
  }
  const by = (state: SourceQueueState) => summaries.filter((s) => s.state === state).map((s) => s.sourceId);
  const readySourceIds = by('ready');
  const drainedSourceIds = by('drained');
  return {
    enabled,
    total: summaries.length,
    readySourceIds,
    deepSourceIds: by('deep'),
    fullSourceIds: by('full'),
    drainedSourceIds,
    unknownSourceIds: by('unknown-no-evidence'),
    passed:
      enabled &&
      summaries.length > 0 &&
      readySourceIds.length + drainedSourceIds.length === summaries.length &&
      summaries.every((s) => s.passed),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
