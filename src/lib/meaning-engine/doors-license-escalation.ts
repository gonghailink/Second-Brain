// 意义引擎许可升级提醒口径 · 新功能片(liudi-new-s4w110-1225 · 2026-12-25)
//
// 背景:提醒片(s4w109)判提醒发了没人确认须升级,但升级本身
// ——升到哪一级、升给谁、升级后多久须确认、确认后多久须办结、
// 还没办结要不要再升一级、升级会不会重复刷屏——没有一本账。
// 本片建许可升级提醒口径:逐条登记升级,只判读级别/席位/证据/
// 确认/办结/逾期/再升级/重复/负荷,不真发提醒、不购许可、
// 不碰 D1、不推仓。升级账清≠已真升级≠已确认≠已办结≠许可
// 已续≠可售卖≠已送达≠闭环≠验收;付费只停报,购许可恒禁
// price=null。
//
// 口径:
// - 五类与提醒片同登记:expiry/review/renewal/attribution/
//   paid-stop-report,种类外直接抛。升级理由五类:ack-overdue/
//   snooze-expired/overdue-action/license-tightened/paid-stop,
//   理由外抛。状态四态:pending/acknowledged/resolved/cancelled。
// - 级别 1..3 整数:1=责任席自升备份席,2=升指挥官以外升级席,
//   3=只许升 commander;级别外抛。L3 收件非 commander 列
//   levelSeatMismatchEntries 恒不通过,不拿低级别冒充升到顶。
// - 发起席+收件席双齐且不得同席(自升自接不算升级);席位只认
//   commander/liudi/S1..S6,james 是付费停报裁定人不是日常升级
//   收件席,列 jamesRoutineRecipients 恒不通过;未知席逐件点名。
//   升级须登记证据 escalationEvidenceRef,缺件不采信不算覆盖。
// - 升级时刻 escalatedAt 必填、不得在未来;pending 未确认且距
//   升级超过确认窗(可配默认 1 天)列 ackOverdueEntries 恒不
//   通过,确认窗内列 awaitingAckEntries 如实报。pending 自报
//   确认/办结字段列 inconsistentEntries 不采信。
// - 确认须 ackAt+ackEvidenceRef+ackBySeat 三齐,确认人须收件席
//   本人,ackAt 不得早于 escalatedAt、不得在未来;缺件列
//   missingAckEntries。acknowledged 未办结且距确认超过办结窗
//   (可配默认 3 天)列 resolveOverdueEntries,并同步列
//   reEscalationDueEntries(级别<3 才列,L3 已到顶列
//   topLevelStuckEntries)恒不通过——升上去还不动,要么再升
//   一级要么指挥官亲办,不许升级石沉大海;办结窗内列
//   awaitingResolveEntries 如实报。
// - 办结须 resolvedAt+resolveEvidenceRef+resolvedBySeat 三齐,
//   办结人须收件席本人,resolvedAt 不得早于 ackAt(无确认直接
//   办结列 inconsistentEntries 不采信,升级不许跳确认)、不得在
//   未来;缺件列 missingResolveEntries。
// - 取消留痕:cancelled 须 cancelReason,无理由不采信仍算活跃;
//   已取消不算覆盖、不挡新一轮升级。
// - 重复活跃:同门同种类同级别多条活跃(pending/acknowledged)
//   逐键点名 duplicateActiveKeys 恒不通过,不双计覆盖;不同
//   级别同门并存是逐级升级链,不算重复。
// - 收件负荷封顶可配(默认每席活跃上限 60 只是口径起点),
//   超限逐席点名 overloadedRecipients,byRecipient 逐席报数,
//   byLevel 逐级报活跃数。
// - 覆盖对账:有可采信活跃或已办结升级的门算已覆盖,锚点
//   208 可注入、差额如实报 doorDelta;空集恒不通过。
// - 私购恒禁:purchaseExecuted=true 逐件点名恒不通过;
//   purchasingEnabled=false、assertLicenseEscalationPurchaseAllowed
//   恒抛。真发同样不在本片:sendingEnabled=false、
//   assertLicenseEscalationSendAllowed 恒抛,账清≠已真升级。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseEscalationKind =
  | 'expiry'
  | 'review'
  | 'renewal'
  | 'attribution'
  | 'paid-stop-report';
