// 意义引擎真接线 · gw 回执对账片 (掌舵人2026-12-25 14:38令开始真接线 · liudi-real-s3w5-1225)
// 逐门回执账本:送判包发出前先登记期望(doorId+期望 sha256),gw 回执回来后对账——
// eventId 非空且回执 sha256 与期望 sha256 全等,才翻该门 delivered(ready≠delivered);
// 阿拉丁确认与指挥官验收再齐,才翻该门 chainClosed,缺一不翻、不垫数。
// 幂等:同一回执(doorId+eventId+sha256+两确认位)重复入账原样返回、不双计;
// 同 eventId 绑不同门/不同 sha 冲突抛;确认位只许 false→true 升级,回退抛。
// 默认账本照 doors-registry 快照登记全部小门,期望 sha 尚未登记(null):
// 无期望 sha 的门收到回执也无法对账、直接抛,delivered 恒 0,不冒充已发出。
// 重复门 96/138/139/143/145/172 与 190 pending 在 excludedSlots 单列,不入账。
// 本片只对账不真发出:不调 gw、不碰 D1。delivered=false accepted=false price=null
// chainClosed=false 为全局恒定(逐门翻牌≠全门闭环),未验收未定价。
// 回执账本刷新片 liudi-real-s3w78-1225(2026-12-25 16:58 CST):对实盘快照钉数——
// 总览已扩接 208 门(第十七批落盘)=真链 import 208+send-judge 路径 0,未接 0;
// 注册表名单 208=208+0,待追平 0;
// 账本登记全 208 件期望位,delivered/chainClosed 恒 0。并行 churn:注册表追平/扩接再推进后
// 须再刷新本快照,test 对注册表对账漂移即红,不冒充已登记期望/已送达。

import { DOORS_REGISTRY, type DoorsRegistry } from './doors-registry';

export type SendReceiptStatus = 'awaiting-receipt' | 'receipt-matched' | 'chain-closed';

export interface SendExpectation {
  doorId: string;
  /** 送判包/目录卡期望 sha256;null=尚未登记,收到回执无法对账。 */
  expectedSha256: string | null;
}

export interface GwSendReceipt {
  doorId: string;
  eventId: string;
  sha256: string;
  aladdinConfirmed: boolean;
  commanderAccepted: boolean;
  receivedAt?: string;
}

export interface SendReceiptEntry {
  doorId: string;
  expectedSha256: string | null;
  status: SendReceiptStatus;
  delivered: boolean;
  chainClosed: boolean;
  receipt: GwSendReceipt | null;
}

