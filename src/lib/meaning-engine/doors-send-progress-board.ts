// 意义引擎送判进度看板口径 · 真接线新功能片 (liudi-new-s3w86-1225, 2026-12-25)
//
// 建在 doors-send-receipt-ledger.ts(逐门回执账本)之上:账本管逐门翻牌,
// 本片管"208 门走到哪一步"的一眼看板——逐状态计数、送达率、闭环率
// 分开报,不拿送达率冒充闭环率,不拿件数冒充完成。
// - 状态四类:awaiting-receipt(等回执)/receipt-matched(回执对上=已送达,
//   双确认未齐)/chain-closed(阿拉丁确认+指挥官验收齐=闭环)/
//   dead-letter(放弃入死信,单列不算送达不算闭环)。
// - 率口径:送达率=(receipt-matched+chain-closed)/总门数,
//   闭环率=chain-closed/总门数;总门数为零两率恒 null 不垫 0/100%。
// - 对账:期望总门数默认钉 208(总览/注册表实盘),实数对不上逐项点名
//   total-mismatch,不凑平;重复门/未知状态/空门名直接抛不双计。
// - 默认看板照回执账本实盘:208 门全 awaiting-receipt,送达 0、闭环 0,
//   两率恒 0,如实报不冒充进度。排除位 7(重复门 6+190 pending)不入看板。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读出数照常,
//   passed 恒 false、放行断言抛。空看板不通过。
// 本片只判读不发出、不碰 D1;delivered=false accepted=false
// price=null chainClosed=false 为全局恒定(看板计数≠全门闭环),真数未翻。

import {
  DOORS_SEND_RECEIPT_LEDGER,
  RECEIPT_LEDGER_SNAPSHOT,
  type DoorsSendReceiptLedger,
} from './doors-send-receipt-ledger';

export type SendProgressStatus =
  | 'awaiting-receipt'
  | 'receipt-matched'
  | 'chain-closed'
  | 'dead-letter';

const STATUSES: ReadonlySet<string> = new Set([
  'awaiting-receipt',
  'receipt-matched',
  'chain-closed',
  'dead-letter',
]);

export interface SendProgressEntry {
  doorId: string;
  status: SendProgressStatus;
}

