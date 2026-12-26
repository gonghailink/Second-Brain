// 数据源自动化获取 · 增源只改队列口径模型 · 自动化获取升级第十一片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:增源只改队列,
//  不再逐源手工派单,指挥官只验收偏差;16:14 订正:现役农场加引擎管线升级成
//  总线触发、会员开关、偏差验收,台账每源一行先入账再点火 · liudi-auto-s1w28-1225)
//
// 本片只建「增源只改队列」口径模型(纯内存状态机),不真点火、不碰 D1、不推仓:
// - 新源入队即登记:增源唯一入口是 enqueueAutoAcquireSource 往队列登记一行,
//   入队即完成登记(状态 queued-registered),登记不等于已点火/已抓取/已入仓/
//   已验收;点火归总线触发与闹钟例程,本片不提供点火函数。
// - 禁手工逐源派单:attemptManualPerSourceDispatch 一律拒绝并记违规账
//   (manual-dispatch-rejected),不静默放行、不因派单人身份开后门;
//   想增源只能改队列,想跑只能等闹钟/总线触发。
// - 重复入队拒绝:同 doorId 重复入队直接抛;同批内重门只认首项、余项记
//   duplicate-in-batch 拒绝账,不双计、不覆盖先登记行;同源名不同门号
//   不自动合并(可能是真不同门),只在汇总里点名疑似重复供偏差验收。
// - 批量入队分账:每批 total = enqueued + duplicateCount,partial 标部分成功;
//   空批、同 batchId 重投、无 evidenceRef 一律直接抛,不垫数。
// - 默认关 fail-closed:enabled 默认 false;关着时入队登记照常(改队列是维护动作,
//   不点火),但点火断言 assertQueueOnlyIgnitionAllowed 直接抛,到期/可跑名单恒空。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type QueueOnlyAddStatus = 'queued-registered';

export type QueueOnlyAddRejectionKind =
  | 'duplicate-door'
  | 'duplicate-in-batch'
  | 'manual-dispatch-rejected';

export interface QueueOnlyAddInput {
  doorId: string;
  sourceName: string;
  /** 队列登记引用(台账行/队列文件行),增源只改这一处。 */
  queueRef: string;
  /** 入队证据引用(来源核查/登记依据),无证据不入队。 */
  evidenceRef: string;
}

export interface QueueOnlyAddEntry extends QueueOnlyAddInput {
  status: QueueOnlyAddStatus;
  enqueuedAt: string;
  /** 入队不点火:恒 false,点火归总线触发/闹钟例程另账。 */
  ignited: false;
  batchId: string;
}

export interface QueueOnlyAddRejection {
  doorId: string;
  kind: QueueOnlyAddRejectionKind;
  detail: string;
  at: string;
}

export interface QueueOnlyAddBatchResult {
  batchId: string;
  total: number;
  enqueued: number;
  duplicateCount: number;
  partial: boolean;
  enqueuedDoorIds: string[];
}

