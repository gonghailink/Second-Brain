// 意义引擎批量送判队列骨架 · 真接线 gw 送判通道施工片
// (掌舵人2026-12-25 14:38令开始真接线、14:40全权授权 · liudi-real-s3w1-1225)
//
// 盘点快照(2026-12-25 16:03 CST 刷新实查 · liudi-real-s2w39-1225):
// - 送判包 src/lib/meaning-engine/*send-judge-pack.ts 共 210 件,全部 route='gw_bus'
//   (keyIssuer='gw_assigned',不直连,delivered=false,sendJudge 只许 pending→ready)。
// - true-chain 共 208 件;doors-overview.ts 已接 204 门 = 199 件 true-chain import
//   + 5 件送判路径(pubchem/federalregister/loc/bls-labor/cdc-mortality),
//   总览口径未接 true-chain 9 件;注册表 doors-registry.ts 逐门登记
//   wiredInOverview / inOverviewViaSendJudgeOnly,注册表已追平 204 门(199+5),
//   pendingRegistryDoors=0;本队列入队 204 门与总览/注册表对账。
// - arXiv 单件真送达先例:2026-12-25 10:53 topic=meaning-engine-send-judge
//   event=01MANHVKP5Q2ZTPJ7NDSP9QXNX delivered=1 readback=1。
//   这是单件实证,不是批量通道已开;本队列不把先例计入批量 delivered 数。
// - 本地真数 delivered=0 chainClosed=0 accepted=false price=null,不冒充已送达/已闭环。
//
// 本片只建队列骨架(纯内存状态机),暂不真部署、不真发出、不碰 D1:
// - 入队范围只许已接总览门(注册表 wiredInOverview 或 inOverviewViaSendJudgeOnly);
//   重复门 96/138/139/143/145/172 与 190 pending 在 excludedSlots,不入队、不双计。
// - 五级状态只许顺序推进:pending→ready→delivered→confirmed→chainClosed,跳级直接抛。
// - delivered 必须带回执:eventId 非空 + sha256 为 64 位 hex;入队时登记了
//   catalogSha256 的,回执 sha 必须与之对版,对不上不记送达。
// - confirmed 必须带确认引用(阿拉丁非 mesh 成员,确认走其自身路径,不编造 id);
//   chainClosed 必须带指挥官验收引用,缺一停在上一级,不自销账。
// - 默认关 fail-closed:enabled 默认 false;真发出前 assertDispatchAllowed 逐项过闸。
// - D1 护栏:日读 86.2%(4,311,126/5,000,000,2026-12-25 02:29 实数)≥80% 预警线,
//   本队列禁扫表(tableScanAllowed 恒 false)、禁逐件轮询回读;释放阈值 <70%,
//   无 <70% 新证据时即使 enabled=true 也挡下真发出。
import { DOORS_REGISTRY, type DoorRegistryEntry } from './doors-registry';

export type SendQueueState = 'pending' | 'ready' | 'delivered' | 'confirmed' | 'chainClosed';

export const SEND_QUEUE_STATES: readonly SendQueueState[] = [
  'pending', 'ready', 'delivered', 'confirmed', 'chainClosed',
] as const;

/** arXiv 单件送达先例:只作路径实证登记,不计入本队列 delivered 数。 */
export const ARXIV_SEND_PRECEDENT = {
  topic: 'meaning-engine-send-judge',
  eventId: '01MANHVKP5Q2ZTPJ7NDSP9QXNX',
  deliveredAt: '2026-12-25T10:53:00+08:00',
  delivered: 1,
  readback: 1,
  scope: 'single-door-precedent-not-batch-channel',
} as const;

export interface SendReceipt {
  eventId: string;
  sha256: string;
  deliveredAt: string;
}
export interface SendConfirmation {
  by: 'aladdin' | 'gw';
  ref: string;
  confirmedAt: string;
}
export interface SendAcceptance {
  by: 'commander';
  ref: string;
  acceptedAt: string;
}

export interface SendQueueItem {
  doorId: string;
  trueChainFile: string | null;
  via: 'overview-true-chain' | 'overview-send-judge-only';
  state: SendQueueState;
  catalogSha256: string | null;
  receipt: SendReceipt | null;
  confirmation: SendConfirmation | null;
  acceptance: SendAcceptance | null;
}

export interface SendQueueGuard {
  /** 真发出开关,默认关 fail-closed;部署片随后由主席安排,批准卡合并一张。 */
  enabled: boolean;
  /** D1 日读占比快照(0~1);86.2% 时为 0.862。 */
  d1DailyReadRatio: number;
  /** 释放阈值:占比须低于此值才许真发出。 */
  d1ReleaseThreshold: number;
  /** 恒 false:队列只走内存状态机,禁扫表、禁逐件轮询回读。 */
  tableScanAllowed: false;
}

