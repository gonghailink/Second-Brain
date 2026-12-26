// 意义引擎真接线 · 送判回执对账口径片 (掌舵人2026-12-25 14:38令开始真接线 ·
// liudi-new-s3w80-1225 新功能片,停轮刷快照)
//
// 与回执账本片(doors-send-receipt-ledger)的分工:账本管逐门登记与翻牌本身,
// 本片管对账这一动作的口径——一整批 gw 回执进来,逐封给出结局分类、冲突与
// 回退单列成偏差、整批落判定,不许把对不上的回执悄悄吞掉或垫成已送达:
// - 翻牌口径不变:eventId 非空且回执 sha256 与期望 sha256 全等,才翻该门
//   delivered(ready≠delivered);阿拉丁确认+指挥官验收双确认齐,才翻该门
//   chainClosed,缺一停在 delivered,不垫数。
// - 结局九类逐封留痕:delivered / chain-closed / duplicate(幂等重复,不双计)/
//   sha-mismatch / unknown-door / no-expectation(期望 sha 未登记无法对账)/
//   event-conflict(同 eventId 绑别门,或同门已绑别的 eventId)/
//   confirmation-regression(确认位 true→false 回退)/ invalid-receipt
//   (eventId 空或 sha 格式错)。坏结局只记偏差不翻牌、不中断整批,其余照常入账;
//   批内逐封顺序入账,后封看得见前封的翻牌(分段确认靠这个)。
// - 整批判定:至少一封真入账(delivered/chain-closed)且坏结局为零才算
//   reconciled-clean;空批、全重复、任一坏结局在账,一律 blocked 并列原因
//   (空批≠对账通过,重复≠新送达)。全门 chainClosed 单独报 allChainClosed,
//   不与整批判定混称。
// - 默认关 fail-closed:enabled 默认 false,关着对账/判定断言直接抛,回执一封
//   都不入账。本片只对账不真发出:不调 gw、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false 为
//   全局恒定(逐门翻牌≠全门送达闭环),未验收未定价。

import {
  applySendReceipt,
  type DoorsSendReceiptLedger,
  type GwSendReceipt,
} from './doors-send-receipt-ledger';

export type ReceiptReconcileOutcomeKind =
  | 'delivered'
  | 'chain-closed'
  | 'duplicate'
  | 'sha-mismatch'
  | 'unknown-door'
  | 'no-expectation'
  | 'event-conflict'
  | 'confirmation-regression'
  | 'invalid-receipt';

const BAD_KINDS: ReadonlySet<ReceiptReconcileOutcomeKind> = new Set([
  'sha-mismatch',
  'unknown-door',
  'no-expectation',
  'event-conflict',
  'confirmation-regression',
  'invalid-receipt',
]);

export interface ReceiptReconcileOutcome {
  doorId: string;
  eventId: string;
  kind: ReceiptReconcileOutcomeKind;
  detail: string;
  /** 该封处理后此门的翻牌状态;未知门恒 false。 */
  deliveredAfter: boolean;
  chainClosedAfter: boolean;
}

