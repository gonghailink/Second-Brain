// 意义引擎许可行动队列口径 · 新功能片(liudi-new-s4w103-1225 · 2026-12-25)
//
// 背景:许可审计/商用门/署名台账/付费停报/续期提醒各片只点名
// 问题(未核、商用未知、署名未知、缺证据、须署名未履行、须付费
// 待停报、进续期窗),点名之后谁去办、哪件先办、哪件已逾期、
// 哪件办完有证据,没有一本队列账。问题清单不是行动队列,更不是
// 已办完。本片建许可行动队列口径:行动逐件登记种类/责任席/期限/
// 状态,队列按逾期与优先级定序,只判读排队,不购许可、不真发
// 提醒、不碰 D1、不推仓。队列清≠许可已核≠可售卖≠已送达≠闭环
// ≠验收;付费行动只停报掌舵人,购许可恒禁、price=null。
//
// 口径:
// - 行动种类固定八类:verify-license(未核核查)/
//   resolve-commercial-unknown / resolve-attribution-unknown /
//   collect-evidence(补证据)/ fulfill-attribution(履行署名)/
//   stop-report-paid(付费停报)/ renewal-plan(续期计划)/
//   resolve-inconsistency(矛盾清理)。种类外行动直接抛,不自创类。
// - 责任与期限必填:未关闭行动(open/in-progress/blocked)须有
//   ownerSeat 与 dueAt,缺一逐件点名恒不通过,不垫责任人/期限;
//   blocked 须 blockerRef 点名卡在哪,无卡点自报阻塞不采信。
// - 定序确定:未关闭行动按逾期在先、优先级
//   critical>high>normal>low、dueAt 升序、doorId、kind 定序,
//   同输入恒同队列;已关闭(done/cancelled)不进队列只计数。
// - 逾期/临期:dueAt<now 且未关闭逐件列 overdueActions 恒不
//   通过;临期窗 dueSoonDays 可配(默认 7 只是口径起点),窗内
//   未关闭列 dueSoonActions 如实报,不拿临期冒充已逾期。
// - 办完须证据:done 须 completedAt+evidenceRef 双齐才算关闭,
//   缺一列 missingCompletionEvidence 不采信、仍算未关闭;
//   cancelled 须 cancelReason,无理由取消不采信。未来完成时刻抛。
// - 防重复派单:同门同种类未关闭行动重复逐件列
//   duplicateActiveActions 恒不通过(同一件事派两遍不算两件
//   进度);actionId 重复直接抛不双计。
// - 付费停报不购许可:stop-report-paid 只进停报队列等掌舵人裁;
//   任一行动 purchaseExecuted=true 列 purchaseForbiddenActions
//   恒不通过,裁定也不能洗白;purchasingEnabled=false、
//   assertLicensePurchaseAllowed 恒抛,钱保留域另账。
// - 空不通过:行动集为空恒不通过(空≠许可问题全清)。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseActionKind =
  | 'verify-license'
  | 'resolve-commercial-unknown'
  | 'resolve-attribution-unknown'
  | 'collect-evidence'
  | 'fulfill-attribution'
  | 'stop-report-paid'
  | 'renewal-plan'
  | 'resolve-inconsistency';

export type LicenseActionPriority = 'critical' | 'high' | 'normal' | 'low';
export type LicenseActionStatus = 'open' | 'in-progress' | 'blocked' | 'done' | 'cancelled';

const KINDS: readonly LicenseActionKind[] = [
  'verify-license',
  'resolve-commercial-unknown',
  'resolve-attribution-unknown',
  'collect-evidence',
  'fulfill-attribution',
  'stop-report-paid',
  'renewal-plan',
  'resolve-inconsistency',
];
const PRIORITIES: readonly LicenseActionPriority[] = ['critical', 'high', 'normal', 'low'];
const STATUSES: readonly LicenseActionStatus[] = [
  'open',
  'in-progress',
  'blocked',
  'done',
  'cancelled',
];
const PRIORITY_RANK: Record<LicenseActionPriority, number> = {
  critical: 0,
  high: 1,
  normal: 2,
  low: 3,
};

