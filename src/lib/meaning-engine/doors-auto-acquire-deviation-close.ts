// 数据源自动化获取偏差销账口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收,增源只改队列不再逐源手工派单,
//  指挥官只验收偏差 · liudi-new-s5w164-1225)
//
// 与偏差台账(deviation-ledger)/修复(deviation-repair)/验收
// (deviation-accept)/确认台账(ack-ledger)的分工:台账管登记计数,修复片管
// 证据槽交齐,验收片管指挥官逐项销,确认台账管催促冻结,本片管最后一段
// 「销账关单」本身——修复交齐≠验收通过≠销账,三段不许跳:
// - 状态机:open -> repair-ready(修复交齐待验) -> accepted(指挥官验收)
//   -> closed(销账关单);验收打回 rejected 回到 open 并记打回账;
//   closed 后发现回归可 reopened 回到 open,历史关单账不删、重开次数如实报。
// - 销账硬门:只有 accepted 能销,open/repair-ready 直接销抛;销账须带
//   关单证据指针与关单人,关单人不得是修复人(自修自销不算销);
//   批量一键全销不提供,逐项点名才算数。
// - 关单理由四类分账:verified-fixed(验过已修)/ duplicate-of(重复偏差,
//   须指明正本偏差 id 且正本须在账)/ invalid-report(误报,须裁定证据)/
//   wontfix-ruled(不修,须裁定证据);误报/不修无裁定证据恒不许销,
//   不拿关单把偏差悄悄抹掉。
// - 重开硬门:只有 closed 能重开,须带回归证据指针与重开人;重开后
//   修复/验收账清零须重走三段,旧关单记录保留在 history 不覆盖。
// - 汇总:逐态计数+未销逐项点名+关单理由分账;清单非空且逐项 closed
//   才 allClosed,空清单恒不通过(无登记≠已销清)。
// - 默认关 fail-closed:enabled 默认 false,关着登记/交修复/验收/销账/
//   重开直接抛,汇总只读出数但 allClosed 恒 false。本片纯内存口径模型,
//   不真修、不真抓取、不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   accepted=false 指本片模型未被指挥官验收,与逐项验收状态是两回事。
//   220/221/222 为指挥官报数,本席未独立核验,不进销账判定。

import type { AutoAcquireDeviationLedgerKind } from './doors-auto-acquire-deviation-ledger';

export type AutoAcquireDeviationCloseKind = AutoAcquireDeviationLedgerKind;

export type AutoAcquireDeviationCloseState =
  | 'open'
  | 'repair-ready'
  | 'accepted'
  | 'closed';

export type AutoAcquireDeviationCloseReason =
  | 'verified-fixed'
  | 'duplicate-of'
  | 'invalid-report'
  | 'wontfix-ruled';

export interface AutoAcquireDeviationCloseInput {
  /** 偏差唯一 id;重复登记直接抛。 */
  deviationId: string;
  kind: AutoAcquireDeviationCloseKind;
  sourceId: string;
  detail: string;
  /** 偏差证据指针;空串不登记。 */
  evidenceRef: string;
}

export interface AutoAcquireDeviationCloseRecord {
  closedAt: string;
  closedBy: string;
  reason: AutoAcquireDeviationCloseReason;
  closeEvidenceRef: string;
  duplicateOfId: string | null;
  rulingRef: string | null;
}

export interface AutoAcquireDeviationReopenRecord {
  reopenedAt: string;
  reopenedBy: string;
  regressionEvidenceRef: string;
}

export interface AutoAcquireDeviationCloseEntry
  extends AutoAcquireDeviationCloseInput {
  state: AutoAcquireDeviationCloseState;
  registeredAt: string;
  repairEvidenceRef: string | null;
  repairedBy: string | null;
  repairReadyAt: string | null;
  acceptedBy: string | null;
  acceptEvidenceRef: string | null;
  acceptedAt: string | null;
  rejectCount: number;
  lastRejectReason: string | null;
  /** 当前关单记录;未销/重开后为 null,旧记录进 closeHistory 不删。 */
  closeRecord: AutoAcquireDeviationCloseRecord | null;
  closeHistory: AutoAcquireDeviationCloseRecord[];
  reopenHistory: AutoAcquireDeviationReopenRecord[];
}