export interface SendProgressBoard {
  enabled: boolean;
  expectedDoors: number;
  entries: SendProgressEntry[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface CreateProgressBoardOptions {
  enabled?: boolean;
  /** 期望总门数,默认钉总览/注册表实盘 208;可注入新锚点不写死判定。 */
  expectedDoors?: number;
}

export function createSendProgressBoard(
  entries: SendProgressEntry[],
  opts: CreateProgressBoardOptions = {},
): SendProgressBoard {
  const expectedDoors = opts.expectedDoors ?? RECEIPT_LEDGER_SNAPSHOT.overviewDoors;
  if (!Number.isInteger(expectedDoors) || expectedDoors < 1) {
    throw new Error('expectedDoors must be positive integer');
  }
  const seen = new Set<string>();
  for (const e of entries) {
    if (!e.doorId.trim()) throw new Error('progress entry missing doorId');
    if (seen.has(e.doorId)) throw new Error(`duplicate progress entry for door ${e.doorId}`);
    seen.add(e.doorId);
    if (!STATUSES.has(e.status)) throw new Error(`unknown progress status for ${e.doorId}: ${e.status}`);
  }
  return {
    enabled: opts.enabled ?? false,
    expectedDoors,
    entries: entries.map((e) => ({ ...e })),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 照回执账本建看板:逐门状态直取账本,不重造翻牌判定。 */
export function progressBoardFromLedger(
  ledger: DoorsSendReceiptLedger = DOORS_SEND_RECEIPT_LEDGER,
  opts: CreateProgressBoardOptions = {},
): SendProgressBoard {
  return createSendProgressBoard(
    ledger.entries.map((e) => ({ doorId: e.doorId, status: e.status })),
    opts,
  );
}

export interface SendProgressSummary {
  totalDoors: number;
  expectedDoors: number;
  totalMatchesExpected: boolean;
  byStatus: Record<SendProgressStatus, number>;
  deliveredDoors: number;
  chainClosedDoors: number;
  /** 送达率=(receipt-matched+chain-closed)/总门数;空看板恒 null。 */
  deliveredRate: number | null;
  /** 闭环率=chain-closed/总门数;空看板恒 null,不与送达率混称。 */
  chainClosedRate: number | null;
  awaitingDoorIds: string[];
  deadLetterDoorIds: string[];
  blockers: string[];
  passed: boolean;
  emptyNotPass: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function summarizeSendProgress(board: SendProgressBoard): SendProgressSummary {
  const byStatus: Record<SendProgressStatus, number> = {
    'awaiting-receipt': 0,
    'receipt-matched': 0,
    'chain-closed': 0,
    'dead-letter': 0,
  };
  for (const e of board.entries) byStatus[e.status] += 1;
  const totalDoors = board.entries.length;
  const deliveredDoors = byStatus['receipt-matched'] + byStatus['chain-closed'];
  const chainClosedDoors = byStatus['chain-closed'];
  const totalMatchesExpected = totalDoors === board.expectedDoors;
  const blockers: string[] = [];
  if (!board.enabled) blockers.push('disabled');
  if (totalDoors === 0) blockers.push('empty-board');
  if (!totalMatchesExpected) {
    blockers.push(`total-mismatch:${totalDoors}!=${board.expectedDoors}`);
  }
  if (byStatus['awaiting-receipt'] > 0) blockers.push(`awaiting-receipt:${byStatus['awaiting-receipt']}`);
  if (byStatus['receipt-matched'] > 0) blockers.push(`awaiting-dual-confirmation:${byStatus['receipt-matched']}`);
  if (byStatus['dead-letter'] > 0) blockers.push(`dead-letter:${byStatus['dead-letter']}`);
  return {
    totalDoors,
    expectedDoors: board.expectedDoors,
    totalMatchesExpected,
    byStatus,
    deliveredDoors,
    chainClosedDoors,
    deliveredRate: totalDoors === 0 ? null : deliveredDoors / totalDoors,
    chainClosedRate: totalDoors === 0 ? null : chainClosedDoors / totalDoors,
    awaitingDoorIds: board.entries.filter((e) => e.status === 'awaiting-receipt').map((e) => e.doorId),
    deadLetterDoorIds: board.entries.filter((e) => e.status === 'dead-letter').map((e) => e.doorId),
    blockers,
    passed:
      board.enabled &&
      totalMatchesExpected &&
      totalDoors > 0 &&
      chainClosedDoors === totalDoors,
    emptyNotPass: totalDoors === 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 全门闭环放行断言:未过抛并逐项点名挡因,关着恒抛。 */
export function assertSendProgressComplete(board: SendProgressBoard): SendProgressSummary {
  const s = summarizeSendProgress(board);
  if (!s.passed) {
    throw new Error(`send progress not complete: ${s.blockers.join(', ') || 'not-all-chain-closed'}`);
  }
  return s;
}

/** 默认看板快照(2026-12-25):208 门全等回执,送达 0、闭环 0,两率恒 0,真数未翻。 */
export const SEND_PROGRESS_BOARD_SNAPSHOT = {
  snapshotAt: RECEIPT_LEDGER_SNAPSHOT.snapshotAt,
  totalDoors: 208,
  expectedDoors: 208,
  awaitingReceipt: 208,
  receiptMatched: 0,
  chainClosedDoors: 0,
  deadLetter: 0,
  deliveredDoors: 0,
  deliveredRate: 0,
  chainClosedRate: 0,
  excludedSlots: RECEIPT_LEDGER_SNAPSHOT.excludedSlots,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
