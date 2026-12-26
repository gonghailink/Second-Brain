// 数据源自动化获取偏差重开口径 · 新功能片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官同版:队列登记、闹钟定时跑、
//  合法门优先、目录卡读回批量入仓、偏差清单验收,增源只改队列不再逐源手工派单,
//  指挥官只验收偏差 · liudi-new-s5w165-1225)
//
// 与销账片(deviation-close)的分工:销账片管 open->repair-ready->accepted->
// closed 三段与关单本身,含最基本的 closed->open 重开动作;本片管重开的
// 治理账——谁申请、凭什么重开、谁批、重开几次算反复、重开后哪些账必须
// 清零重走。不许一句话把已销偏差悄悄翻回来,也不许重开抹掉旧关单:
// - 申请四类分账:regression(回归,修好的又坏)/ incomplete-fix(修复不全)/
//   wrong-close(关错了,如误报裁定翻案)/ new-evidence(新证据推翻旧结论);
//   四类都须证据指针,无证据不受理;申请须指明被重开的那次关单时刻,
//   对不上账的关单不许重开(防拿旧关单翻新账)。
// - 审批硬门:申请先 pending,指挥官角色批/拒;申请人不得自批自拒;
//   批准须证据,拒绝须理由+证据;同一偏差同时只许一笔 pending 申请,
//   重复申请直接抛不双计;已批/已拒不可改判,改判走新申请另账。
// - 反复重开升级:同一偏差累计批准重开次数达阈值(可配,默认 2 只是
//   口径起点不冒充定版)逐项点名 repeatOffenders,须指挥官亲自复核
//   (requiresCommanderReview),不许无限翻烧饼当没事。
// - 重开后清零清单:批准即明标 resetChecklist——修复账/验收账/确认冻结/
//   升级档位全部清零须重走三段,旧关单与旧确认只留历史不覆盖;
//   本片只出清单判定,不真改销账片的账。
// - 早晚回归分账:关单后窗口内(可配,默认 7 天口径起点)批准的重开记
//   earlyRegression,窗口外记 lateRegression,分开报不混称;时刻倒序
//   (申请早于关单/批复早于申请)直接抛。
// - 重开率如实报:批准重开笔数/关单总笔数(调用方注入关单总数证据),
//   分母为零恒 null 不垫 0%;空账恒不通过(无申请≠无回归)。
// - 默认关 fail-closed:enabled 默认 false,关着申请/批复直接抛,汇总
//   只读出数但 passed 恒 false。本片纯内存口径模型,不真重开、不真修、
//   不碰 D1、不推仓。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。
//   220/221/222 为指挥官报数,本席未独立核验,不进重开判定。

export type AutoAcquireReopenReason =
  | 'regression'
  | 'incomplete-fix'
  | 'wrong-close'
  | 'new-evidence';

export type AutoAcquireReopenState = 'pending' | 'approved' | 'rejected';

export interface AutoAcquireReopenRequestInput {
  requestId: string;
  deviationId: string;
  reason: AutoAcquireReopenReason;
  /** 被重开的那次关单时刻;须与账上关单对得上由调用方核对后注入。 */
  closedAt: string;
  requestedBy: string;
  requestedAt: string;
  /** 重开证据指针(回归样本/新证据);空串不受理。 */
  evidenceRef: string;
}

export interface AutoAcquireReopenEntry extends AutoAcquireReopenRequestInput {
  state: AutoAcquireReopenState;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionEvidenceRef: string | null;
  rejectReason: string | null;
}