export interface ReceiptReconcileState {
  kind: 'meaning-engine-doors-send-receipt-reconcile';
  enabled: boolean;
  ledger: DoorsSendReceiptLedger;
  outcomes: ReceiptReconcileOutcome[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface ReceiptReconcileVerdict {
  verdict: 'reconciled-clean' | 'blocked';
  reasons: string[];
  counts: Record<ReceiptReconcileOutcomeKind, number>;
  applied: number;
  badOutcomes: number;
  ledgerDelivered: number;
  ledgerChainClosed: number;
  ledgerDoors: number;
  allChainClosed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const SHA_RE = /^[0-9a-f]{64}$/;

export function createReceiptReconcileState(
  ledger: DoorsSendReceiptLedger,
  opts?: { enabled?: boolean },
): ReceiptReconcileState {
  return {
    kind: 'meaning-engine-doors-send-receipt-reconcile',
    enabled: opts?.enabled ?? false,
    ledger,
    outcomes: [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(state: ReceiptReconcileState): void {
  if (!state.enabled) {
    throw new Error('receipt reconcile disabled (default off, fail-closed), nothing booked');
  }
}

/**
 * 入账前分类:照账本同一套规则预判结局,冲突/回退/mismatch 各归各的偏差类,
 * 不靠解析抛错文案。返回 null 表示可真入账(delivered 或 chain-closed)。
 */
function classifyBad(
  ledger: DoorsSendReceiptLedger,
  receipt: GwSendReceipt,
): { kind: ReceiptReconcileOutcomeKind; detail: string } | null {
  if (!receipt.eventId || !SHA_RE.test(receipt.sha256)) {
    return { kind: 'invalid-receipt', detail: 'eventId empty or sha256 not 64 hex' };
  }
  const entry = ledger.entries.find((e) => e.doorId === receipt.doorId);
  if (!entry) return { kind: 'unknown-door', detail: `door ${receipt.doorId} not in ledger` };
  const boundElsewhere = ledger.entries.find(
    (e) => e.doorId !== receipt.doorId && e.receipt?.eventId === receipt.eventId,
  );
  if (boundElsewhere) {
    return {
      kind: 'event-conflict',
      detail: `eventId ${receipt.eventId} already bound to door ${boundElsewhere.doorId}`,
    };
  }
  if (entry.expectedSha256 === null) {
    return {
      kind: 'no-expectation',
      detail: `door ${receipt.doorId} has no expected sha256 registered`,
    };
  }
  if (receipt.sha256 !== entry.expectedSha256) {
    return { kind: 'sha-mismatch', detail: `receipt sha256 != expected for door ${receipt.doorId}` };
  }
  if (entry.receipt) {
    const cur = entry.receipt;
    if (
      cur.eventId === receipt.eventId &&
      cur.sha256 === receipt.sha256 &&
      cur.aladdinConfirmed === receipt.aladdinConfirmed &&
      cur.commanderAccepted === receipt.commanderAccepted
    ) {
      return { kind: 'duplicate', detail: 'same receipt already booked, idempotent' };
    }
    if (cur.eventId !== receipt.eventId) {
      return {
        kind: 'event-conflict',
        detail: `door ${receipt.doorId} already booked eventId ${cur.eventId}`,
      };
    }
    if (
      (cur.aladdinConfirmed && !receipt.aladdinConfirmed) ||
      (cur.commanderAccepted && !receipt.commanderAccepted)
    ) {
      return {
        kind: 'confirmation-regression',
        detail: `confirmation true->false regression for door ${receipt.doorId}`,
      };
    }
  }
  return null;
}

/**
 * 整批对账:逐封顺序处理,好封真入账翻牌,坏封/重复只留结局痕不翻牌不中断。
 * 关着直接抛、整批一封不入。原 state 不动,返回新 state(结局累积留痕)。
 */
export function reconcileReceiptBatch(
  state: ReceiptReconcileState,
  receipts: GwSendReceipt[],
): ReceiptReconcileState {
  assertEnabled(state);
  let ledger = state.ledger;
  const outcomes: ReceiptReconcileOutcome[] = [...state.outcomes];
  for (const receipt of receipts) {
    const bad = classifyBad(ledger, receipt);
    if (bad) {
      const entry = ledger.entries.find((e) => e.doorId === receipt.doorId);
      outcomes.push({
        doorId: receipt.doorId,
        eventId: receipt.eventId,
        kind: bad.kind,
        detail: bad.detail,
        deliveredAfter: entry?.delivered ?? false,
        chainClosedAfter: entry?.chainClosed ?? false,
      });
      continue;
    }
    ledger = applySendReceipt(ledger, receipt);
    const entry = ledger.entries.find((e) => e.doorId === receipt.doorId);
    const closed = entry?.chainClosed ?? false;
    outcomes.push({
      doorId: receipt.doorId,
      eventId: receipt.eventId,
      kind: closed ? 'chain-closed' : 'delivered',
      detail: closed
        ? 'event+sha matched, aladdin+commander both confirmed'
        : 'event+sha matched, dual confirmation not yet complete',
      deliveredAfter: entry?.delivered ?? false,
      chainClosedAfter: closed,
    });
  }
  return { ...state, ledger, outcomes };
}

/** 单封对账:整批口径的单封版,结局分类与翻牌规则完全一致。 */
export function reconcileOneReceipt(
  state: ReceiptReconcileState,
  receipt: GwSendReceipt,
): ReceiptReconcileState {
  return reconcileReceiptBatch(state, [receipt]);
}

function emptyCounts(): Record<ReceiptReconcileOutcomeKind, number> {
  return {
    delivered: 0,
    'chain-closed': 0,
    duplicate: 0,
    'sha-mismatch': 0,
    'unknown-door': 0,
    'no-expectation': 0,
    'event-conflict': 0,
    'confirmation-regression': 0,
    'invalid-receipt': 0,
  };
}

/**
 * 整批判定:真入账≥1 且坏结局=0 才 reconciled-clean;
 * 空批/全重复/任一坏结局/开关关着,一律 blocked 并逐条列原因。
 */
export function receiptReconcileVerdict(state: ReceiptReconcileState): ReceiptReconcileVerdict {
  const counts = emptyCounts();
  for (const o of state.outcomes) counts[o.kind] += 1;
  const applied = counts.delivered + counts['chain-closed'];
  const badOutcomes = state.outcomes.filter((o) => BAD_KINDS.has(o.kind)).length;
  const reasons: string[] = [];
  if (!state.enabled) reasons.push('reconcile disabled (default off)');
  if (state.outcomes.length === 0) reasons.push('empty batch: no receipt reconciled');
  if (state.outcomes.length > 0 && applied === 0) {
    reasons.push('no receipt newly applied (duplicates/bad only)');
  }
  for (const kind of BAD_KINDS) {
    if (counts[kind] > 0) reasons.push(`${kind} x${counts[kind]} unreconciled`);
  }
  const totals = state.ledger.totals;
  return {
    verdict: reasons.length === 0 ? 'reconciled-clean' : 'blocked',
    reasons,
    counts,
    applied,
    badOutcomes,
    ledgerDelivered: totals.delivered,
    ledgerChainClosed: totals.chainClosed,
    ledgerDoors: totals.doors,
    allChainClosed: totals.doors > 0 && totals.chainClosed === totals.doors,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 放行断言:判定不 clean 直接抛并带原因,不许拿 blocked 当对账通过。 */
export function assertReceiptReconcileClean(state: ReceiptReconcileState): ReceiptReconcileVerdict {
  assertEnabled(state);
  const verdict = receiptReconcileVerdict(state);
  if (verdict.verdict !== 'reconciled-clean') {
    throw new Error(`receipt reconcile blocked: ${verdict.reasons.join('; ')}`);
  }
  return verdict;
}