export interface LicenseAction {
  actionId: string;
  doorId: string;
  kind: LicenseActionKind;
  priority: LicenseActionPriority;
  status: LicenseActionStatus;
  /** 责任席;未关闭行动必填。 */
  ownerSeat: string;
  /** 期限 ISO 时刻;未关闭行动必填。 */
  dueAt: string;
  /** blocked 时必填:卡点指针。 */
  blockerRef?: string;
  /** done 时必填:完成时刻。 */
  completedAt?: string;
  /** done 时必填:完成证据指针。 */
  evidenceRef?: string;
  /** cancelled 时必填:取消理由。 */
  cancelReason?: string;
  /** 私购许可恒禁:true 逐件点名恒不通过。 */
  purchaseExecuted?: boolean;
}

export interface LicenseActionQueueOptions {
  /** 判读时刻,必填注入可复现,不偷读系统时钟。 */
  now: string;
  /** 临期窗天数,可配,默认 7 只是口径起点不冒充定版数值。 */
  dueSoonDays?: number;
}

export interface LicenseActionQueueVerdict {
  /** 队列非空、全部行动有据关闭、无逾期/阻塞/重复/私购才 true。 */
  passed: boolean;
  /** 账本身无坏账(无缺责任期限/缺完成证据/重复/私购)才 true。 */
  queueClean: boolean;
  totalActions: number;
  /** 未关闭行动按定序排成的队列(actionId 序)。 */
  queue: string[];
  openActions: string[];
  inProgressActions: string[];
  blockedActions: string[];
  doneActions: string[];
  cancelledActions: string[];
  overdueActions: string[];
  dueSoonActions: string[];
  stopReportActions: string[];
  missingOwnerActions: string[];
  missingDueActions: string[];
  missingBlockerActions: string[];
  missingCompletionEvidenceActions: string[];
  missingCancelReasonActions: string[];
  duplicateActiveActions: string[];
  purchaseForbiddenActions: string[];
  byKind: Record<LicenseActionKind, number>;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseActionQueue {
  enabled: boolean;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 建片时实盘锚点(208 门全接;行动实数由调用方实查注入,不预填)。 */
export const LICENSE_ACTION_QUEUE_SNAPSHOT = {
  at: '2026-12-25T17:16:00+08:00',
  overviewDoors: 208,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseActionQueue(enabled = false): LicenseActionQueue {
  return {
    enabled,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(queue: LicenseActionQueue): void {
  if (!queue.enabled) throw new Error('doors-license-action-queue-disabled');
}

function parseTime(value: string, label: string): number {
  const ms = Date.parse(value);
  if (!value.trim() || Number.isNaN(ms)) {
    throw new Error(`doors-license-action-queue-bad-time:${label}:${value}`);
  }
  return ms;
}

/** 购许可恒禁:付费行动只停报,任何状态下断言恒抛。 */
export function assertLicensePurchaseAllowed(_queue: LicenseActionQueue): never {
  throw new Error('doors-license-action-queue-purchase-forbidden:stop-report-only');
}

/**
 * 许可行动队列判读:未关闭行动定序排队,逾期/阻塞/缺责任期限/
 * 缺完成证据/重复派单/私购逐件点名。done 须完成时刻与证据双齐、
 * cancelled 须理由,否则不采信仍算未关闭。空集恒不通过。
 */
export function evaluateLicenseActionQueue(
  queue: LicenseActionQueue,
  actions: readonly LicenseAction[],
  options: LicenseActionQueueOptions,
): LicenseActionQueueVerdict {
  assertEnabled(queue);
  const nowMs = parseTime(options.now, 'now');
  const dueSoonDays = options.dueSoonDays ?? 7;
  if (!Number.isFinite(dueSoonDays) || dueSoonDays < 0) {
    throw new Error(`doors-license-action-queue-bad-due-soon-days:${dueSoonDays}`);
  }
  const dueSoonMs = dueSoonDays * 24 * 60 * 60 * 1000;

  const seenIds = new Set<string>();
  const activeKeys = new Map<string, string>();
  const byKind = Object.fromEntries(KINDS.map((k) => [k, 0])) as Record<
    LicenseActionKind,
    number
  >;
  const openActions: string[] = [];
  const inProgressActions: string[] = [];
  const blockedActions: string[] = [];
  const doneActions: string[] = [];
  const cancelledActions: string[] = [];
  const overdueActions: string[] = [];
  const dueSoonActions: string[] = [];
  const stopReportActions: string[] = [];
  const missingOwnerActions: string[] = [];
  const missingDueActions: string[] = [];
  const missingBlockerActions: string[] = [];
  const missingCompletionEvidenceActions: string[] = [];
  const missingCancelReasonActions: string[] = [];
  const duplicateActiveActions: string[] = [];
  const purchaseForbiddenActions: string[] = [];
  const active: { action: LicenseAction; dueMs: number | null; overdue: boolean }[] = [];

  for (const action of actions) {
    if (!action.actionId.trim()) throw new Error('doors-license-action-queue-empty-action');
    if (!action.doorId.trim()) {
      throw new Error(`doors-license-action-queue-empty-door:${action.actionId}`);
    }
    if (seenIds.has(action.actionId)) {
      throw new Error(`doors-license-action-queue-duplicate-action:${action.actionId}`);
    }
    seenIds.add(action.actionId);
    if (!KINDS.includes(action.kind)) {
      throw new Error(`doors-license-action-queue-bad-kind:${action.actionId}:${action.kind}`);
    }
    if (!PRIORITIES.includes(action.priority)) {
      throw new Error(
        `doors-license-action-queue-bad-priority:${action.actionId}:${action.priority}`,
      );
    }
    if (!STATUSES.includes(action.status)) {
      throw new Error(`doors-license-action-queue-bad-status:${action.actionId}:${action.status}`);
    }
    byKind[action.kind] += 1;
    if (action.purchaseExecuted === true) purchaseForbiddenActions.push(action.actionId);
    if (action.kind === 'stop-report-paid' && action.status !== 'done' && action.status !== 'cancelled') {
      stopReportActions.push(action.actionId);
    }

    // 关闭须有据:无据的 done/cancelled 不采信,仍按未关闭排队。
    let closed = false;
    if (action.status === 'done') {
      const hasTime = Boolean(action.completedAt?.trim());
      const hasEvidence = Boolean(action.evidenceRef?.trim());
      if (hasTime) {
        const completedMs = parseTime(action.completedAt as string, action.actionId);
        if (completedMs > nowMs) {
          throw new Error(`doors-license-action-queue-future-completion:${action.actionId}`);
        }
      }
      if (hasTime && hasEvidence) {
        closed = true;
        doneActions.push(action.actionId);
      } else {
        missingCompletionEvidenceActions.push(action.actionId);
      }
    } else if (action.status === 'cancelled') {
      if (action.cancelReason?.trim()) {
        closed = true;
        cancelledActions.push(action.actionId);
      } else {
        missingCancelReasonActions.push(action.actionId);
      }
    }
    if (closed) continue;

    if (action.status === 'open') openActions.push(action.actionId);
    else if (action.status === 'in-progress') inProgressActions.push(action.actionId);
    else if (action.status === 'blocked') {
      blockedActions.push(action.actionId);
      if (!action.blockerRef?.trim()) missingBlockerActions.push(action.actionId);
    }
    if (!action.ownerSeat.trim()) missingOwnerActions.push(action.actionId);

    let dueMs: number | null = null;
    if (!action.dueAt.trim()) {
      missingDueActions.push(action.actionId);
    } else {
      dueMs = parseTime(action.dueAt, action.actionId);
    }
    const overdue = dueMs !== null && dueMs < nowMs;
    if (overdue) overdueActions.push(action.actionId);
    else if (dueMs !== null && dueMs - nowMs <= dueSoonMs) dueSoonActions.push(action.actionId);

    const key = `${action.doorId}::${action.kind}`;
    if (activeKeys.has(key)) duplicateActiveActions.push(action.actionId);
    else activeKeys.set(key, action.actionId);

    active.push({ action, dueMs, overdue });
  }

  active.sort((a, b) => {
    if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
    const rank = PRIORITY_RANK[a.action.priority] - PRIORITY_RANK[b.action.priority];
    if (rank !== 0) return rank;
    const dueA = a.dueMs ?? Number.POSITIVE_INFINITY;
    const dueB = b.dueMs ?? Number.POSITIVE_INFINITY;
    if (dueA !== dueB) return dueA - dueB;
    if (a.action.doorId !== b.action.doorId) return a.action.doorId < b.action.doorId ? -1 : 1;
    if (a.action.kind !== b.action.kind) return a.action.kind < b.action.kind ? -1 : 1;
    return a.action.actionId < b.action.actionId ? -1 : 1;
  });

  for (const list of [
    openActions,
    inProgressActions,
    blockedActions,
    doneActions,
    cancelledActions,
    overdueActions,
    dueSoonActions,
    stopReportActions,
    missingOwnerActions,
    missingDueActions,
    missingBlockerActions,
    missingCompletionEvidenceActions,
    missingCancelReasonActions,
    duplicateActiveActions,
    purchaseForbiddenActions,
  ]) {
    list.sort();
  }

  const queueClean =
    actions.length > 0 &&
    missingOwnerActions.length === 0 &&
    missingDueActions.length === 0 &&
    missingBlockerActions.length === 0 &&
    missingCompletionEvidenceActions.length === 0 &&
    missingCancelReasonActions.length === 0 &&
    duplicateActiveActions.length === 0 &&
    purchaseForbiddenActions.length === 0;
  const passed = queueClean && active.length === 0;

  return {
    passed,
    queueClean,
    totalActions: actions.length,
    queue: active.map((entry) => entry.action.actionId),
    openActions,
    inProgressActions,
    blockedActions,
    doneActions,
    cancelledActions,
    overdueActions,
    dueSoonActions,
    stopReportActions,
    missingOwnerActions,
    missingDueActions,
    missingBlockerActions,
    missingCompletionEvidenceActions,
    missingCancelReasonActions,
    duplicateActiveActions,
    purchaseForbiddenActions,
    byKind,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 队列断言:未全关闭抛并点名首件(逾期/阻塞/重复/私购/缺件)。 */
export function assertLicenseActionQueueClosed(
  queue: LicenseActionQueue,
  actions: readonly LicenseAction[],
  options: LicenseActionQueueOptions,
): LicenseActionQueueVerdict {
  const verdict = evaluateLicenseActionQueue(queue, actions, options);
  if (!verdict.passed) {
    const first =
      verdict.purchaseForbiddenActions[0] ??
      verdict.overdueActions[0] ??
      verdict.blockedActions[0] ??
      verdict.duplicateActiveActions[0] ??
      verdict.missingCompletionEvidenceActions[0] ??
      verdict.queue[0] ??
      'empty';
    throw new Error(
      `doors-license-action-queue-not-closed:${first}` +
        `:queued=${verdict.queue.length}:overdue=${verdict.overdueActions.length}` +
        `:blocked=${verdict.blockedActions.length}` +
        `:duplicate=${verdict.duplicateActiveActions.length}` +
        `:purchaseForbidden=${verdict.purchaseForbiddenActions.length}`,
    );
  }
  return verdict;
}