export interface AutoAcquireReopenBook {
  enabled: boolean;
  entries: Map<string, AutoAcquireReopenEntry>;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface AutoAcquireReopenOptions {
  /** 累计批准重开达此次数点名反复;默认 2 口径起点非定版。 */
  repeatThreshold?: number;
  /** 关单后此天数内批准记早回归;默认 7 口径起点非定版。 */
  earlyWindowDays?: number;
}

export interface AutoAcquireReopenSummary {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  byReason: Record<AutoAcquireReopenReason, number>;
  /** 待批逐项点名。 */
  pendingRequests: { requestId: string; deviationId: string }[];
  /** 累计批准重开达阈值的偏差逐项点名,须指挥官亲自复核。 */
  repeatOffenders: { deviationId: string; approvedReopens: number }[];
  requiresCommanderReview: boolean;
  earlyRegression: number;
  lateRegression: number;
  /** 批准重开/关单总笔数;分母未注入或为零恒 null 不垫数。 */
  reopenRate: number | null;
  /** 重开后必须清零重走的账,批准过才列。 */
  resetChecklist: string[];
  /** 清单非空、无待批、无反复未复核且开关开才 true;空账恒 false。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const REASONS: readonly AutoAcquireReopenReason[] = [
  'regression',
  'incomplete-fix',
  'wrong-close',
  'new-evidence',
];

const RESET_CHECKLIST: readonly string[] = [
  'repair-ledger-reset',
  'acceptance-ledger-reset',
  'ack-freeze-reset',
  'escalation-tier-reset',
  'full-three-stage-rewalk',
];

export function createAutoAcquireReopenBook(
  enabled = false,
): AutoAcquireReopenBook {
  return {
    enabled,
    entries: new Map(),
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(book: AutoAcquireReopenBook): void {
  if (!book.enabled) throw new Error('auto-acquire-reopen-disabled');
}

function parseTime(value: string, label: string): number {
  const ms = Date.parse(value);
  if (!value || Number.isNaN(ms)) {
    throw new Error(`auto-acquire-reopen-bad-time:${label}:${value}`);
  }
  return ms;
}

/** 申请重开:四类理由+证据必填,同一偏差同时只许一笔 pending。 */
export function requestAutoAcquireReopen(
  book: AutoAcquireReopenBook,
  input: AutoAcquireReopenRequestInput,
): AutoAcquireReopenEntry {
  assertEnabled(book);
  if (!input.requestId || !input.deviationId || !input.requestedBy) {
    throw new Error('auto-acquire-reopen-incomplete');
  }
  if (!REASONS.includes(input.reason)) {
    throw new Error(`auto-acquire-reopen-reason-unknown:${input.reason}`);
  }
  if (!input.evidenceRef) {
    throw new Error('auto-acquire-reopen-evidence-required');
  }
  if (book.entries.has(input.requestId)) {
    throw new Error(`auto-acquire-reopen-duplicate:${input.requestId}`);
  }
  const closedMs = parseTime(input.closedAt, 'closedAt');
  const requestedMs = parseTime(input.requestedAt, 'requestedAt');
  if (requestedMs < closedMs) {
    throw new Error('auto-acquire-reopen-request-before-close');
  }
  for (const entry of book.entries.values()) {
    if (entry.deviationId === input.deviationId && entry.state === 'pending') {
      throw new Error(
        `auto-acquire-reopen-pending-exists:${input.deviationId}:${entry.requestId}`,
      );
    }
  }
  const entry: AutoAcquireReopenEntry = {
    ...input,
    state: 'pending',
    decidedBy: null,
    decidedAt: null,
    decisionEvidenceRef: null,
    rejectReason: null,
  };
  book.entries.set(input.requestId, entry);
  return entry;
}

/**
 * 批复:指挥官角色批/拒,申请人不得自批自拒;批准须证据,拒绝须理由+证据;
 * 已批/已拒不可改判。批准≠已真重开施工,清零重走另账。
 */
export function decideAutoAcquireReopen(
  book: AutoAcquireReopenBook,
  requestId: string,
  decidedBy: string,
  deciderRole: string,
  verdict: 'approve' | 'reject',
  decisionEvidenceRef: string,
  at: string,
  rejectReason?: string,
): AutoAcquireReopenEntry {
  assertEnabled(book);
  const entry = book.entries.get(requestId);
  if (!entry) throw new Error(`auto-acquire-reopen-unknown:${requestId}`);
  if (entry.state !== 'pending') {
    throw new Error(
      `auto-acquire-reopen-already-decided:${requestId}:${entry.state}`,
    );
  }
  if (deciderRole !== 'commander') {
    throw new Error(`auto-acquire-reopen-decider-not-commander:${deciderRole}`);
  }
  if (!decidedBy || decidedBy === entry.requestedBy) {
    throw new Error('auto-acquire-reopen-self-decide-forbidden');
  }
  if (!decisionEvidenceRef) {
    throw new Error('auto-acquire-reopen-decision-evidence-required');
  }
  const decidedMs = parseTime(at, 'decidedAt');
  if (decidedMs < parseTime(entry.requestedAt, 'requestedAt')) {
    throw new Error('auto-acquire-reopen-decide-before-request');
  }
  if (verdict === 'reject') {
    if (!rejectReason) {
      throw new Error('auto-acquire-reopen-reject-reason-required');
    }
    entry.state = 'rejected';
    entry.rejectReason = rejectReason;
  } else {
    entry.state = 'approved';
  }
  entry.decidedBy = decidedBy;
  entry.decidedAt = at;
  entry.decisionEvidenceRef = decisionEvidenceRef;
  return entry;
}

/**
 * 汇总:逐态/四类分账+待批点名+反复点名+早晚回归+重开率;
 * closedTotal 由调用方带证据注入,不注入则重开率恒 null 不垫数。
 */
export function summarizeAutoAcquireReopen(
  book: AutoAcquireReopenBook,
  closedTotal?: number,
  options: AutoAcquireReopenOptions = {},
): AutoAcquireReopenSummary {
  const repeatThreshold = options.repeatThreshold ?? 2;
  const earlyWindowDays = options.earlyWindowDays ?? 7;
  if (!Number.isInteger(repeatThreshold) || repeatThreshold < 1) {
    throw new Error('auto-acquire-reopen-bad-repeat-threshold');
  }
  if (!(earlyWindowDays > 0)) {
    throw new Error('auto-acquire-reopen-bad-early-window');
  }
  if (
    closedTotal !== undefined &&
    (!Number.isInteger(closedTotal) || closedTotal < 0)
  ) {
    throw new Error('auto-acquire-reopen-bad-closed-total');
  }
  const byReason: Record<AutoAcquireReopenReason, number> = {
    regression: 0,
    'incomplete-fix': 0,
    'wrong-close': 0,
    'new-evidence': 0,
  };
  const pendingRequests: AutoAcquireReopenSummary['pendingRequests'] = [];
  const approvedByDeviation = new Map<string, number>();
  let pending = 0;
  let approved = 0;
  let rejected = 0;
  let earlyRegression = 0;
  let lateRegression = 0;
  for (const entry of book.entries.values()) {
    byReason[entry.reason] += 1;
    if (entry.state === 'pending') {
      pending += 1;
      pendingRequests.push({
        requestId: entry.requestId,
        deviationId: entry.deviationId,
      });
    } else if (entry.state === 'approved') {
      approved += 1;
      approvedByDeviation.set(
        entry.deviationId,
        (approvedByDeviation.get(entry.deviationId) ?? 0) + 1,
      );
      const gapDays =
        (parseTime(entry.decidedAt ?? entry.requestedAt, 'decidedAt') -
          parseTime(entry.closedAt, 'closedAt')) /
        86_400_000;
      if (gapDays <= earlyWindowDays) earlyRegression += 1;
      else lateRegression += 1;
    } else {
      rejected += 1;
    }
  }
  const repeatOffenders = [...approvedByDeviation.entries()]
    .filter(([, count]) => count >= repeatThreshold)
    .map(([deviationId, approvedReopens]) => ({ deviationId, approvedReopens }))
    .sort((a, b) => a.deviationId.localeCompare(b.deviationId));
  return {
    total: book.entries.size,
    pending,
    approved,
    rejected,
    byReason,
    pendingRequests,
    repeatOffenders,
    requiresCommanderReview: repeatOffenders.length > 0,
    earlyRegression,
    lateRegression,
    reopenRate:
      closedTotal === undefined || closedTotal === 0
        ? null
        : approved / closedTotal,
    resetChecklist: approved > 0 ? [...RESET_CHECKLIST] : [],
    passed:
      book.enabled &&
      book.entries.size > 0 &&
      pending === 0 &&
      repeatOffenders.length === 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
