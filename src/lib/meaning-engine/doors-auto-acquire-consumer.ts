// 数据源自动化获取升级第四片:队列+总线触发+偏差台账串成消费口径
// (掌舵人2026-12-25 16:09 定自动化获取设计律;指挥官 16:14 原文订正:
//  自动化获取不是新起炉灶,是把现役农场加引擎管线升级成总线触发、会员开关、
//  偏差验收 · liudi-auto-s1w21-1225)
//
// 消费口径四步,不另起炉灶:
// - 登记:增源只改队列(registerAutoAcquireDoor)+台账每源一行先入账
//   (ledgerAutoAcquireSource),两处同源 id 一次登记,重复直接抛不双登记。
// - 触发判:只经 gw 总线触发(triggerAutoAcquireViaBus 五闸)+队列合法门
//   可跑判(runnableAutoAcquireDoors),任一不过 fail-closed 不点火。
// - 偏差验收:偏差台账逐项销账,未销清零才过(judgeAutoAcquireDeviationAcceptance);
//   队列偏差与总线偏差一并露出给指挥官只验收偏差,不藏。
// - 入仓读回:目录卡读回批量入仓(ingestCatalogReadbacks),对版才记入仓,
//   入仓后同轮给出偏差验收判定,入仓≠送达≠闭环。
// - 默认关 fail-closed:队列/总线/偏差台账三开关默认全关;本片不真抓取、
//   不碰 D1、不推仓;真数未翻 delivered=false accepted=false price=null。

import {
  createAutoAcquireQueue,
  registerAutoAcquireDoor,
  runnableAutoAcquireDoors,
  ingestCatalogReadbacks,
  autoAcquireDeviations,
  type AutoAcquireQueue,
  type AutoAcquireDoorInput,
  type CatalogReadback,
} from './doors-auto-acquire-queue';
import {
  createAutoAcquireBus,
  ledgerAutoAcquireSource,
  markAutoAcquireWritePoint,
  setAutoAcquireMembershipSwitch,
  triggerAutoAcquireViaBus,
  openAutoAcquireDeviations,
  type AutoAcquireBus,
  type AutoAcquireLane,
  type AutoAcquirePoolLane,
  type AutoAcquireWritePoint,
  type MembershipTier,
  type BusTriggerDecision,
} from './doors-auto-acquire-bus-trigger';
import {
  createAutoAcquireDeviationLedger,
  registerAutoAcquireDeviation,
  resolveAutoAcquireDeviationEntry,
  judgeAutoAcquireDeviationAcceptance,
  type AutoAcquireDeviationLedger,
  type AutoAcquireDeviationInput,
  type AutoAcquireDeviationAcceptance,
} from './doors-auto-acquire-deviation-ledger';