export interface DoorsSendReceiptLedger {
  kind: 'meaning-engine-doors-send-receipt-ledger';
  snapshotAt: string;
  entries: SendReceiptEntry[];
  excludedDoorNumbers: number[];
  totals: {
    doors: number;
    awaitingReceipt: number;
    receiptMatched: number;
    delivered: number;
    chainClosed: number;
    excludedSlots: number;
  };
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface ReconcileSummary {
  ledger: DoorsSendReceiptLedger;
  applied: number;
  duplicates: number;
  mismatches: { doorId: string; eventId: string; reason: string }[];
}

const SHA_RE = /^[0-9a-f]{64}$/;

function totalsOf(entries: SendReceiptEntry[], excludedSlots: number): DoorsSendReceiptLedger['totals'] {
  return {
    doors: entries.length,
    awaitingReceipt: entries.filter((e) => e.status === 'awaiting-receipt').length,
    receiptMatched: entries.filter((e) => e.status === 'receipt-matched').length,
    delivered: entries.filter((e) => e.delivered).length,
    chainClosed: entries.filter((e) => e.chainClosed).length,
    excludedSlots,
  };
}

function withEntries(
  ledger: DoorsSendReceiptLedger,
  entries: SendReceiptEntry[],
): DoorsSendReceiptLedger {
  return { ...ledger, entries, totals: totalsOf(entries, ledger.excludedDoorNumbers.length) };
}

/**
 * 建账:默认照注册表快照登记全部小门(期望 sha=null,未登记不冒充);
 * 传 expectations 则按期望清单建账,doorId 重复/期望 sha 格式错直接抛。
 */
export function createSendReceiptLedger(
  expectations?: SendExpectation[],
  registry: DoorsRegistry = DOORS_REGISTRY,
): DoorsSendReceiptLedger {
  const excludedDoorNumbers = registry.excludedSlots
    .map((s) => s.doorNumber)
    .filter((n): n is number => n !== null)
    .sort((a, b) => a - b);
  const excludedIds = new Set(registry.excludedSlots.map((s) => s.id));
  const list: SendExpectation[] =
    expectations ?? registry.entries.map((e) => ({ doorId: e.id, expectedSha256: null }));
  const seen = new Set<string>();
  for (const exp of list) {
    if (!exp.doorId) throw new Error('expectation missing doorId');
    if (seen.has(exp.doorId)) throw new Error(`duplicate expectation for door ${exp.doorId}`);
    seen.add(exp.doorId);
    if (excludedIds.has(exp.doorId)) {
      throw new Error(`excluded door ${exp.doorId} must not enter receipt ledger`);
    }
    if (exp.expectedSha256 !== null && !SHA_RE.test(exp.expectedSha256)) {
      throw new Error(`expectedSha256 for door ${exp.doorId} must be 64 hex or null`);
    }
  }
  const entries: SendReceiptEntry[] = list.map((exp) => ({
    doorId: exp.doorId,
    expectedSha256: exp.expectedSha256,
    status: 'awaiting-receipt',
    delivered: false,
    chainClosed: false,
    receipt: null,
  }));
  return {
    kind: 'meaning-engine-doors-send-receipt-ledger',
    snapshotAt: registry.snapshotAt,
    entries,
    excludedDoorNumbers,
    totals: totalsOf(entries, excludedDoorNumbers.length),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function sameReceipt(a: GwSendReceipt, b: GwSendReceipt): boolean {
  return (
    a.doorId === b.doorId &&
    a.eventId === b.eventId &&
    a.sha256 === b.sha256 &&
    a.aladdinConfirmed === b.aladdinConfirmed &&
    a.commanderAccepted === b.commanderAccepted
  );
}

/**
 * 入账一封 gw 回执(严格版,任一对不上抛、账本不翻):
 * 未知门/无期望 sha/sha 不全等/eventId 空或格式错 → 抛;
 * event+sha 对上翻该门 delivered;阿拉丁确认+指挥官验收齐才翻 chainClosed,缺一停在 receipt-matched;
 * 同一回执重复入账幂等原样返回;同 eventId 已绑别的门/sha 冲突抛;
 * 已入账回执的确认位只许 false→true 升级(分段确认),true→false 回退抛。
 */
export function applySendReceipt(
  ledger: DoorsSendReceiptLedger,
  receipt: GwSendReceipt,
): DoorsSendReceiptLedger {
  if (!receipt.eventId) throw new Error('receipt missing eventId, delivered stays false');
  if (!SHA_RE.test(receipt.sha256)) {
    throw new Error('receipt sha256 must be 64 hex, delivered stays false');
  }
  const idx = ledger.entries.findIndex((e) => e.doorId === receipt.doorId);
  if (idx < 0) throw new Error(`unknown door ${receipt.doorId}, receipt not booked`);
  const boundElsewhere = ledger.entries.find(
    (e) => e.doorId !== receipt.doorId && e.receipt?.eventId === receipt.eventId,
  );
  if (boundElsewhere) {
    throw new Error(
      `eventId ${receipt.eventId} already bound to door ${boundElsewhere.doorId}, conflict`,
    );
  }
  const cur = ledger.entries[idx];
  if (cur.expectedSha256 === null) {
    throw new Error(
      `door ${receipt.doorId} has no expected sha256 registered, cannot reconcile, delivered stays false`,
    );
  }
  if (receipt.sha256 !== cur.expectedSha256) {
    throw new Error(
      `receipt sha256 mismatch for door ${receipt.doorId}, delivered stays false`,
    );
  }
  if (cur.receipt) {
    if (sameReceipt(cur.receipt, receipt)) return ledger; // 幂等:重复回执不双计
    if (cur.receipt.eventId !== receipt.eventId) {
      throw new Error(
        `door ${receipt.doorId} already booked eventId ${cur.receipt.eventId}, conflict ${receipt.eventId}`,
      );
    }
    if (
      (cur.receipt.aladdinConfirmed && !receipt.aladdinConfirmed) ||
      (cur.receipt.commanderAccepted && !receipt.commanderAccepted)
    ) {
      throw new Error(`confirmation regression for door ${receipt.doorId} not allowed`);
    }
  }
  const chainClosed = receipt.aladdinConfirmed && receipt.commanderAccepted;
  const entry: SendReceiptEntry = {
    ...cur,
    status: chainClosed ? 'chain-closed' : 'receipt-matched',
    delivered: true,
    chainClosed,
    receipt: { ...receipt },
  };
  return withEntries(
    ledger,
    ledger.entries.map((e, i) => (i === idx ? entry : e)),
  );
}

/**
 * 批量对账:逐封入账,重复回执计 duplicates 不双计,
 * 对不上的计 mismatches 并留原因(不翻牌、不中断整批),其余照常入账。
 */
export function reconcileSendReceipts(
  ledger: DoorsSendReceiptLedger,
  receipts: GwSendReceipt[],
): ReconcileSummary {
  let current = ledger;
  let applied = 0;
  let duplicates = 0;
  const mismatches: ReconcileSummary['mismatches'] = [];
  for (const receipt of receipts) {
    try {
      const next = applySendReceipt(current, receipt);
      if (next === current) duplicates += 1;
      else applied += 1;
      current = next;
    } catch (err) {
      mismatches.push({
        doorId: receipt.doorId,
        eventId: receipt.eventId,
        reason: err instanceof Error ? err.message : String(err),
      });
    }
  }
  return { ledger: current, applied, duplicates, mismatches };
}

/** 回执账本刷新快照(2026-12-25 16:58 CST):总览 208 门/注册表 208 门对账钉数,真数未翻。 */
export const RECEIPT_LEDGER_SNAPSHOT = {
  snapshotAt: '2026-12-25T16:58:00+08:00',
  overviewDoors: 208,
  overviewWiredTrueChain: 208,
  overviewUnwiredTrueChain: 0,
  registryDoors: 208,
  wiredTrueChain: 208,
  viaSendJudgeOnly: 0,
  pendingRegistryDoors: 0,
  trueChainFiles: 208,
  unwiredTrueChain: 0,
  ledgerDoors: 208,
  awaitingReceipt: 208,
  delivered: 0,
  chainClosed: 0,
  excludedSlots: 7,
  accepted: false,
  price: null,
} as const;

export const DOORS_SEND_RECEIPT_LEDGER: DoorsSendReceiptLedger = createSendReceiptLedger();