export interface DoorsSendQueue {
  kind: 'meaning-engine-doors-send-queue';
  route: 'gw_bus';
  keyIssuer: 'gw_assigned';
  directConnection: false;
  guard: SendQueueGuard;
  items: SendQueueItem[];
  accepted: false;
  price: null;
}

/** 送判队列刷新快照(2026-12-25 16:03 CST):总览/注册表 204 门,入队 204 门,真数未翻。 */
export const SEND_QUEUE_SNAPSHOT = {
  snapshotAt: '2026-12-25T16:03:00+08:00',
  overviewDoors: 204,
  overviewWiredTrueChain: 199,
  enqueuedDoors: 204,
  wiredTrueChain: 199,
  viaSendJudgeOnly: 5,
  pendingRegistryDoors: 0,
  trueChainFiles: 208,
  unwiredTrueChain: 9,
  overviewUnwiredTrueChain: 9,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export const DEFAULT_SEND_QUEUE_GUARD: SendQueueGuard = {
  enabled: false,
  d1DailyReadRatio: 0.862,
  d1ReleaseThreshold: 0.7,
  tableScanAllowed: false,
};

const SHA_RE = /^[0-9a-f]{64}$/;

function assertSha(sha: unknown, what: string): asserts sha is string {
  if (typeof sha !== 'string' || !SHA_RE.test(sha)) throw new Error(`${what} sha256 invalid`);
}
function assertNonEmpty(v: unknown, what: string): asserts v is string {
  if (typeof v !== 'string' || v.trim() === '') throw new Error(`${what} required`);
}

/** 已接总览门判定:真链 import 或送判路径,重复/pending 永不入队。 */
export function isWiredDoor(entry: DoorRegistryEntry): boolean {
  if (entry.duplicate || entry.pending) return false;
  return entry.wiredInOverview || entry.inOverviewViaSendJudgeOnly;
}

export interface BuildSendQueueOptions {
  guard?: Partial<SendQueueGuard>;
  /** 入队时登记各门 catalogSha256,delivered 回执须与之对版。 */
  catalogSha256ByDoor?: Record<string, string>;
  entries?: DoorRegistryEntry[];
}

/** 从注册表入队已接总览门,初始状态 ready(送判包已打包待送,ready≠已送达)。 */
export function buildDoorsSendQueue(opts: BuildSendQueueOptions = {}): DoorsSendQueue {
  const entries = opts.entries ?? DOORS_REGISTRY.entries;
  const items: SendQueueItem[] = [];
  const seen = new Set<string>();
  for (const e of entries) {
    if (!isWiredDoor(e)) continue;
    if (seen.has(e.id)) throw new Error(`send-queue duplicate door: ${e.id}`);
    seen.add(e.id);
    const sha = opts.catalogSha256ByDoor?.[e.id] ?? null;
    if (sha !== null) assertSha(sha, `catalog ${e.id}`);
    items.push({
      doorId: e.id,
      trueChainFile: e.trueChainFile,
      via: e.wiredInOverview ? 'overview-true-chain' : 'overview-send-judge-only',
      state: 'ready',
      catalogSha256: sha,
      receipt: null,
      confirmation: null,
      acceptance: null,
    });
  }
  if (items.length === 0) throw new Error('send-queue no wired doors to enqueue');
  if (!opts.entries && items.length !== DOORS_REGISTRY.totals.overviewDoorList) {
    throw new Error(
      `send-queue enqueued ${items.length} != overview doors ${DOORS_REGISTRY.totals.overviewDoorList}`,
    );
  }
  return {
    kind: 'meaning-engine-doors-send-queue',
    route: 'gw_bus',
    keyIssuer: 'gw_assigned',
    directConnection: false,
    guard: { ...DEFAULT_SEND_QUEUE_GUARD, ...opts.guard, tableScanAllowed: false },
    items,
    accepted: false,
    price: null,
  };
}

/**
 * 真发出前过闸(fail-closed):开关未开、D1 占比未降到释放阈值下、或要求扫表,
 * 任一命中直接抛,不发出。骨架阶段默认关 + D1 86.2%,双挡。
 */
export function assertDispatchAllowed(
  queue: DoorsSendQueue,
  opts: { requiresTableScan?: boolean } = {},
): void {
  if (opts.requiresTableScan) throw new Error('send-queue table scan forbidden (D1 guard)');
  if (!queue.guard.enabled) throw new Error('send-queue disabled (fail-closed, deployment pending)');
  if (!(queue.guard.d1DailyReadRatio < queue.guard.d1ReleaseThreshold)) {
    throw new Error(
      `send-queue D1 guard: daily read ${(queue.guard.d1DailyReadRatio * 100).toFixed(1)}% `
      + `>= release ${(queue.guard.d1ReleaseThreshold * 100).toFixed(0)}%, dispatch blocked`,
    );
  }
}

/** 取下一批待送门(只取 ready,限批;不扫表、不改状态)。 */
export function planSendBatch(queue: DoorsSendQueue, maxBatch: number): SendQueueItem[] {
  if (!Number.isInteger(maxBatch) || maxBatch <= 0) throw new Error('send-queue maxBatch invalid');
  return queue.items.filter((i) => i.state === 'ready').slice(0, maxBatch);
}

function withItem(
  queue: DoorsSendQueue,
  doorId: string,
  fn: (item: SendQueueItem) => SendQueueItem,
): DoorsSendQueue {
  const idx = queue.items.findIndex((i) => i.doorId === doorId);
  if (idx < 0) throw new Error(`send-queue door not enqueued: ${doorId}`);
  const items = queue.items.slice();
  items[idx] = fn(items[idx]);
  return { ...queue, items };
}

/** ready→delivered:必须带回执 event+sha,登记过 catalogSha 的须对版;同回执重报幂等。 */
export function markDelivered(
  queue: DoorsSendQueue,
  doorId: string,
  receipt: SendReceipt,
): DoorsSendQueue {
  assertNonEmpty(receipt?.eventId, 'receipt eventId');
  assertSha(receipt?.sha256, 'receipt');
  assertNonEmpty(receipt?.deliveredAt, 'receipt deliveredAt');
  return withItem(queue, doorId, (item) => {
    if (item.state === 'delivered' || item.state === 'confirmed' || item.state === 'chainClosed') {
      if (item.receipt?.eventId === receipt.eventId && item.receipt?.sha256 === receipt.sha256) {
        return item; // 同回执幂等,不重复记账
      }
      throw new Error(`send-queue ${doorId} already delivered with different receipt`);
    }
    if (item.state !== 'ready') throw new Error(`send-queue transition not allowed: ${item.state}->delivered`);
    if (item.catalogSha256 !== null && item.catalogSha256 !== receipt.sha256) {
      throw new Error(`send-queue ${doorId} receipt sha mismatch catalog sha`);
    }
    return { ...item, state: 'delivered', receipt: { ...receipt } };
  });
}

/** delivered→confirmed:必须带阿拉丁/gw 确认引用,不编造确认。 */
export function markConfirmed(
  queue: DoorsSendQueue,
  doorId: string,
  confirmation: SendConfirmation,
): DoorsSendQueue {
  if (confirmation?.by !== 'aladdin' && confirmation?.by !== 'gw') {
    throw new Error('confirmation by must be aladdin|gw');
  }
  assertNonEmpty(confirmation?.ref, 'confirmation ref');
  assertNonEmpty(confirmation?.confirmedAt, 'confirmation confirmedAt');
  return withItem(queue, doorId, (item) => {
    if (item.state !== 'delivered') throw new Error(`send-queue transition not allowed: ${item.state}->confirmed`);
    return { ...item, state: 'confirmed', confirmation: { ...confirmation } };
  });
}

/** confirmed→chainClosed:必须带指挥官验收引用,缺一不闭环、不自销账。 */
export function markChainClosed(
  queue: DoorsSendQueue,
  doorId: string,
  acceptance: SendAcceptance,
): DoorsSendQueue {
  if (acceptance?.by !== 'commander') throw new Error('acceptance by must be commander');
  assertNonEmpty(acceptance?.ref, 'acceptance ref');
  assertNonEmpty(acceptance?.acceptedAt, 'acceptance acceptedAt');
  return withItem(queue, doorId, (item) => {
    if (item.state !== 'confirmed') throw new Error(`send-queue transition not allowed: ${item.state}->chainClosed`);
    return { ...item, state: 'chainClosed', acceptance: { ...acceptance } };
  });
}

export interface SendQueueSummary {
  enqueued: number;
  byState: Record<SendQueueState, number>;
  delivered: number;
  chainClosed: number;
}

/** 汇总只数队列内真状态;arXiv 先例不计入。 */
export function summarizeSendQueue(queue: DoorsSendQueue): SendQueueSummary {
  const byState: Record<SendQueueState, number> = {
    pending: 0, ready: 0, delivered: 0, confirmed: 0, chainClosed: 0,
  };
  for (const i of queue.items) byState[i.state] += 1;
  return {
    enqueued: queue.items.length,
    byState,
    delivered: byState.delivered + byState.confirmed + byState.chainClosed,
    chainClosed: byState.chainClosed,
  };
}
