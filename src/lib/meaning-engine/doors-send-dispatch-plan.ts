// 意义引擎真接线送判队列消费片 · 首批送判计划
// (掌舵人2026-12-25 14:38令开始真接线、14:40全权授权 · liudi-real-s3w3-1225)
//
// 消费 doors-send-queue:队列入队总览已接 57 门(注册表 wiredInOverview 52
// + inOverviewViaSendJudgeOnly 5,overviewDoorList=57 对账),初始全 ready。
// 本片只生成首批送判计划(限批 10、ready 清单),不真发出、不碰 D1、不推仓:
// - 开关默认关 fail-closed:guard.enabled 默认 false,计划 dispatchAllowed=false。
// - D1 护栏:日读 86.2%(4,311,126/5,000,000,2026-12-25 02:29 实数)≥释放阈值 70%,
//   即使开关打开也挡批量真发出;释放须 <70% 新证据,本片不假设已释放。
// - 禁扫表 tableScanAllowed 恒 false,禁逐件轮询回读。
// - 重复门 96/138/139/143/145/172 与 190 pending 不入队,自然不在首批清单。
// - delivered=false accepted=false price=null chainClosed=false:
//   ready 清单≠已送达,计划≠发出,未验收、未闭环,不自销账。
import {
  buildDoorsSendQueue,
  planSendBatch,
  summarizeSendQueue,
  type BuildSendQueueOptions,
  type DoorsSendQueue,
  type SendQueueGuard,
} from './doors-send-queue';
import { DOORS_REGISTRY } from './doors-registry';

/** 首批送判限批:单批最多 10 门,超限直接抛,不许放大批量绕护栏。 */
export const FIRST_SEND_BATCH_LIMIT = 10;

export type DispatchBlockReason = 'switch-default-off' | 'd1-guard-blocked';

export interface SendDispatchPlanItem {
  doorId: string;
  trueChainFile: string | null;
  via: 'overview-true-chain' | 'overview-send-judge-only';
  state: 'ready';
  delivered: false;
}

export interface DoorsSendDispatchPlan {
  kind: 'meaning-engine-doors-send-dispatch-plan';
  route: 'gw_bus';
  keyIssuer: 'gw_assigned';
  directConnection: false;
  batchLimit: number;
  /** 总览已接门数(52 真链 + 5 送判路径 = 57,与注册表 overviewDoorList 对账)。 */
  overviewWiredDoors: number;
  readyCount: number;
  firstBatch: SendDispatchPlanItem[];
  remainingReady: number;
  guard: SendQueueGuard;
  dispatchAllowed: boolean;
  blockedReasons: DispatchBlockReason[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 过闸判定(只判定不发出):开关关或 D1 未降到释放阈值下,任一命中即挡。 */
export function evaluateDispatchGate(guard: SendQueueGuard): {
  allowed: boolean;
  blockedReasons: DispatchBlockReason[];
} {
  const blockedReasons: DispatchBlockReason[] = [];
  if (!guard.enabled) blockedReasons.push('switch-default-off');
  if (!(guard.d1DailyReadRatio < guard.d1ReleaseThreshold)) {
    blockedReasons.push('d1-guard-blocked');
  }
  return { allowed: blockedReasons.length === 0, blockedReasons };
}

export interface BuildSendDispatchPlanOptions extends BuildSendQueueOptions {
  /** 首批限批,默认且上限 10;超限抛,不许放大。 */
  batchLimit?: number;
  /** 已建队列可直接消费;不传则从注册表新建。 */
  queue?: DoorsSendQueue;
}

/** 生成首批送判计划:消费送判队列 ready 清单限批取首批,只计划不发出。 */
export function buildDoorsSendDispatchPlan(
  opts: BuildSendDispatchPlanOptions = {},
): DoorsSendDispatchPlan {
  const batchLimit = opts.batchLimit ?? FIRST_SEND_BATCH_LIMIT;
  if (!Number.isInteger(batchLimit) || batchLimit <= 0 || batchLimit > FIRST_SEND_BATCH_LIMIT) {
    throw new Error(`send-dispatch-plan batchLimit must be 1..${FIRST_SEND_BATCH_LIMIT}`);
  }
  const queue = opts.queue ?? buildDoorsSendQueue(opts);
  const summary = summarizeSendQueue(queue);
  const gate = evaluateDispatchGate(queue.guard);
  const firstBatch = planSendBatch(queue, batchLimit).map((i) => ({
    doorId: i.doorId,
    trueChainFile: i.trueChainFile,
    via: i.via,
    state: 'ready' as const,
    delivered: false as const,
  }));
  return {
    kind: 'meaning-engine-doors-send-dispatch-plan',
    route: 'gw_bus',
    keyIssuer: 'gw_assigned',
    directConnection: false,
    batchLimit,
    overviewWiredDoors: queue.items.length,
    readyCount: summary.byState.ready,
    firstBatch,
    remainingReady: summary.byState.ready - firstBatch.length,
    guard: { ...queue.guard, tableScanAllowed: false },
    dispatchAllowed: gate.allowed,
    blockedReasons: gate.blockedReasons,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 默认首批计划快照:57 门已接、ready 57、首批 10、开关默认关 + D1 86.2% 双挡。 */
export const DOORS_SEND_DISPATCH_PLAN: DoorsSendDispatchPlan = buildDoorsSendDispatchPlan();

// 注册表口径自检:已接数须与 overviewDoorList 对版,漂移即抛,不垫数。
if (DOORS_SEND_DISPATCH_PLAN.overviewWiredDoors !== DOORS_REGISTRY.totals.overviewDoorList) {
  throw new Error('send-dispatch-plan overview wired doors mismatch registry overviewDoorList');
}
