// 意义引擎许可交接口径 · 新功能片(liudi-new-s4w105-1225 · 2026-12-25)
//
// 背景:许可责任人片能登记现任/备份/交接状态,但一扇门的许可账
// 从旧席交到新席时,交了什么、接任席确认没有、未结行动与付费
// 停报件有没有一并转过去、生效前谁负责,没有一本交接账。本片
// 建许可交接口径:逐门登记交出席/接任席/六件清单/确认/生效,
// 只判读交接是否闭合,不购许可、不真发提醒、不碰 D1、不推仓。
// 交接闭合≠许可已核≠可售卖≠已送达≠闭环≠验收;付费只停报
// 掌舵人,购许可恒禁、price=null,掌舵人不作日常交接席。
//
// 口径:
// - 席位合法:交出/接任只认 commander/liudi/S1..S6 且不得同席
//   (自己交自己不算交接);james 是付费停报裁定人不是日常
//   交接席,列 jamesHandoverSeats 恒不通过;未知席逐件点名。
// - 六件清单固定:license-verdict / commercial-use /
//   attribution / paid-stop-report / renewal / open-actions,
//   每件须证据指针;缺件或缺证据逐门点名 incompleteChecklist,
//   清单外种类/重复件直接抛不凑数。
// - 状态机不许跳:proposed → acknowledged → completed;
//   acknowledged 须接任席本人确认(ackBySeat=接任席)+确认
//   证据+确认时刻不早于发起;completed 须已确认+生效时刻
//   不早于确认且已到(未到生效时刻却报完成列 premature)+
//   完成证据。生效前交出方仍负责,pending 逐门点名。
// - 未结件对账:openActionCount 须与 transferredActionCount
//   全等才算转齐,差额逐门点名 actionMismatch,不拿清单齐
//   掩盖行动没转;计数负数/非整数直接抛。
// - 拒绝/取消留痕:rejected 须理由+证据且由接任席或指挥官
//   拒,责任仍在交出方,列 rejectedDoors 恒不通过(交接没
//   成不冒充闭合);cancelled 须理由+证据且由交出席或指挥
//   官取消,同样不算闭合。无理由无证据的拒绝/取消不采信。
// - 期限:dueAt 必填且晚于发起时刻;pending 过 dueAt 列
//   overdueDoors 恒不通过,临期窗 dueSoonDays 可配(默认 7
//   只是口径起点)如实报;同门多笔 pending 列 duplicate。
// - 私购恒禁:任一交接 purchaseExecuted=true 逐件点名恒不
//   通过;purchasingEnabled=false、购许可断言恒抛。
// - 闭合判定:非空且全部 completed、无 pending/拒绝/取消/
//   缺件/对账差/逾期/重复/私购才 passed;空集恒不通过。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseHandoverSeat =
  | 'commander'
  | 'liudi'
  | 'S1'
  | 'S2'
  | 'S3'
  | 'S4'
  | 'S5'
  | 'S6'
  | 'james';

export type LicenseHandoverItemKind =
  | 'license-verdict'
  | 'commercial-use'
  | 'attribution'
  | 'paid-stop-report'
  | 'renewal'
  | 'open-actions';

export type LicenseHandoverStatus =
  | 'proposed'
  | 'acknowledged'
  | 'completed'
  | 'rejected'
  | 'cancelled';

const SEATS: readonly LicenseHandoverSeat[] = [
  'commander',
  'liudi',
  'S1',
  'S2',
  'S3',
  'S4',
  'S5',
  'S6',
  'james',
];
const ITEM_KINDS: readonly LicenseHandoverItemKind[] = [
  'license-verdict',
  'commercial-use',
  'attribution',
  'paid-stop-report',
  'renewal',
  'open-actions',
];
const STATUSES: readonly LicenseHandoverStatus[] = [
  'proposed',
  'acknowledged',
  'completed',
  'rejected',
  'cancelled',
];