export type LicenseEscalationReason =
  | 'ack-overdue'
  | 'snooze-expired'
  | 'overdue-action'
  | 'license-tightened'
  | 'paid-stop';
export type LicenseEscalationStatus =
  | 'pending'
  | 'acknowledged'
  | 'resolved'
  | 'cancelled';

const KINDS: readonly string[] = [
  'expiry',
  'review',
  'renewal',
  'attribution',
  'paid-stop-report',
];
const REASONS: readonly string[] = [
  'ack-overdue',
  'snooze-expired',
  'overdue-action',
  'license-tightened',
  'paid-stop',
];
const STATUSES: readonly string[] = [
  'pending',
  'acknowledged',
  'resolved',
  'cancelled',
];
const SEATS: readonly string[] = [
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
const DAY_MS = 86_400_000;

export interface LicenseEscalationEntry {
  escalationId: string;
  doorId: string;
  kind: LicenseEscalationKind;
  reason: LicenseEscalationReason;
  /** 升级级别 1..3;3 只许升 commander。 */
  level: number;
  fromSeat: string;
  toSeat: string;
  /** 升级时刻 ISO;必填,不得在未来。 */
  escalatedAt: string;
  /** 升级登记证据指针;必填,缺件不采信。 */
  escalationEvidenceRef: string;
  status: LicenseEscalationStatus;
  ackAt?: string;
  ackEvidenceRef?: string;
  ackBySeat?: string;
  resolvedAt?: string;
  resolveEvidenceRef?: string;
  resolvedBySeat?: string;
  cancelReason?: string;
  purchaseExecuted?: boolean;
}

export interface LicenseEscalationOptions {
  /** 判读时刻 ISO,必填注入可复现。 */
  now: string;
  /** 升级后确认窗天数,可配;默认 1 只是口径起点。 */
  ackWindowDays?: number;
  /** 确认后办结窗天数,可配;默认 3。 */
  resolveWindowDays?: number;
  /** 每席活跃升级上限,可配;默认 60。 */
  maxActivePerRecipient?: number;
  expectedDoors?: number;
}

export interface LicenseEscalationVerdict {
  passed: boolean;
  entries: number;
  coveredDoors: number;
  expectedDoors: number;
  doorDelta: number;
  now: string;
  ackWindowDays: number;
  resolveWindowDays: number;
  maxActivePerRecipient: number;
  awaitingAckEntries: string[];
  ackOverdueEntries: string[];
  awaitingResolveEntries: string[];
  resolveOverdueEntries: string[];
  reEscalationDueEntries: string[];
  topLevelStuckEntries: string[];
  resolvedEntries: string[];
  cancelledEntries: string[];
  inconsistentEntries: string[];
  missingEvidenceEntries: string[];
  missingAckEntries: string[];
  missingResolveEntries: string[];
  levelSeatMismatchEntries: string[];
  jamesRoutineRecipients: string[];
  unknownSeatEntries: string[];
  duplicateActiveKeys: string[];
  overloadedRecipients: string[];
  byRecipient: Record<string, number>;
  byLevel: Record<string, number>;
  purchaseForbiddenEntries: string[];
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseEscalation {
  enabled: boolean;
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const LICENSE_ESCALATION_SNAPSHOT = {
  at: '2026-12-25T17:27:30+08:00',
  overviewDoors: 208,
  defaultAckWindowDays: 1,
  defaultResolveWindowDays: 3,
  defaultMaxActivePerRecipient: 60,
  sendingEnabled: false,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseEscalation(enabled = false): LicenseEscalation {
  return {
    enabled,
    sendingEnabled: false,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(escalation: LicenseEscalation): void {
  if (!escalation.enabled) throw new Error('doors-license-escalation-disabled');
}

function parseRequired(value: string, id: string, field: string): number {
  const ms = Date.parse(value ?? '');
  if (!value?.trim() || Number.isNaN(ms)) {
    throw new Error(`doors-license-escalation-bad-${field}:${id}:${String(value)}`);
  }
  return ms;
}

function parseOptional(
  value: string | undefined,
  id: string,
  field: string,
): number | null {
  if (!value?.trim()) return null;
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) {
    throw new Error(`doors-license-escalation-bad-${field}:${id}:${value}`);
  }
  return ms;
}

export function judgeLicenseEscalation(
  escalation: LicenseEscalation,
  entries: readonly LicenseEscalationEntry[],
  options: LicenseEscalationOptions,
): LicenseEscalationVerdict {
  assertEnabled(escalation);
  const nowMs = Date.parse(options.now ?? '');
  if (!options.now?.trim() || Number.isNaN(nowMs)) {
    throw new Error(`doors-license-escalation-bad-now:${String(options.now)}`);
  }
  const ackWindowDays =
    options.ackWindowDays ?? LICENSE_ESCALATION_SNAPSHOT.defaultAckWindowDays;
  const resolveWindowDays =
    options.resolveWindowDays ??
    LICENSE_ESCALATION_SNAPSHOT.defaultResolveWindowDays;
  const maxActivePerRecipient =
    options.maxActivePerRecipient ??
    LICENSE_ESCALATION_SNAPSHOT.defaultMaxActivePerRecipient;
  for (const [name, value] of [
    ['ack-window-days', ackWindowDays],
    ['resolve-window-days', resolveWindowDays],
    ['max-active-per-recipient', maxActivePerRecipient],
  ] as const) {
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`doors-license-escalation-bad-${name}:${value}`);
    }
  }
  const expectedDoors =
    options.expectedDoors ?? LICENSE_ESCALATION_SNAPSHOT.overviewDoors;
  if (!Number.isInteger(expectedDoors) || expectedDoors < 0) {
    throw new Error(`doors-license-escalation-bad-expected:doors:${expectedDoors}`);
  }

  const seen = new Set<string>();
  const lists = {
    awaitingAckEntries: [] as string[],
    ackOverdueEntries: [] as string[],
    awaitingResolveEntries: [] as string[],
    resolveOverdueEntries: [] as string[],
    reEscalationDueEntries: [] as string[],
    topLevelStuckEntries: [] as string[],
    resolvedEntries: [] as string[],
    cancelledEntries: [] as string[],
    inconsistentEntries: [] as string[],
    missingEvidenceEntries: [] as string[],
    missingAckEntries: [] as string[],
    missingResolveEntries: [] as string[],
    levelSeatMismatchEntries: [] as string[],
    jamesRoutineRecipients: [] as string[],
    unknownSeatEntries: [] as string[],
    purchaseForbiddenEntries: [] as string[],
  };
  const activeKeys = new Map<string, number>();
  const covered = new Set<string>();
  const byRecipient: Record<string, number> = {};
  const byLevel: Record<string, number> = {};

  for (const entry of entries) {
    if (!entry.escalationId?.trim()) {
      throw new Error('doors-license-escalation-empty-id');
    }
    if (seen.has(entry.escalationId)) {
      throw new Error(
        `doors-license-escalation-duplicate-id:${entry.escalationId}`,
      );
    }
    seen.add(entry.escalationId);
    if (!entry.doorId?.trim()) {
      throw new Error(`doors-license-escalation-empty-door:${entry.escalationId}`);
    }
    if (!KINDS.includes(entry.kind)) {
      throw new Error(
        `doors-license-escalation-bad-kind:${entry.escalationId}:${String(entry.kind)}`,
      );
    }
    if (!REASONS.includes(entry.reason)) {
      throw new Error(
        `doors-license-escalation-bad-reason:${entry.escalationId}:${String(entry.reason)}`,
      );
    }
    if (!STATUSES.includes(entry.status)) {
      throw new Error(
        `doors-license-escalation-bad-status:${entry.escalationId}:${String(entry.status)}`,
      );
    }
    if (!Number.isInteger(entry.level) || entry.level < 1 || entry.level > 3) {
      throw new Error(
        `doors-license-escalation-bad-level:${entry.escalationId}:${String(entry.level)}`,
      );
    }
    if (
      entry.purchaseExecuted !== undefined &&
      typeof entry.purchaseExecuted !== 'boolean'
    ) {
      throw new Error(
        `doors-license-escalation-bad-purchase-executed:${entry.escalationId}:${String(entry.purchaseExecuted)}`,
      );
    }
    if (entry.purchaseExecuted) {
      lists.purchaseForbiddenEntries.push(entry.escalationId);
    }

    const escalatedMs = parseRequired(
      entry.escalatedAt,
      entry.escalationId,
      'escalated-at',
    );
    const ackMs = parseOptional(entry.ackAt, entry.escalationId, 'ack-at');
    const resolvedMs = parseOptional(
      entry.resolvedAt,
      entry.escalationId,
      'resolved-at',
    );

    // 席位账:发起+收件双齐不同席,james 非日常收件席,L3 只升指挥官。
    let seatBad = false;
    for (const seat of [entry.fromSeat, entry.toSeat]) {
      if (!seat?.trim() || !SEATS.includes(seat)) {
        lists.unknownSeatEntries.push(entry.escalationId);
        seatBad = true;
        break;
      }
    }
    if (!seatBad && entry.fromSeat.trim() === entry.toSeat.trim()) {
      lists.inconsistentEntries.push(entry.escalationId);
      seatBad = true;
    }
    if (entry.fromSeat === 'james' || entry.toSeat === 'james') {
      lists.jamesRoutineRecipients.push(entry.escalationId);
    }
    if (entry.level === 3 && entry.toSeat !== 'commander') {
      lists.levelSeatMismatchEntries.push(entry.escalationId);
    }
    if (!entry.escalationEvidenceRef?.trim()) {
      lists.missingEvidenceEntries.push(entry.escalationId);
    }
    if (escalatedMs > nowMs) {
      lists.inconsistentEntries.push(entry.escalationId);
    }
    const credibleBase =
      !seatBad &&
      entry.fromSeat !== 'james' &&
      entry.toSeat !== 'james' &&
      !(entry.level === 3 && entry.toSeat !== 'commander') &&
      Boolean(entry.escalationEvidenceRef?.trim()) &&
      escalatedMs <= nowMs;

    const hasAckFields =
      ackMs !== null ||
      Boolean(entry.ackEvidenceRef?.trim()) ||
      Boolean(entry.ackBySeat?.trim());
    const hasResolveFields =
      resolvedMs !== null ||
      Boolean(entry.resolveEvidenceRef?.trim()) ||
      Boolean(entry.resolvedBySeat?.trim());
    const ackCredible =
      ackMs !== null &&
      Boolean(entry.ackEvidenceRef?.trim()) &&
      entry.ackBySeat === entry.toSeat &&
      ackMs >= escalatedMs &&
      ackMs <= nowMs;

    let active = false;
    let covers = false;

    if (entry.status === 'cancelled') {
      if (entry.cancelReason?.trim()) {
        lists.cancelledEntries.push(entry.escalationId);
      } else {
        lists.inconsistentEntries.push(entry.escalationId);
        active = true;
        covers = credibleBase;
      }
    } else if (entry.status === 'pending') {
      active = true;
      covers = credibleBase;
      if (hasAckFields || hasResolveFields) {
        lists.inconsistentEntries.push(entry.escalationId);
      }
      if (escalatedMs <= nowMs) {
        if (nowMs - escalatedMs > ackWindowDays * DAY_MS) {
          lists.ackOverdueEntries.push(entry.escalationId);
        } else {
          lists.awaitingAckEntries.push(entry.escalationId);
        }
      }
    } else if (entry.status === 'acknowledged') {
      active = true;
      if (!ackCredible) {
        lists.missingAckEntries.push(entry.escalationId);
      } else {
        covers = credibleBase;
        if (hasResolveFields) {
          lists.inconsistentEntries.push(entry.escalationId);
        }
        if (nowMs - (ackMs as number) > resolveWindowDays * DAY_MS) {
          lists.resolveOverdueEntries.push(entry.escalationId);
          if (entry.level < 3) {
            lists.reEscalationDueEntries.push(entry.escalationId);
          } else {
            lists.topLevelStuckEntries.push(entry.escalationId);
          }
        } else {
          lists.awaitingResolveEntries.push(entry.escalationId);
        }
      }
    } else {
      // resolved:确认+办结双齐才采信,不许跳确认直接办结。
      if (!ackCredible) {
        lists.inconsistentEntries.push(entry.escalationId);
        active = true;
      }
      const resolveCredible =
        resolvedMs !== null &&
        Boolean(entry.resolveEvidenceRef?.trim()) &&
        entry.resolvedBySeat === entry.toSeat &&
        (ackMs === null || resolvedMs >= ackMs) &&
        resolvedMs <= nowMs;
      if (!resolveCredible) {
        lists.missingResolveEntries.push(entry.escalationId);
        active = true;
      }
      if (ackCredible && resolveCredible) {
        lists.resolvedEntries.push(entry.escalationId);
        covers = credibleBase;
      }
    }

    if (active) {
      const key = `${entry.doorId}:${entry.kind}:${entry.level}`;
      activeKeys.set(key, (activeKeys.get(key) ?? 0) + 1);
      const seat = entry.toSeat?.trim();
      if (seat && SEATS.includes(seat) && seat !== 'james') {
        byRecipient[seat] = (byRecipient[seat] ?? 0) + 1;
      }
      const levelKey = `L${entry.level}`;
      byLevel[levelKey] = (byLevel[levelKey] ?? 0) + 1;
    }
    if (covers) covered.add(entry.doorId);
  }

  const duplicateActiveKeys = [...activeKeys.entries()]
    .filter(([, count]) => count > 1)
    .map(([key]) => key)
    .sort();
  const overloadedRecipients = Object.entries(byRecipient)
    .filter(([, count]) => count > maxActivePerRecipient)
    .map(([seat]) => seat)
    .sort();
  for (const list of Object.values(lists)) list.sort();

  const passed =
    entries.length > 0 &&
    covered.size === expectedDoors &&
    lists.ackOverdueEntries.length === 0 &&
    lists.resolveOverdueEntries.length === 0 &&
    lists.inconsistentEntries.length === 0 &&
    lists.missingEvidenceEntries.length === 0 &&
    lists.missingAckEntries.length === 0 &&
    lists.missingResolveEntries.length === 0 &&
    lists.levelSeatMismatchEntries.length === 0 &&
    lists.jamesRoutineRecipients.length === 0 &&
    lists.unknownSeatEntries.length === 0 &&
    duplicateActiveKeys.length === 0 &&
    overloadedRecipients.length === 0 &&
    lists.purchaseForbiddenEntries.length === 0;

  return {
    passed,
    entries: entries.length,
    coveredDoors: covered.size,
    expectedDoors,
    doorDelta: covered.size - expectedDoors,
    now: options.now,
    ackWindowDays,
    resolveWindowDays,
    maxActivePerRecipient,
    ...lists,
    duplicateActiveKeys,
    overloadedRecipients,
    byRecipient,
    byLevel,
    sendingEnabled: false,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 升级断言:不过抛并点名首件问题与确认/办结逾期/再升级数。 */
export function assertLicenseEscalationClean(
  escalation: LicenseEscalation,
  entries: readonly LicenseEscalationEntry[],
  options: LicenseEscalationOptions,
): LicenseEscalationVerdict {
  const verdict = judgeLicenseEscalation(escalation, entries, options);
  if (!verdict.passed) {
    const first =
      verdict.ackOverdueEntries[0] ??
      verdict.resolveOverdueEntries[0] ??
      verdict.missingAckEntries[0] ??
      verdict.missingResolveEntries[0] ??
      verdict.levelSeatMismatchEntries[0] ??
      verdict.purchaseForbiddenEntries[0] ??
      verdict.inconsistentEntries[0] ??
      verdict.duplicateActiveKeys[0] ??
      'count';
    throw new Error(
      `doors-license-escalation-not-clean:${first}` +
        `:covered=${verdict.coveredDoors}/${verdict.expectedDoors}` +
        `:ackOverdue=${verdict.ackOverdueEntries.length}` +
        `:resolveOverdue=${verdict.resolveOverdueEntries.length}` +
        `:reEscalationDue=${verdict.reEscalationDueEntries.length}` +
        `:topLevelStuck=${verdict.topLevelStuckEntries.length}` +
        `:purchaseForbidden=${verdict.purchaseForbiddenEntries.length}`,
    );
  }
  return verdict;
}

/**
 * 真发升级提醒断言恒抛:本片只判读点名,不代发。提醒通道另账
 * 施工,账清≠已真升级。
 */
export function assertLicenseEscalationSendAllowed(
  escalation: LicenseEscalation,
  escalationId: string,
): never {
  assertEnabled(escalation);
  throw new Error(`doors-license-escalation-send-disabled:${escalationId}`);
}

/**
 * 购许可断言恒抛:升级敲钟≠可购。钱保留域 price=null,
 * 购许可续费须掌舵人另账裁定,本片永不执行。
 */
export function assertLicenseEscalationPurchaseAllowed(
  escalation: LicenseEscalation,
  escalationId: string,
): never {
  assertEnabled(escalation);
  throw new Error(
    `doors-license-escalation-purchase-disabled:price=null:${escalationId}`,
  );
}