export interface AutoAcquireDeviationCloseBook {
  enabled: boolean;
  entries: Map<string, AutoAcquireDeviationCloseEntry>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireDeviationCloseSummary {
  total: number;
  open: number;
  repairReady: number;
  acceptedCount: number;
  closed: number;
  reopenedTotal: number;
  /** 清单非空、开关开且逐项 closed 才 true;空清单/关着恒 false。 */
  allClosed: boolean;
  /** 未销逐项点名(状态一并报),给指挥官只验收偏差。 */
  unclosed: { deviationId: string; state: AutoAcquireDeviationCloseState }[];
  byCloseReason: Record<AutoAcquireDeviationCloseReason, number>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const CLOSE_REASONS: readonly AutoAcquireDeviationCloseReason[] = [
  'verified-fixed',
  'duplicate-of',
  'invalid-report',
  'wontfix-ruled',
];

export function createAutoAcquireDeviationCloseBook(
  enabled = false,
): AutoAcquireDeviationCloseBook {
  return {
    enabled,
    entries: new Map(),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(book: AutoAcquireDeviationCloseBook): void {
  if (!book.enabled) {
    throw new Error('auto-acquire-deviation-close-disabled');
  }
}

function getEntry(
  book: AutoAcquireDeviationCloseBook,
  deviationId: string,
): AutoAcquireDeviationCloseEntry {
  const entry = book.entries.get(deviationId);
  if (!entry) {
    throw new Error(`auto-acquire-deviation-close-unknown:${deviationId}`);
  }
  return entry;
}

export function registerAutoAcquireDeviationForClose(
  book: AutoAcquireDeviationCloseBook,
  input: AutoAcquireDeviationCloseInput,
  at: string,
): AutoAcquireDeviationCloseEntry {
  assertEnabled(book);
  if (!input.deviationId || !input.sourceId || !input.detail) {
    throw new Error('auto-acquire-deviation-close-incomplete');
  }
  if (!input.evidenceRef) {
    throw new Error('auto-acquire-deviation-close-evidence-required');
  }
  if (book.entries.has(input.deviationId)) {
    throw new Error(
      `auto-acquire-deviation-close-duplicate:${input.deviationId}`,
    );
  }
  const entry: AutoAcquireDeviationCloseEntry = {
    ...input,
    state: 'open',
    registeredAt: at,
    repairEvidenceRef: null,
    repairedBy: null,
    repairReadyAt: null,
    acceptedBy: null,
    acceptEvidenceRef: null,
    acceptedAt: null,
    rejectCount: 0,
    lastRejectReason: null,
    closeRecord: null,
    closeHistory: [],
    reopenHistory: [],
  };
  book.entries.set(input.deviationId, entry);
  return entry;
}

/** 交修复:open 才许交,须修复证据+修复人;交齐只到 repair-ready 待验。 */
export function submitAutoAcquireDeviationCloseRepair(
  book: AutoAcquireDeviationCloseBook,
  deviationId: string,
  repairedBy: string,
  repairEvidenceRef: string,
  at: string,
): AutoAcquireDeviationCloseEntry {
  assertEnabled(book);
  const entry = getEntry(book, deviationId);
  if (entry.state !== 'open') {
    throw new Error(
      `auto-acquire-deviation-close-repair-not-open:${deviationId}:${entry.state}`,
    );
  }
  if (!repairedBy) {
    throw new Error('auto-acquire-deviation-close-repairer-required');
  }
  if (!repairEvidenceRef) {
    throw new Error('auto-acquire-deviation-close-repair-evidence-required');
  }
  entry.state = 'repair-ready';
  entry.repairedBy = repairedBy;
  entry.repairEvidenceRef = repairEvidenceRef;
  entry.repairReadyAt = at;
  return entry;
}

/**
 * 指挥官验收:repair-ready 才许验,验收人角色须 commander 且不得是修复人;
 * 通过到 accepted(仍未销账),打回回 open 并记打回账、清修复账重走。
 */
export function acceptAutoAcquireDeviationForClose(
  book: AutoAcquireDeviationCloseBook,
  deviationId: string,
  acceptedBy: string,
  acceptorRole: string,
  verdict: 'pass' | 'reject',
  acceptEvidenceRef: string,
  at: string,
  rejectReason?: string,
): AutoAcquireDeviationCloseEntry {
  assertEnabled(book);
  const entry = getEntry(book, deviationId);
  if (entry.state !== 'repair-ready') {
    throw new Error(
      `auto-acquire-deviation-close-accept-not-ready:${deviationId}:${entry.state}`,
    );
  }
  if (acceptorRole !== 'commander') {
    throw new Error(
      `auto-acquire-deviation-close-acceptor-not-commander:${acceptorRole}`,
    );
  }
  if (!acceptedBy || acceptedBy === entry.repairedBy) {
    throw new Error('auto-acquire-deviation-close-self-accept-forbidden');
  }
  if (!acceptEvidenceRef) {
    throw new Error('auto-acquire-deviation-close-accept-evidence-required');
  }
  if (verdict === 'reject') {
    if (!rejectReason) {
      throw new Error('auto-acquire-deviation-close-reject-reason-required');
    }
    entry.state = 'open';
    entry.rejectCount += 1;
    entry.lastRejectReason = rejectReason;
    entry.repairEvidenceRef = null;
    entry.repairedBy = null;
    entry.repairReadyAt = null;
    return entry;
  }
  entry.state = 'accepted';
  entry.acceptedBy = acceptedBy;
  entry.acceptEvidenceRef = acceptEvidenceRef;
  entry.acceptedAt = at;
  return entry;
}

export interface AutoAcquireDeviationCloseOptions {
  duplicateOfId?: string;
  rulingRef?: string;
}

/**
 * 销账关单:只有 accepted 能销;须关单证据+关单人,关单人不得是修复人。
 * duplicate-of 须指明在账正本且不得指自己;invalid-report/wontfix-ruled
 * 须裁定证据。销账≠送达≠闭环,真数不翻。
 */
export function closeAutoAcquireDeviation(
  book: AutoAcquireDeviationCloseBook,
  deviationId: string,
  closedBy: string,
  reason: AutoAcquireDeviationCloseReason,
  closeEvidenceRef: string,
  at: string,
  options: AutoAcquireDeviationCloseOptions = {},
): AutoAcquireDeviationCloseEntry {
  assertEnabled(book);
  const entry = getEntry(book, deviationId);
  if (entry.state === 'closed') {
    throw new Error(
      `auto-acquire-deviation-close-already-closed:${deviationId}`,
    );
  }
  if (entry.state !== 'accepted') {
    throw new Error(
      `auto-acquire-deviation-close-not-accepted:${deviationId}:${entry.state}`,
    );
  }
  if (!CLOSE_REASONS.includes(reason)) {
    throw new Error(`auto-acquire-deviation-close-reason-unknown:${reason}`);
  }
  if (!closedBy || closedBy === entry.repairedBy) {
    throw new Error('auto-acquire-deviation-close-self-close-forbidden');
  }
  if (!closeEvidenceRef) {
    throw new Error('auto-acquire-deviation-close-evidence-required');
  }
  let duplicateOfId: string | null = null;
  let rulingRef: string | null = null;
  if (reason === 'duplicate-of') {
    if (!options.duplicateOfId || options.duplicateOfId === deviationId) {
      throw new Error('auto-acquire-deviation-close-duplicate-target-required');
    }
    if (!book.entries.has(options.duplicateOfId)) {
      throw new Error(
        `auto-acquire-deviation-close-duplicate-target-unknown:${options.duplicateOfId}`,
      );
    }
    duplicateOfId = options.duplicateOfId;
  }
  if (reason === 'invalid-report' || reason === 'wontfix-ruled') {
    if (!options.rulingRef) {
      throw new Error(
        `auto-acquire-deviation-close-ruling-required:${reason}`,
      );
    }
    rulingRef = options.rulingRef;
  }
  const record: AutoAcquireDeviationCloseRecord = {
    closedAt: at,
    closedBy,
    reason,
    closeEvidenceRef,
    duplicateOfId,
    rulingRef,
  };
  entry.state = 'closed';
  entry.closeRecord = record;
  entry.closeHistory.push(record);
  return entry;
}

/**
 * 重开:只有 closed 能重开,须回归证据+重开人;重开后修复/验收账清零
 * 须重走三段,旧关单记录保留在 closeHistory 不删不覆盖。
 */
export function reopenAutoAcquireDeviation(
  book: AutoAcquireDeviationCloseBook,
  deviationId: string,
  reopenedBy: string,
  regressionEvidenceRef: string,
  at: string,
): AutoAcquireDeviationCloseEntry {
  assertEnabled(book);
  const entry = getEntry(book, deviationId);
  if (entry.state !== 'closed') {
    throw new Error(
      `auto-acquire-deviation-close-reopen-not-closed:${deviationId}:${entry.state}`,
    );
  }
  if (!reopenedBy) {
    throw new Error('auto-acquire-deviation-close-reopener-required');
  }
  if (!regressionEvidenceRef) {
    throw new Error('auto-acquire-deviation-close-regression-evidence-required');
  }
  entry.state = 'open';
  entry.closeRecord = null;
  entry.repairEvidenceRef = null;
  entry.repairedBy = null;
  entry.repairReadyAt = null;
  entry.acceptedBy = null;
  entry.acceptEvidenceRef = null;
  entry.acceptedAt = null;
  entry.reopenHistory.push({ reopenedAt: at, reopenedBy, regressionEvidenceRef });
  return entry;
}

/** 汇总:逐态计数+未销点名+关单理由分账;关着只读出数 allClosed 恒 false。 */
export function summarizeAutoAcquireDeviationClose(
  book: AutoAcquireDeviationCloseBook,
): AutoAcquireDeviationCloseSummary {
  const byCloseReason: Record<AutoAcquireDeviationCloseReason, number> = {
    'verified-fixed': 0,
    'duplicate-of': 0,
    'invalid-report': 0,
    'wontfix-ruled': 0,
  };
  const unclosed: AutoAcquireDeviationCloseSummary['unclosed'] = [];
  let open = 0;
  let repairReady = 0;
  let acceptedCount = 0;
  let closed = 0;
  let reopenedTotal = 0;
  for (const entry of book.entries.values()) {
    reopenedTotal += entry.reopenHistory.length;
    if (entry.state === 'closed' && entry.closeRecord) {
      closed += 1;
      byCloseReason[entry.closeRecord.reason] += 1;
    } else {
      unclosed.push({ deviationId: entry.deviationId, state: entry.state });
      if (entry.state === 'open') open += 1;
      if (entry.state === 'repair-ready') repairReady += 1;
      if (entry.state === 'accepted') acceptedCount += 1;
    }
  }
  return {
    total: book.entries.size,
    open,
    repairReady,
    acceptedCount,
    closed,
    reopenedTotal,
    allClosed:
      book.enabled && book.entries.size > 0 && closed === book.entries.size,
    unclosed,
    byCloseReason,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
