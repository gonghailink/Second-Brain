// 数据源自动化获取偏差清单验收口径 · 自动化获取升级第十二片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收,增源只改队列不再逐源手工派单,
//  指挥官只验收偏差 · liudi-auto-s1w29-1225)
//
// 与第三片偏差台账(deviation-ledger)的分工:台账管登记与销账计数,本片管
// 验收流程本身——修复提交与指挥官验收两段分开,不许自修自验:
// - 两段状态:open(未修) -> fix-submitted(已交修复证据待验) ->
//   accepted(指挥官逐项销) / rejected(打回重修,回到 open 并记打回账)。
// - 指挥官逐项销:验收人角色必须为 commander;修复人与验收人不得同人,
//   自验直接抛。批量一键全销不提供,逐项点名才算数。
// - 证据必填:修复提交须带修复证据指针,验收/打回须带验收证据指针,
//   任一缺失直接抛,不垫数不冒充验收。
// - 未销不放行:放行判定要求清单非空且逐项 accepted;任一 open /
//   fix-submitted / rejected 在账,放行恒为 blocked 并列出未销清单。
//   空清单不算放行(无偏差登记≠已验收)。
// - 默认关 fail-closed:enabled 默认 false,关着时登记/提交/验收/放行断言
//   直接抛。本片纯内存状态机,不真抓取、不碰 D1、不推仓、不真放行。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   accepted=false 指本片模型未被指挥官验收,与逐项验收状态是两回事。

export type AutoAcquireDeviationAcceptState =
  | 'open'
  | 'fix-submitted'
  | 'accepted'
  | 'rejected';

export interface AutoAcquireDeviationAcceptInput {
  /** 偏差唯一 id;重复登记直接抛。 */
  deviationId: string;
  sourceId: string;
  detail: string;
  /** 偏差证据指针;空串不登记。 */
  evidenceRef: string;
}

export interface AutoAcquireDeviationAcceptEntry
  extends AutoAcquireDeviationAcceptInput {
  state: AutoAcquireDeviationAcceptState;
  registeredAt: string;
  fixEvidenceRef: string | null;
  fixedBy: string | null;
  fixSubmittedAt: string | null;
  acceptedBy: string | null;
  acceptEvidenceRef: string | null;
  acceptedAt: string | null;
  rejectCount: number;
  lastRejectReason: string | null;
  lastRejectEvidenceRef: string | null;
}