export interface AutoAcquireConsumer {
  queue: AutoAcquireQueue;
  bus: AutoAcquireBus;
  deviationLedger: AutoAcquireDeviationLedger;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function createAutoAcquireConsumer(options: {
  queueEnabled?: boolean;
  busTriggerEnabled?: boolean;
  deviationLedgerEnabled?: boolean;
} = {}): AutoAcquireConsumer {
  return {
    queue: createAutoAcquireQueue(options.queueEnabled ?? false),
    bus: createAutoAcquireBus(options.busTriggerEnabled ?? false),
    deviationLedger: createAutoAcquireDeviationLedger(
      options.deviationLedgerEnabled ?? false,
    ),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 登记:队列登记+台账入账同源一次完成。任一侧已登记直接抛,
 * 不出现队列有、台账无的半登记;登记不点火、不抓取、不入仓。
 */
export function registerAutoAcquireSource(
  consumer: AutoAcquireConsumer,
  input: {
    door: AutoAcquireDoorInput;
    lane: AutoAcquireLane;
    poolLane: AutoAcquirePoolLane;
    requiredTier?: MembershipTier;
  },
  at: string,
): void {
  if (consumer.queue.doors.has(input.door.doorId)
    || consumer.bus.ledger.has(input.door.doorId)) {
    throw new Error(`auto-acquire-consumer: duplicate source ${input.door.doorId}`);
  }
  registerAutoAcquireDoor(consumer.queue, input.door, at);
  ledgerAutoAcquireSource(consumer.bus, {
    sourceId: input.door.doorId,
    lane: input.lane,
    poolLane: input.poolLane,
    requiredTier: input.requiredTier,
  }, at);
}

/** 三写点回填透传:机器侧完成一项回填一项,三写点齐才许点火。 */
export function markAutoAcquireSourceWritePoint(
  consumer: AutoAcquireConsumer,
  sourceId: string,
  point: AutoAcquireWritePoint,
): void {
  markAutoAcquireWritePoint(consumer.bus, sourceId, point);
}

/** 会员开关透传:会员系统唯一控制面,用户与用户 AI 同一开关。 */
export function setAutoAcquireSourceSwitch(
  consumer: AutoAcquireConsumer,
  sourceId: string,
  on: boolean,
): void {
  setAutoAcquireMembershipSwitch(consumer.bus, sourceId, on);
}

export interface AutoAcquireTriggerVerdict extends BusTriggerDecision {
  /** 队列合法门可跑判:unknown 门形/许可未核/目录卡未立恒 false。 */
  queueRunnable: boolean;
}

/**
 * 触发判:队列可跑判先行,不可跑直接 fail-closed 不进总线;
 * 可跑再走总线五闸(总开关/已入账/三写点/会员开关/档位)。
 */
export function triggerAutoAcquireSource(
  consumer: AutoAcquireConsumer,
  input: { sourceId: string; requestedBy: 'user' | 'user-ai'; tier: MembershipTier },
  at: string,
): AutoAcquireTriggerVerdict {
  const queueRunnable = runnableAutoAcquireDoors(consumer.queue)
    .some((d) => d.doorId === input.sourceId);
  if (!queueRunnable) {
    return {
      ignited: false,
      queueRunnable: false,
      reasons: ['队列不可跑:未登记或门形未识别/许可未核/目录卡未立,偏差清单见队列侧'],
    };
  }
  const decision = triggerAutoAcquireViaBus(consumer.bus, input, at);
  return { ...decision, queueRunnable: true };
}

/** 偏差登记透传:三类必修偏差入台账,带证据指针,登记≠已修复。 */
export function registerAutoAcquireSourceDeviation(
  consumer: AutoAcquireConsumer,
  input: AutoAcquireDeviationInput,
  at: string,
): void {
  registerAutoAcquireDeviation(consumer.deviationLedger, input, at);
}

/** 偏差销账透传:须带修复证据指针,重复销/未知项/无证据直接抛。 */
export function resolveAutoAcquireSourceDeviation(
  consumer: AutoAcquireConsumer,
  deviationId: string,
  resolutionEvidenceRef: string,
  at: string,
): void {
  resolveAutoAcquireDeviationEntry(
    consumer.deviationLedger, deviationId, resolutionEvidenceRef, at,
  );
}

export interface AutoAcquireIngestVerdict {
  ingested: number;
  /** 偏差台账关着时为 null,不冒充已验收。 */
  deviationAcceptance: AutoAcquireDeviationAcceptance | null;
  queueDeviationCount: number;
  openBusDeviationCount: number;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 入仓读回+偏差验收同轮判定:目录卡对版才记入仓;
 * 偏差台账开着才给验收判定,关着明标 null 不冒充过验收。
 */
export function ingestAutoAcquireReadbacks(
  consumer: AutoAcquireConsumer,
  readbacks: readonly CatalogReadback[],
): AutoAcquireIngestVerdict {
  const ingested = ingestCatalogReadbacks(consumer.queue, readbacks);
  return {
    ingested,
    deviationAcceptance: consumer.deviationLedger.enabled
      ? judgeAutoAcquireDeviationAcceptance(consumer.deviationLedger)
      : null,
    queueDeviationCount: autoAcquireDeviations(consumer.queue).length,
    openBusDeviationCount: openAutoAcquireDeviations(consumer.bus).length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface AutoAcquireConsumerStatus {
  registeredSources: number;
  runnableSources: number;
  ignitedSources: number;
  queueDeviationCount: number;
  openBusDeviationCount: number;
  openDeviationLedgerCount: number;
  switches: { queue: boolean; busTrigger: boolean; deviationLedger: boolean };
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 消费口径总览:三片计数一处看,真数未翻恒 false/null。 */
export function autoAcquireConsumerStatus(
  consumer: AutoAcquireConsumer,
): AutoAcquireConsumerStatus {
  return {
    registeredSources: consumer.queue.doors.size,
    runnableSources: runnableAutoAcquireDoors(consumer.queue).length,
    ignitedSources: [...consumer.bus.ledger.values()]
      .filter((e) => e.ignitedAt !== null).length,
    queueDeviationCount: autoAcquireDeviations(consumer.queue).length,
    openBusDeviationCount: openAutoAcquireDeviations(consumer.bus).length,
    openDeviationLedgerCount: [...consumer.deviationLedger.entries.values()]
      .filter((e) => e.resolvedAt === null).length,
    switches: {
      queue: consumer.queue.enabled,
      busTrigger: consumer.bus.busTriggerEnabled,
      deviationLedger: consumer.deviationLedger.enabled,
    },
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export const AUTO_ACQUIRE_CONSUMER_SNAPSHOT = {
  flow: 'register-queue+ledger->queue-runnable+bus-trigger-judge->deviation-acceptance->catalog-readback-ingest',
  upgradeRule: 'existing-farm+engine-pipeline-upgraded-to-bus-trigger+membership-switch+deviation-acceptance',
  defaultSwitches: { queue: false, busTrigger: false, deviationLedger: false },
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