export interface LicenseHandoverItem {
  kind: LicenseHandoverItemKind;
  /** 该件交接证据指针;缺证据不采信。 */
  evidenceRef: string;
}

export interface LicenseHandover {
  handoverId: string;
  doorId: string;
  status: LicenseHandoverStatus;
  fromSeat: string;
  toSeat: string;
  /** 发起时刻 ISO,必填且不在未来。 */
  initiatedAt: string;
  /** 发起证据指针,必填。 */
  initiationEvidenceRef: string;
  /** 交接期限 ISO,必填且晚于发起时刻。 */
  dueAt: string;
  /** 六件清单,每件须证据。 */
  checklist: readonly LicenseHandoverItem[];
  /** 交接时未结行动数,须与已转数全等。 */
  openActionCount: number;
  /** 已转给接任席的未结行动数。 */
  transferredActionCount: number;
  /** acknowledged/completed 必填:确认席,须为接任席本人。 */
  acknowledgedBySeat?: string;
  acknowledgedAt?: string;
  acknowledgementEvidenceRef?: string;
  /** completed 必填:生效时刻,须不早于确认且已到。 */
  effectiveAt?: string;
  completionEvidenceRef?: string;
  /** rejected/cancelled 必填:理由+证据+处置席。 */
  dispositionBySeat?: string;
  dispositionReason?: string;
  dispositionEvidenceRef?: string;
  dispositionAt?: string;
  /** 私购许可恒禁:true 逐件点名恒不通过。 */
  purchaseExecuted?: boolean;
}

export interface LicenseHandoverOptions {
  /** 判读时刻,必填注入可复现,不偷读系统时钟。 */
  now: string;
  /** 临期窗天数,可配,默认 7 只是口径起点。 */
  dueSoonDays?: number;
}