export interface AutoAcquireDeviationAcceptBook {
  enabled: boolean;
  entries: Map<string, AutoAcquireDeviationAcceptEntry>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireDeviationReleaseVerdict {
  releasable: boolean;
  total: number;
  acceptedCount: number;
  /** 未销清单(open/fix-submitted/rejected),逐项点名给指挥官。 */
  unaccepted: AutoAcquireDeviationAcceptEntry[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function createAutoAcquireDeviationAcceptBook(
  enabled = false,
): AutoAcquireDeviationAcceptBook {
  return {
    enabled,
    entries: new Map(),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(book: AutoAcquireDeviationAcceptBook): void {
  if (!book.enabled) {
    throw new Error('auto-acquire-deviation-accept-disabled');
  }
}

function getEntry(
  book: AutoAcquireDeviationAcceptBook,
  deviationId: string,
): AutoAcquireDeviationAcceptEntry {
  const entry = book.entries.get(deviationId);
  if (!entry) {
    throw new Error(`auto-acquire-deviation-accept-unknown:${deviationId}`);
  }
  return entry;
}

export function registerAutoAcquireDeviationForAccept(
  book: AutoAcquireDeviationAcceptBook,
  input: AutoAcquireDeviationAcceptInput,
  at: string,
): AutoAcquireDeviationAcceptEntry {
  assertEnabled(book);
  if (!input.deviationId || !input.sourceId || !input.detail) {
    throw new Error('auto-acquire-deviation-accept-incomplete');
  }
  if (!input.evidenceRef) {
    throw new Error('auto-acquire-deviation-accept-evidence-required');
  }
  if (book.entries.has(input.deviationId)) {
    throw new Error(
      `auto-acquire-deviation-accept-duplicate:${input.deviationId}`,
    );
  }
  const entry: AutoAcquireDeviationAcceptEntry = {
    ...input,
    state: 'open',
    registeredAt: at,
    fixEvidenceRef: null,
    fixedBy: null,
    fixSubmittedAt: null,
    acceptedBy: null,
    acceptEvidenceRef: null,
    acceptedAt: null,
    rejectCount: 0,
    lastRejectReason: null,
    lastRejectEvidenceRef: null,
  };
  book.entries.set(input.deviationId, entry);
  return entry;
}

/** 修复提交:须带修复证据;已 accepted 的不许再提交,待验中不许重复提交。 */
export function submitAutoAcquireDeviationFix(
  book: AutoAcquireDeviationAcceptBook,
  deviationId: string,
  fixedBy: string,
  fixEvidenceRef: string,
  at: string,
): AutoAcquireDeviationAcceptEntry {
  assertEnabled(book);
  const entry = getEntry(book, deviationId);
  if (!fixedBy) {
    throw new Error('auto-acquire-deviation-accept-fixer-required');
  }
  if (!fixEvidenceRef) {
    throw new Error('auto-acquire-deviation-accept-fix-evidence-required');
  }
  if (entry.state === 'accepted') {
    throw new Error(
      `auto-acquire-deviation-accept-already-accepted:${deviationId}`,
    );
  }
  if (entry.state === 'fix-submitted') {
    throw new Error(
      `auto-acquire-deviation-accept-fix-already-submitted:${deviationId}`,
    );
  }
  entry.state = 'fix-submitted';
  entry.fixedBy = fixedBy;
  entry.fixEvidenceRef = fixEvidenceRef;
  entry.fixSubmittedAt = at;
  return entry;
}

function assertCommanderReview(
  entry: AutoAcquireDeviationAcceptEntry,
  reviewerRole: string,
  reviewerId: string,
  reviewEvidenceRef: string,
): void {
  if (reviewerRole !== 'commander') {
    throw new Error('auto-acquire-deviation-accept-commander-only');
  }
  if (!reviewerId) {
    throw new Error('auto-acquire-deviation-accept-reviewer-required');
  }
  if (!reviewEvidenceRef) {
    throw new Error('auto-acquire-deviation-accept-review-evidence-required');
  }
  if (entry.state !== 'fix-submitted') {
    throw new Error(
      `auto-acquire-deviation-accept-not-awaiting-review:${entry.deviationId}:${entry.state}`,
    );
  }
  if (reviewerId === entry.fixedBy) {
    throw new Error('auto-acquire-deviation-accept-self-review-forbidden');
  }
}

/** 指挥官逐项销:角色 commander、非修复人本人、验收证据必填,缺一直接抛。 */
export function acceptAutoAcquireDeviation(
  book: AutoAcquireDeviationAcceptBook,
  deviationId: string,
  reviewerRole: string,
  reviewerId: string,
  acceptEvidenceRef: string,
  at: string,
): AutoAcquireDeviationAcceptEntry {
  assertEnabled(book);
  const entry = getEntry(book, deviationId);
  assertCommanderReview(entry, reviewerRole, reviewerId, acceptEvidenceRef);
  entry.state = 'accepted';
  entry.acceptedBy = reviewerId;
  entry.acceptEvidenceRef = acceptEvidenceRef;
  entry.acceptedAt = at;
  return entry;
}

/** 指挥官打回:须带打回理由与证据;打回后回到可重修,打回账如实累计不抹。 */
export function rejectAutoAcquireDeviation(
  book: AutoAcquireDeviationAcceptBook,
  deviationId: string,
  reviewerRole: string,
  reviewerId: string,
  rejectReason: string,
  rejectEvidenceRef: string,
  at: string,
): AutoAcquireDeviationAcceptEntry {
  assertEnabled(book);
  const entry = getEntry(book, deviationId);
  assertCommanderReview(entry, reviewerRole, reviewerId, rejectEvidenceRef);
  if (!rejectReason) {
    throw new Error('auto-acquire-deviation-accept-reject-reason-required');
  }
  entry.state = 'rejected';
  entry.rejectCount += 1;
  entry.lastRejectReason = rejectReason;
  entry.lastRejectEvidenceRef = rejectEvidenceRef;
  entry.fixEvidenceRef = null;
  entry.fixedBy = null;
  entry.fixSubmittedAt = null;
  void at;
  return entry;
}

/** 放行判定:清单非空且逐项 accepted 才放行;未销任一在账恒 blocked。 */
export function judgeAutoAcquireDeviationRelease(
  book: AutoAcquireDeviationAcceptBook,
): AutoAcquireDeviationReleaseVerdict {
  assertEnabled(book);
  const unaccepted = [...book.entries.values()].filter(
    (e) => e.state !== 'accepted',
  );
  return {
    releasable: book.entries.size > 0 && unaccepted.length === 0,
    total: book.entries.size,
    acceptedCount: book.entries.size - unaccepted.length,
    unaccepted,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 放行断言:未销不放行,直接抛并点名未销项。 */
export function assertAutoAcquireDeviationReleasable(
  book: AutoAcquireDeviationAcceptBook,
): void {
  const verdict = judgeAutoAcquireDeviationRelease(book);
  if (!verdict.releasable) {
    const names = verdict.unaccepted.map((e) => e.deviationId).join(',');
    throw new Error(
      `auto-acquire-deviation-accept-not-releasable:${names || 'empty'}`,
    );
  }
}