export interface QueueOnlyAddRegistry {
  enabled: boolean;
  entries: Map<string, QueueOnlyAddEntry>;
  rejections: QueueOnlyAddRejection[];
  seenBatchIds: Set<string>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function createQueueOnlyAddRegistry(enabled = false): QueueOnlyAddRegistry {
  return {
    enabled,
    entries: new Map(),
    rejections: [],
    seenBatchIds: new Set(),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function validateInput(input: QueueOnlyAddInput): void {
  if (!input.doorId.trim()) throw new Error('queue-only-add: doorId required');
  if (!input.sourceName.trim()) {
    throw new Error(`queue-only-add: sourceName required for ${input.doorId}`);
  }
  if (!input.queueRef.trim()) {
    throw new Error(`queue-only-add: queueRef required for ${input.doorId} (增源只改队列,无队列行不登记)`);
  }
  if (!input.evidenceRef.trim()) {
    throw new Error(`queue-only-add: evidenceRef required for ${input.doorId}`);
  }
}

/**
 * 新源入队即登记:唯一增源入口。入队只登记一行,不点火、不抓取。
 * 重复 doorId 直接抛并记拒绝账,不覆盖先登记行。
 */
export function enqueueAutoAcquireSource(
  registry: QueueOnlyAddRegistry,
  input: QueueOnlyAddInput,
  enqueuedAt: string,
  batchId = 'single',
): QueueOnlyAddEntry {
  validateInput(input);
  if (registry.entries.has(input.doorId)) {
    registry.rejections.push({
      doorId: input.doorId, kind: 'duplicate-door', at: enqueuedAt,
      detail: '重复入队拒绝,不覆盖先登记行,不双计',
    });
    throw new Error(`queue-only-add: duplicate door ${input.doorId} (重复入队拒绝)`);
  }
  const entry: QueueOnlyAddEntry = {
    ...input,
    status: 'queued-registered',
    enqueuedAt,
    ignited: false,
    batchId,
  };
  registry.entries.set(entry.doorId, entry);
  return entry;
}

/**
 * 批量入队分账:同批重门只认首项,已登记门记 duplicate-door;
 * total = enqueued + duplicateCount 对平,partial 标部分成功。
 * 空批/同 batchId 重投直接抛。
 */
export function enqueueAutoAcquireSourcesBatch(
  registry: QueueOnlyAddRegistry,
  batchId: string,
  inputs: readonly QueueOnlyAddInput[],
  enqueuedAt: string,
): QueueOnlyAddBatchResult {
  if (!batchId.trim()) throw new Error('queue-only-add: batchId required');
  if (registry.seenBatchIds.has(batchId)) {
    throw new Error(`queue-only-add: batch ${batchId} already submitted (同批重投拒绝)`);
  }
  if (inputs.length === 0) throw new Error('queue-only-add: empty batch is not success');
  registry.seenBatchIds.add(batchId);

  const inBatch = new Set<string>();
  const enqueuedDoorIds: string[] = [];
  let duplicateCount = 0;
  for (const input of inputs) {
    validateInput(input);
    if (inBatch.has(input.doorId)) {
      duplicateCount += 1;
      registry.rejections.push({
        doorId: input.doorId, kind: 'duplicate-in-batch', at: enqueuedAt,
        detail: `同批 ${batchId} 重门只认首项,余项拒绝不双计`,
      });
      continue;
    }
    inBatch.add(input.doorId);
    if (registry.entries.has(input.doorId)) {
      duplicateCount += 1;
      registry.rejections.push({
        doorId: input.doorId, kind: 'duplicate-door', at: enqueuedAt,
        detail: '重复入队拒绝,不覆盖先登记行,不双计',
      });
      continue;
    }
    const entry: QueueOnlyAddEntry = {
      ...input, status: 'queued-registered', enqueuedAt, ignited: false, batchId,
    };
    registry.entries.set(entry.doorId, entry);
    enqueuedDoorIds.push(entry.doorId);
  }
  return {
    batchId,
    total: inputs.length,
    enqueued: enqueuedDoorIds.length,
    duplicateCount,
    partial: duplicateCount > 0 && enqueuedDoorIds.length > 0,
    enqueuedDoorIds,
  };
}

/**
 * 禁手工逐源派单:任何逐源手工派单尝试一律拒绝并记违规账,
 * 不因派单人/理由开后门;增源改队列,运行等闹钟/总线触发。
 */
export function attemptManualPerSourceDispatch(
  registry: QueueOnlyAddRegistry,
  doorId: string,
  requestedBy: string,
  at: string,
): never {
  registry.rejections.push({
    doorId, kind: 'manual-dispatch-rejected', at,
    detail: `手工逐源派单拒绝(requestedBy=${requestedBy}),增源只改队列`,
  });
  throw new Error(
    `queue-only-add: manual per-source dispatch forbidden for ${doorId} (禁手工逐源派单,增源只改队列)`,
  );
}

/** 点火前断言:默认关直接抛;本片不提供真点火函数。 */
export function assertQueueOnlyIgnitionAllowed(registry: QueueOnlyAddRegistry): void {
  if (!registry.enabled) {
    throw new Error('queue-only-add: registry disabled (fail-closed), no ignition');
  }
}

/** 可跑名单:默认关恒空;开闸也只列已登记行,真跑归闹钟/总线触发。 */
export function queueOnlyRunnableDoorIds(registry: QueueOnlyAddRegistry): string[] {
  if (!registry.enabled) return [];
  return [...registry.entries.keys()].sort();
}

/** 疑似重复源名点名:同源名不同门号不自动合并,只点名供偏差验收。 */
export function queueOnlySuspectedDuplicateNames(
  registry: QueueOnlyAddRegistry,
): { sourceName: string; doorIds: string[] }[] {
  const byName = new Map<string, string[]>();
  for (const entry of registry.entries.values()) {
    const list = byName.get(entry.sourceName) ?? [];
    list.push(entry.doorId);
    byName.set(entry.sourceName, list);
  }
  return [...byName.entries()]
    .filter(([, doorIds]) => doorIds.length > 1)
    .map(([sourceName, doorIds]) => ({ sourceName, doorIds: doorIds.sort() }))
    .sort((a, b) => a.sourceName.localeCompare(b.sourceName));
}

export interface QueueOnlyAddSummary {
  registered: number;
  ignited: 0;
  rejectionCount: number;
  duplicateRejections: number;
  manualDispatchRejections: number;
  suspectedDuplicateNames: number;
  enabled: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 汇总一处可查:登记数/拒绝分账/疑似重复,真数未翻。 */
export function queueOnlyAddSummary(registry: QueueOnlyAddRegistry): QueueOnlyAddSummary {
  return {
    registered: registry.entries.size,
    ignited: 0,
    rejectionCount: registry.rejections.length,
    duplicateRejections: registry.rejections
      .filter((r) => r.kind === 'duplicate-door' || r.kind === 'duplicate-in-batch').length,
    manualDispatchRejections: registry.rejections
      .filter((r) => r.kind === 'manual-dispatch-rejected').length,
    suspectedDuplicateNames: queueOnlySuspectedDuplicateNames(registry).length,
    enabled: registry.enabled,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 拒绝账副本:验收看偏差与违规,不许外部改账。 */
export function queueOnlyAddRejections(
  registry: QueueOnlyAddRegistry,
): readonly QueueOnlyAddRejection[] {
  return registry.rejections.map((r) => ({ ...r }));
}

export const QUEUE_ONLY_ADD_SNAPSHOT = {
  addSourceRule: 'enqueue-queue-only-registered-on-enqueue',
  manualDispatch: 'forbidden-rejected-and-ledgered',
  duplicateEnqueue: 'rejected-no-overwrite-no-double-count',
  ignition: 'not-in-this-slice-bus-trigger-and-alarm-own-it',
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