export interface LicenseHandoverVerdict {
  /** 非空、全部 completed 且无缺件/差账/逾期/重复/私购才 true。 */
  passed: boolean;
  totalHandovers: number;
  completedDoors: string[];
  /** proposed/acknowledged:生效前交出方仍负责。 */
  pendingDoors: string[];
  rejectedDoors: string[];
  cancelledDoors: string[];
  duplicatePendingDoors: string[];
  selfHandoverDoors: string[];
  unknownSeatHandovers: string[];
  jamesHandoverSeats: string[];
  missingInitiationDoors: string[];
  incompleteChecklistDoors: string[];
  actionMismatchDoors: string[];
  unacknowledgedDoors: string[];
  prematureCompletionDoors: string[];
  missingCompletionDoors: string[];
  undispositionedDoors: string[];
  overdueDoors: string[];
  dueSoonDoors: string[];
  purchaseForbiddenHandovers: string[];
  byFromSeat: Record<string, number>;
  byToSeat: Record<string, number>;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseHandoverRegistry {
  enabled: boolean;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 建片时实盘锚点(208 门全接;交接实数由调用方实查注入,不预填)。 */
export const LICENSE_HANDOVER_SNAPSHOT = {
  at: '2026-12-25T17:19:36+08:00',
  overviewDoors: 208,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseHandoverRegistry(enabled = false): LicenseHandoverRegistry {
  return {
    enabled,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(registry: LicenseHandoverRegistry): void {
  if (!registry.enabled) throw new Error('doors-license-handover-disabled');
}

function parseTime(value: string, label: string): number {
  const ms = Date.parse(value);
  if (!value.trim() || Number.isNaN(ms)) {
    throw new Error(`doors-license-handover-bad-time:${label}:${value}`);
  }
  return ms;
}

/** 购许可恒禁:交接只转账停报,任何状态下断言恒抛。 */
export function assertLicenseHandoverPurchaseAllowed(
  _registry: LicenseHandoverRegistry,
): never {
  throw new Error('doors-license-handover-purchase-forbidden:stop-report-only');
}

/**
 * 许可交接判读:逐门核席位、六件清单、确认、生效、未结件
 * 对账、拒绝/取消留痕与期限。缺件不采信;空集恒不通过。
 */
export function evaluateLicenseHandovers(
  registry: LicenseHandoverRegistry,
  handovers: readonly LicenseHandover[],
  options: LicenseHandoverOptions,
): LicenseHandoverVerdict {
  assertEnabled(registry);
  const nowMs = parseTime(options.now, 'now');
  const dueSoonDays = options.dueSoonDays ?? 7;
  if (!Number.isFinite(dueSoonDays) || dueSoonDays < 0) {
    throw new Error(`doors-license-handover-bad-due-soon-days:${dueSoonDays}`);
  }
  const dueSoonMs = dueSoonDays * 24 * 60 * 60 * 1000;

  const seenIds = new Set<string>();
  const pendingByDoor = new Map<string, number>();
  const completedDoors: string[] = [];
  const pendingDoors: string[] = [];
  const rejectedDoors: string[] = [];
  const cancelledDoors: string[] = [];
  const duplicatePendingDoors: string[] = [];
  const selfHandoverDoors: string[] = [];
  const unknownSeatHandovers: string[] = [];
  const jamesHandoverSeats: string[] = [];
  const missingInitiationDoors: string[] = [];
  const incompleteChecklistDoors: string[] = [];
  const actionMismatchDoors: string[] = [];
  const unacknowledgedDoors: string[] = [];
  const prematureCompletionDoors: string[] = [];
  const missingCompletionDoors: string[] = [];
  const undispositionedDoors: string[] = [];
  const overdueDoors: string[] = [];
  const dueSoonDoors: string[] = [];
  const purchaseForbiddenHandovers: string[] = [];
  const byFromSeat: Record<string, number> = {};
  const byToSeat: Record<string, number> = {};

  for (const handover of handovers) {
    if (!handover.handoverId.trim()) throw new Error('doors-license-handover-empty-id');
    if (!handover.doorId.trim()) {
      throw new Error(`doors-license-handover-empty-door:${handover.handoverId}`);
    }
    if (seenIds.has(handover.handoverId)) {
      throw new Error(`doors-license-handover-duplicate:${handover.handoverId}`);
    }
    seenIds.add(handover.handoverId);
    if (!STATUSES.includes(handover.status)) {
      throw new Error(
        `doors-license-handover-bad-status:${handover.handoverId}:${handover.status}`,
      );
    }
    for (const item of handover.checklist) {
      if (!ITEM_KINDS.includes(item.kind)) {
        throw new Error(`doors-license-handover-bad-item:${handover.handoverId}:${item.kind}`);
      }
    }
    if (new Set(handover.checklist.map((item) => item.kind)).size !== handover.checklist.length) {
      throw new Error(`doors-license-handover-duplicate-item:${handover.handoverId}`);
    }
    for (const [label, count] of [
      ['openActionCount', handover.openActionCount],
      ['transferredActionCount', handover.transferredActionCount],
    ] as const) {
      if (!Number.isInteger(count) || count < 0) {
        throw new Error(`doors-license-handover-bad-count:${handover.handoverId}:${label}`);
      }
    }
    if (handover.purchaseExecuted === true) {
      purchaseForbiddenHandovers.push(handover.handoverId);
    }

    const from = handover.fromSeat.trim();
    const to = handover.toSeat.trim();
    let creditable = true;
    for (const seat of [from, to]) {
      if (!seat || !SEATS.includes(seat as LicenseHandoverSeat)) {
        unknownSeatHandovers.push(handover.handoverId);
        creditable = false;
      } else if (seat === 'james') {
        jamesHandoverSeats.push(handover.doorId);
        creditable = false;
      }
    }
    if (from && from === to) {
      selfHandoverDoors.push(handover.doorId);
      creditable = false;
    }

    let initiatedMs: number | null = null;
    if (!handover.initiationEvidenceRef.trim() || !handover.initiatedAt.trim()) {
      missingInitiationDoors.push(handover.doorId);
      creditable = false;
    } else {
      initiatedMs = parseTime(handover.initiatedAt, handover.handoverId);
      if (initiatedMs > nowMs) {
        throw new Error(`doors-license-handover-future-initiation:${handover.handoverId}`);
      }
    }
    let dueMs: number | null = null;
    if (!handover.dueAt.trim()) {
      missingInitiationDoors.push(handover.doorId);
      creditable = false;
    } else {
      dueMs = parseTime(handover.dueAt, handover.handoverId);
      if (initiatedMs !== null && dueMs <= initiatedMs) {
        throw new Error(`doors-license-handover-due-not-after-initiated:${handover.handoverId}`);
      }
    }

    const checklistComplete = ITEM_KINDS.every((kind) =>
      handover.checklist.some((item) => item.kind === kind && item.evidenceRef.trim()),
    );
    if (!checklistComplete) {
      incompleteChecklistDoors.push(handover.doorId);
      creditable = false;
    }
    if (handover.openActionCount !== handover.transferredActionCount) {
      actionMismatchDoors.push(handover.doorId);
      creditable = false;
    }

    // 确认:acknowledged/completed 须接任席本人+证据+时刻序。
    let acknowledgedMs: number | null = null;
    if (handover.status === 'acknowledged' || handover.status === 'completed') {
      const ackBy = handover.acknowledgedBySeat?.trim() ?? '';
      if (
        ackBy !== to ||
        !handover.acknowledgementEvidenceRef?.trim() ||
        !handover.acknowledgedAt?.trim()
      ) {
        unacknowledgedDoors.push(handover.doorId);
        creditable = false;
      } else {
        acknowledgedMs = parseTime(handover.acknowledgedAt, handover.handoverId);
        if (initiatedMs !== null && acknowledgedMs < initiatedMs) {
          throw new Error(`doors-license-handover-ack-before-initiated:${handover.handoverId}`);
        }
        if (acknowledgedMs > nowMs) {
          throw new Error(`doors-license-handover-future-ack:${handover.handoverId}`);
        }
      }
    }

    if (handover.status === 'completed') {
      if (!handover.effectiveAt?.trim() || !handover.completionEvidenceRef?.trim()) {
        missingCompletionDoors.push(handover.doorId);
        creditable = false;
      } else {
        const effectiveMs = parseTime(handover.effectiveAt, handover.handoverId);
        if (acknowledgedMs !== null && effectiveMs < acknowledgedMs) {
          throw new Error(
            `doors-license-handover-effective-before-ack:${handover.handoverId}`,
          );
        }
        if (effectiveMs > nowMs) {
          prematureCompletionDoors.push(handover.doorId);
          creditable = false;
        }
      }
      if (creditable) {
        completedDoors.push(handover.doorId);
        byFromSeat[from] = (byFromSeat[from] ?? 0) + 1;
        byToSeat[to] = (byToSeat[to] ?? 0) + 1;
      } else {
        pendingDoors.push(handover.doorId);
      }
    } else if (handover.status === 'proposed' || handover.status === 'acknowledged') {
      pendingDoors.push(handover.doorId);
      const count = (pendingByDoor.get(handover.doorId) ?? 0) + 1;
      pendingByDoor.set(handover.doorId, count);
      if (count > 1) duplicatePendingDoors.push(handover.doorId);
      if (dueMs !== null) {
        if (dueMs < nowMs) overdueDoors.push(handover.doorId);
        else if (dueMs - nowMs <= dueSoonMs) dueSoonDoors.push(handover.doorId);
      }
    } else {
      // rejected/cancelled:须理由+证据+有权处置席,不算闭合。
      const by = handover.dispositionBySeat?.trim() ?? '';
      const allowed =
        handover.status === 'rejected'
          ? by === to || by === 'commander'
          : by === from || by === 'commander';
      if (
        !allowed ||
        !handover.dispositionReason?.trim() ||
        !handover.dispositionEvidenceRef?.trim() ||
        !handover.dispositionAt?.trim()
      ) {
        undispositionedDoors.push(handover.doorId);
      } else {
        const dispositionMs = parseTime(handover.dispositionAt, handover.handoverId);
        if (initiatedMs !== null && dispositionMs < initiatedMs) {
          throw new Error(
            `doors-license-handover-disposition-before-initiated:${handover.handoverId}`,
          );
        }
        if (dispositionMs > nowMs) {
          throw new Error(`doors-license-handover-future-disposition:${handover.handoverId}`);
        }
      }
      if (handover.status === 'rejected') rejectedDoors.push(handover.doorId);
      else cancelledDoors.push(handover.doorId);
    }
  }

  const lists = [
    completedDoors,
    pendingDoors,
    rejectedDoors,
    cancelledDoors,
    duplicatePendingDoors,
    selfHandoverDoors,
    unknownSeatHandovers,
    jamesHandoverSeats,
    missingInitiationDoors,
    incompleteChecklistDoors,
    actionMismatchDoors,
    unacknowledgedDoors,
    prematureCompletionDoors,
    missingCompletionDoors,
    undispositionedDoors,
    overdueDoors,
    dueSoonDoors,
    purchaseForbiddenHandovers,
  ];
  for (const list of lists) list.sort();

  const passed =
    handovers.length > 0 &&
    completedDoors.length === handovers.length &&
    pendingDoors.length === 0 &&
    rejectedDoors.length === 0 &&
    cancelledDoors.length === 0 &&
    duplicatePendingDoors.length === 0 &&
    selfHandoverDoors.length === 0 &&
    unknownSeatHandovers.length === 0 &&
    jamesHandoverSeats.length === 0 &&
    missingInitiationDoors.length === 0 &&
    incompleteChecklistDoors.length === 0 &&
    actionMismatchDoors.length === 0 &&
    unacknowledgedDoors.length === 0 &&
    prematureCompletionDoors.length === 0 &&
    missingCompletionDoors.length === 0 &&
    undispositionedDoors.length === 0 &&
    overdueDoors.length === 0 &&
    purchaseForbiddenHandovers.length === 0;

  return {
    passed,
    totalHandovers: handovers.length,
    completedDoors,
    pendingDoors,
    rejectedDoors,
    cancelledDoors,
    duplicatePendingDoors,
    selfHandoverDoors,
    unknownSeatHandovers,
    jamesHandoverSeats,
    missingInitiationDoors,
    incompleteChecklistDoors,
    actionMismatchDoors,
    unacknowledgedDoors,
    prematureCompletionDoors,
    missingCompletionDoors,
    undispositionedDoors,
    overdueDoors,
    dueSoonDoors,
    purchaseForbiddenHandovers,
    byFromSeat,
    byToSeat,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 闭合断言:未全闭合抛并点名首件(私购/pending/拒绝/缺件/逾期)。 */
export function assertLicenseHandoversClosed(
  registry: LicenseHandoverRegistry,
  handovers: readonly LicenseHandover[],
  options: LicenseHandoverOptions,
): LicenseHandoverVerdict {
  const verdict = evaluateLicenseHandovers(registry, handovers, options);
  if (!verdict.passed) {
    const first =
      verdict.purchaseForbiddenHandovers[0] ??
      verdict.pendingDoors[0] ??
      verdict.rejectedDoors[0] ??
      verdict.cancelledDoors[0] ??
      verdict.incompleteChecklistDoors[0] ??
      verdict.actionMismatchDoors[0] ??
      verdict.overdueDoors[0] ??
      'empty';
    throw new Error(
      `doors-license-handover-not-closed:${first}` +
        `:completed=${verdict.completedDoors.length}/${verdict.totalHandovers}` +
        `:pending=${verdict.pendingDoors.length}` +
        `:rejected=${verdict.rejectedDoors.length}` +
        `:overdue=${verdict.overdueDoors.length}`,
    );
  }
  return verdict;
}
