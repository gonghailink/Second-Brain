// 意义引擎真接线 · 送判期望 sha 消费片 (掌舵人2026-12-25 14:38令开始真接线 · liudi-real-s3w9-1225)
// 把期望 sha 登记表(doors-expected-sha-registry)接进 gw 回执账本
// (doors-send-receipt-ledger)对账:总览逐门 sha → 期望清单 → 建账 → 回执入账。
// - 已登记 sha 的门:回执 eventId 非空且 sha 全等才翻该门 delivered;
//   阿拉丁确认+指挥官验收齐才翻该门 chainClosed,缺一停在 receipt-matched。
// - 未登记 sha(null)的门:收到回执无法对账,计 mismatch 留原因,不翻牌不垫数。
// - 重复回执幂等计 duplicates 不双计;未知门/sha 不等计 mismatches 不中断整批。
// 本片只对账不真发出:不调 gw、不碰 D1、不开写门开关。
// delivered=false accepted=false price=null chainClosed=false 为全局恒定:
// 逐门翻牌≠全门送达≠闭环≠验收,未定价。

import {
  buildDoorsExpectedShaRegistry,
  EXPECTED_SHA_SNAPSHOT,
  expectedShaExpectations,
  registerExpectedShaFromOverview,
  type DoorsExpectedShaRegistry,
} from './doors-expected-sha-registry';

/** 消费片实盘快照钉数:与期望 sha 登记表同源(注册表已追平总览 204=199+5,未接 9,pendingRegistryDoors=0)。 */
export const EXPECTED_SHA_CONSUMER_SNAPSHOT = EXPECTED_SHA_SNAPSHOT;
import type { DoorsOverview } from './doors-overview';
import { DOORS_REGISTRY, type DoorsRegistry } from './doors-registry';
import {
  createSendReceiptLedger,
  reconcileSendReceipts,
  type DoorsSendReceiptLedger,
  type GwSendReceipt,
  type ReconcileSummary,
} from './doors-send-receipt-ledger';

export interface DoorsSendExpectedShaConsumer {
  kind: 'meaning-engine-doors-send-expected-sha-consumer';
  snapshotAt: string;
  expectedSha: DoorsExpectedShaRegistry;
  ledger: DoorsSendReceiptLedger;
  totals: {
    doors: number;
    registeredSha: number;
    unregisteredSha: number;
    awaitingReceipt: number;
    receiptMatched: number;
    deliveredDoors: number;
    chainClosedDoors: number;
    excludedSlots: number;
  };
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface ConsumeReceiptsSummary {
  consumer: DoorsSendExpectedShaConsumer;
  applied: number;
  duplicates: number;
  mismatches: ReconcileSummary['mismatches'];
}

function wrap(
  expectedSha: DoorsExpectedShaRegistry,
  ledger: DoorsSendReceiptLedger,
): DoorsSendExpectedShaConsumer {
  return {
    kind: 'meaning-engine-doors-send-expected-sha-consumer',
    snapshotAt: expectedSha.snapshotAt,
    expectedSha,
    ledger,
    totals: {
      doors: ledger.totals.doors,
      registeredSha: expectedSha.totals.registeredSha,
      unregisteredSha: expectedSha.totals.unregisteredSha,
      awaitingReceipt: ledger.totals.awaitingReceipt,
      receiptMatched: ledger.totals.receiptMatched,
      deliveredDoors: ledger.totals.delivered,
      chainClosedDoors: ledger.totals.chainClosed,
      excludedSlots: ledger.totals.excludedSlots,
    },
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 以期望 sha 登记表建消费账本:期望清单原样入账,未登记 null 不垫数。 */
export function createExpectedShaConsumer(
  expectedSha: DoorsExpectedShaRegistry,
  registry: DoorsRegistry = DOORS_REGISTRY,
): DoorsSendExpectedShaConsumer {
  const ledger = createSendReceiptLedger(expectedShaExpectations(expectedSha), registry);
  return wrap(expectedSha, ledger);
}

/** 默认消费账本:无总览供数时期望 sha 全 null,任何回执都无法对账翻牌。 */
export function createDefaultExpectedShaConsumer(
  registry: DoorsRegistry = DOORS_REGISTRY,
): DoorsSendExpectedShaConsumer {
  return createExpectedShaConsumer(buildDoorsExpectedShaRegistry(registry), registry);
}

/** 总览供数建消费账本:已接门登记 sha,未接门恒 null。 */
export function createExpectedShaConsumerFromOverview(
  overview: DoorsOverview,
  registry: DoorsRegistry = DOORS_REGISTRY,
): DoorsSendExpectedShaConsumer {
  return createExpectedShaConsumer(
    registerExpectedShaFromOverview(overview, registry),
    registry,
  );
}

/**
 * 消费一批 gw 回执对账:重复计 duplicates、对不上计 mismatches 留原因,
 * 其余入账翻逐门 delivered/chainClosed;全局 delivered/chainClosed 恒 false。
 */
export function consumeSendReceipts(
  consumer: DoorsSendExpectedShaConsumer,
  receipts: GwSendReceipt[],
): ConsumeReceiptsSummary {
  const summary = reconcileSendReceipts(consumer.ledger, receipts);
  return {
    consumer: wrap(consumer.expectedSha, summary.ledger),
    applied: summary.applied,
    duplicates: summary.duplicates,
    mismatches: summary.mismatches,
  };
}
