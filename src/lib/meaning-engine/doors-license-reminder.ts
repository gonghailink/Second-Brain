// 意义引擎许可提醒口径 · 新功能片(liudi-new-s4w109-1225 · 2026-12-25)
//
// 背景:许可到期提醒片(s4w99)判哪扇门进提醒档、提醒发没发;
// 排期片(s4w107)判未来行动排没排。但一条提醒本身的生命周期
// ——何时触发、发给谁、发了没人确认怎么办、能不能暂缓、暂缓
// 到期谁再催、重复提醒会不会刷屏——没有一本账。本片建许可
// 提醒口径:逐条登记提醒,只判读触发/发送证据/确认/暂缓/升级/
// 重复/负荷,不真发提醒、不购许可、不碰 D1、不推仓。提醒账清
// ≠已真提醒≠已确认处理≠许可已续≠可售卖≠已送达≠闭环≠验收;
// 付费只停报,购许可恒禁 price=null。
//
// 口径:
// - 五类提醒固定登记:expiry/review/renewal/attribution/
//   paid-stop-report,种类外直接抛不自创类。状态五态:scheduled/
//   sent/acknowledged/snoozed/cancelled,状态外抛。
// - 收件席+升级席双齐且不得同席;席位只认 commander/liudi/
//   S1..S6,james 是付费停报裁定人不是日常提醒收件席,列
//   jamesRoutineRecipients 恒不通过;未知席逐件点名。提醒须
//   登记证据指针 reminderEvidenceRef,缺件不采信不算覆盖。
// - 触发账:scheduled 且 triggerAt 已到(恰到即到期)未发列
//   overdueUnsentEntries 恒不通过;未到列 upcomingEntries,
//   临近触发窗可配(默认 7 天只是口径起点)列 dueSoonEntries
//   如实报不冒充逾期。scheduled 自报发送/确认字段列
//   inconsistentEntries 不采信(没发先报已确认是垫账)。
// - 发送须证据:sent/acknowledged/snoozed 须 sentAt+
//   sendEvidenceRef 双齐才采信,sentAt 不得在未来、不得早于
//   triggerAt(提前发列 inconsistentEntries);缺件列
//   missingSendEvidenceEntries 恒不通过,不垫已提醒。
// - 确认账:acknowledged 须 ackAt+ackEvidenceRef+ackBySeat
//   三齐,确认人须是收件席本人(别人代确认不采信),ackAt
//   不得早于 sentAt、不得在未来;sent 未确认且距发送超过
//   确认窗(可配默认 3 天)列 ackOverdueEntries 并同步列
//   escalationDueEntries 恒不通过——发了没人认,须升级席接手,
//   不许提醒石沉大海;确认窗内列 awaitingAckEntries 如实报。
// - 暂缓有据:snoozed 须 snoozeUntil+snoozeReasonRef 双齐,
//   暂缓时长不得超过上限(可配默认 30 天),超限列
//   snoozeTooLongEntries;暂缓已到期(恰到即到期)仍挂 snoozed
//   列 snoozeExpiredEntries 恒不通过,到期须再催不许无限睡;
//   无据暂缓列 inconsistentEntries 照催不采信。
// - 取消留痕:cancelled 须 cancelReason,无理由不采信仍算
//   活跃;已取消不算覆盖、不挡新一轮提醒。
// - 重复活跃:同门同种类多条活跃提醒(scheduled/sent/
//   snoozed)逐键点名 duplicateActiveKeys 恒不通过,不双计
//   覆盖、不刷屏;acknowledged/cancelled 不挡新一轮。
// - 收件负荷封顶可配(默认每席活跃上限 60 只是口径起点),
//   超限收件席逐席点名 overloadedRecipients,byRecipient
//   逐席报活跃数。
// - 覆盖对账:有可采信活跃或已确认提醒的门算已覆盖,锚点
//   208 可注入、差额如实报 doorDelta;空集恒不通过
//   (空≠每门都有提醒)。
// - 私购恒禁:purchaseExecuted=true 逐件点名恒不通过;
//   purchasingEnabled=false、assertLicenseReminderPurchaseAllowed
//   恒抛。真发提醒同样不在本片:sendingEnabled=false、
//   assertLicenseReminderSendAllowed 恒抛,账清≠已真提醒。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseReminderKind =
  | 'expiry'
  | 'review'
  | 'renewal'
  | 'attribution'
  | 'paid-stop-report';
export type LicenseReminderStatus =
  | 'scheduled'
  | 'sent'
  | 'acknowledged'
  | 'snoozed'
  | 'cancelled';

const KINDS: readonly string[] = [
  'expiry',
  'review',
  'renewal',
  'attribution',
  'paid-stop-report',
];
const STATUSES: readonly string[] = [
  'scheduled',
  'sent',
  'acknowledged',
  'snoozed',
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

export interface LicenseReminderEntry {
  reminderId: string;
  doorId: string;
  kind: LicenseReminderKind;
  recipientSeat: string;
  escalationSeat: string;
  /** 触发时刻 ISO;到点未发即逾期未发。 */
  triggerAt: string;
  /** 提醒登记证据指针;必填,缺件不采信。 */
  reminderEvidenceRef: string;
  status: LicenseReminderStatus;
  sentAt?: string;
  sendEvidenceRef?: string;
  ackAt?: string;
  ackEvidenceRef?: string;
  ackBySeat?: string;
  snoozeUntil?: string;
  snoozeReasonRef?: string;
  cancelReason?: string;
  purchaseExecuted?: boolean;
}

export interface LicenseReminderOptions {
  /** 判读时刻 ISO,必填注入可复现。 */
  now: string;
  /** 临近触发窗天数,可配;默认 7 只是口径起点。 */
  dueSoonDays?: number;
  /** 发送后确认窗天数,可配;默认 3。 */
  ackWindowDays?: number;
  /** 暂缓时长上限天数,可配;默认 30。 */
  maxSnoozeDays?: number;
  /** 每席活跃提醒上限,可配;默认 60。 */
  maxActivePerRecipient?: number;
  expectedDoors?: number;
}

export interface LicenseReminderVerdict {
  passed: boolean;
  entries: number;
  coveredDoors: number;
  expectedDoors: number;
  doorDelta: number;
  now: string;
  dueSoonDays: number;
  ackWindowDays: number;
  maxSnoozeDays: number;
  maxActivePerRecipient: number;
  upcomingEntries: string[];
  dueSoonEntries: string[];
  overdueUnsentEntries: string[];
  awaitingAckEntries: string[];
  ackOverdueEntries: string[];
  escalationDueEntries: string[];
  acknowledgedEntries: string[];
  snoozedEntries: string[];
  snoozeExpiredEntries: string[];
  snoozeTooLongEntries: string[];
  cancelledEntries: string[];
  inconsistentEntries: string[];
  missingEvidenceEntries: string[];
  missingSendEvidenceEntries: string[];
  missingAckEntries: string[];
  jamesRoutineRecipients: string[];
  unknownSeatEntries: string[];
  duplicateActiveKeys: string[];
  overloadedRecipients: string[];
  byRecipient: Record<string, number>;
  purchaseForbiddenEntries: string[];
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseReminder {
  enabled: boolean;
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const LICENSE_REMINDER_SNAPSHOT = {
  at: '2026-12-25T17:24:30+08:00',
  overviewDoors: 208,
  defaultDueSoonDays: 7,
  defaultAckWindowDays: 3,
  defaultMaxSnoozeDays: 30,
  defaultMaxActivePerRecipient: 60,
  sendingEnabled: false,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseReminder(enabled = false): LicenseReminder {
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

function assertEnabled(reminder: LicenseReminder): void {
  if (!reminder.enabled) throw new Error('doors-license-reminder-disabled');
}

function parseRequired(value: string, id: string, field: string): number {
  const ms = Date.parse(value ?? '');
  if (!value?.trim() || Number.isNaN(ms)) {
    throw new Error(`doors-license-reminder-bad-${field}:${id}:${String(value)}`);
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
    throw new Error(`doors-license-reminder-bad-${field}:${id}:${value}`);
  }
  return ms;
}

export function judgeLicenseReminder(
  reminder: LicenseReminder,
  entries: readonly LicenseReminderEntry[],
  options: LicenseReminderOptions,
): LicenseReminderVerdict {
  assertEnabled(reminder);
  const nowMs = Date.parse(options.now ?? '');
  if (!options.now?.trim() || Number.isNaN(nowMs)) {
    throw new Error(`doors-license-reminder-bad-now:${String(options.now)}`);
  }
  const dueSoonDays = options.dueSoonDays ?? LICENSE_REMINDER_SNAPSHOT.defaultDueSoonDays;
  const ackWindowDays =
    options.ackWindowDays ?? LICENSE_REMINDER_SNAPSHOT.defaultAckWindowDays;
  const maxSnoozeDays =
    options.maxSnoozeDays ?? LICENSE_REMINDER_SNAPSHOT.defaultMaxSnoozeDays;
  const maxActivePerRecipient =
    options.maxActivePerRecipient ??
    LICENSE_REMINDER_SNAPSHOT.defaultMaxActivePerRecipient;
  for (const [name, value] of [
    ['due-soon-days', dueSoonDays],
    ['ack-window-days', ackWindowDays],
    ['max-snooze-days', maxSnoozeDays],
    ['max-active-per-recipient', maxActivePerRecipient],
  ] as const) {
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`doors-license-reminder-bad-${name}:${value}`);
    }
  }
  const expectedDoors = options.expectedDoors ?? LICENSE_REMINDER_SNAPSHOT.overviewDoors;
  if (!Number.isInteger(expectedDoors) || expectedDoors < 0) {
    throw new Error(`doors-license-reminder-bad-expected:doors:${expectedDoors}`);
  }

  const seen = new Set<string>();
  const lists = {
    upcomingEntries: [] as string[],
    dueSoonEntries: [] as string[],
    overdueUnsentEntries: [] as string[],
    awaitingAckEntries: [] as string[],
    ackOverdueEntries: [] as string[],
    escalationDueEntries: [] as string[],
    acknowledgedEntries: [] as string[],
    snoozedEntries: [] as string[],
    snoozeExpiredEntries: [] as string[],
    snoozeTooLongEntries: [] as string[],
    cancelledEntries: [] as string[],
    inconsistentEntries: [] as string[],
    missingEvidenceEntries: [] as string[],
    missingSendEvidenceEntries: [] as string[],
    missingAckEntries: [] as string[],
    jamesRoutineRecipients: [] as string[],
    unknownSeatEntries: [] as string[],
    purchaseForbiddenEntries: [] as string[],
  };
  const activeKeys = new Map<string, number>();
  const covered = new Set<string>();
  const byRecipient: Record<string, number> = {};

  for (const entry of entries) {
    if (!entry.reminderId?.trim()) throw new Error('doors-license-reminder-empty-id');
    if (seen.has(entry.reminderId)) {
      throw new Error(`doors-license-reminder-duplicate-id:${entry.reminderId}`);
    }
    seen.add(entry.reminderId);
    if (!entry.doorId?.trim()) {
      throw new Error(`doors-license-reminder-empty-door:${entry.reminderId}`);
    }
    if (!KINDS.includes(entry.kind)) {
      throw new Error(
        `doors-license-reminder-bad-kind:${entry.reminderId}:${String(entry.kind)}`,
      );
    }
    if (!STATUSES.includes(entry.status)) {
      throw new Error(
        `doors-license-reminder-bad-status:${entry.reminderId}:${String(entry.status)}`,
      );
    }
    if (
      entry.purchaseExecuted !== undefined &&
      typeof entry.purchaseExecuted !== 'boolean'
    ) {
      throw new Error(
        `doors-license-reminder-bad-purchase-executed:${entry.reminderId}:${String(entry.purchaseExecuted)}`,
      );
    }
    if (entry.purchaseExecuted) lists.purchaseForbiddenEntries.push(entry.reminderId);

    const triggerMs = parseRequired(entry.triggerAt, entry.reminderId, 'trigger-at');
    const sentMs = parseOptional(entry.sentAt, entry.reminderId, 'sent-at');
    const ackMs = parseOptional(entry.ackAt, entry.reminderId, 'ack-at');
    const snoozeMs = parseOptional(entry.snoozeUntil, entry.reminderId, 'snooze-until');

    // 席位账:收件+升级双齐不同席,james 非日常收件席。
    let seatBad = false;
    for (const seat of [entry.recipientSeat, entry.escalationSeat]) {
      if (!seat?.trim() || !SEATS.includes(seat)) {
        lists.unknownSeatEntries.push(entry.reminderId);
        seatBad = true;
        break;
      }
    }
    if (
      !seatBad &&
      entry.recipientSeat.trim() === entry.escalationSeat.trim()
    ) {
      lists.inconsistentEntries.push(entry.reminderId);
      seatBad = true;
    }
    if (entry.recipientSeat === 'james' || entry.escalationSeat === 'james') {
      lists.jamesRoutineRecipients.push(entry.reminderId);
    }
    if (!entry.reminderEvidenceRef?.trim()) {
      lists.missingEvidenceEntries.push(entry.reminderId);
    }
    const credibleBase =
      !seatBad &&
      entry.recipientSeat !== 'james' &&
      entry.escalationSeat !== 'james' &&
      Boolean(entry.reminderEvidenceRef?.trim());

    const hasSendFields = sentMs !== null || Boolean(entry.sendEvidenceRef?.trim());
    const hasAckFields =
      ackMs !== null ||
      Boolean(entry.ackEvidenceRef?.trim()) ||
      Boolean(entry.ackBySeat?.trim());

    let active = false;
    let covers = false;

    if (entry.status === 'cancelled') {
      if (entry.cancelReason?.trim()) {
        lists.cancelledEntries.push(entry.reminderId);
      } else {
        // 无理由取消不采信,仍算活跃待处理。
        lists.inconsistentEntries.push(entry.reminderId);
        active = true;
        covers = credibleBase;
      }
    } else if (entry.status === 'scheduled') {
      active = true;
      covers = credibleBase;
      if (hasSendFields || hasAckFields || snoozeMs !== null) {
        lists.inconsistentEntries.push(entry.reminderId);
      }
      if (triggerMs <= nowMs) {
        lists.overdueUnsentEntries.push(entry.reminderId);
      } else {
        lists.upcomingEntries.push(entry.reminderId);
        if (triggerMs <= nowMs + dueSoonDays * DAY_MS) {
          lists.dueSoonEntries.push(entry.reminderId);
        }
      }
    } else {
      // sent / acknowledged / snoozed:发送证据双齐才采信。
      const sendCredible =
        sentMs !== null && Boolean(entry.sendEvidenceRef?.trim());
      if (!sendCredible) {
        lists.missingSendEvidenceEntries.push(entry.reminderId);
      } else if (sentMs > nowMs || sentMs < triggerMs) {
        lists.inconsistentEntries.push(entry.reminderId);
      }
      const sendOk = sendCredible && sentMs <= nowMs && sentMs >= triggerMs;

      if (entry.status === 'sent') {
        active = true;
        covers = credibleBase && sendOk;
        if (hasAckFields || snoozeMs !== null) {
          lists.inconsistentEntries.push(entry.reminderId);
        }
        if (sendOk) {
          if (nowMs - sentMs > ackWindowDays * DAY_MS) {
            lists.ackOverdueEntries.push(entry.reminderId);
            lists.escalationDueEntries.push(entry.reminderId);
          } else {
            lists.awaitingAckEntries.push(entry.reminderId);
          }
        }
      } else if (entry.status === 'acknowledged') {
        const ackCredible =
          ackMs !== null &&
          Boolean(entry.ackEvidenceRef?.trim()) &&
          entry.ackBySeat === entry.recipientSeat;
        if (!ackCredible) {
          lists.missingAckEntries.push(entry.reminderId);
          active = true;
        } else if (sendOk && (ackMs < sentMs || ackMs > nowMs)) {
          lists.inconsistentEntries.push(entry.reminderId);
          active = true;
        } else if (sendOk) {
          lists.acknowledgedEntries.push(entry.reminderId);
          covers = credibleBase;
        } else {
          active = true;
        }
      } else {
        // snoozed
        active = true;
        covers = credibleBase && sendOk;
        if (hasAckFields) lists.inconsistentEntries.push(entry.reminderId);
        if (snoozeMs === null || !entry.snoozeReasonRef?.trim()) {
          lists.inconsistentEntries.push(entry.reminderId);
        } else {
          lists.snoozedEntries.push(entry.reminderId);
          if (snoozeMs - nowMs > maxSnoozeDays * DAY_MS) {
            lists.snoozeTooLongEntries.push(entry.reminderId);
          }
          if (snoozeMs <= nowMs) {
            lists.snoozeExpiredEntries.push(entry.reminderId);
          }
        }
      }
    }

    if (active) {
      const key = `${entry.doorId}:${entry.kind}`;
      activeKeys.set(key, (activeKeys.get(key) ?? 0) + 1);
      const seat = entry.recipientSeat?.trim();
      if (seat && SEATS.includes(seat) && seat !== 'james') {
        byRecipient[seat] = (byRecipient[seat] ?? 0) + 1;
      }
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
    lists.overdueUnsentEntries.length === 0 &&
    lists.ackOverdueEntries.length === 0 &&
    lists.snoozeExpiredEntries.length === 0 &&
    lists.snoozeTooLongEntries.length === 0 &&
    lists.inconsistentEntries.length === 0 &&
    lists.missingEvidenceEntries.length === 0 &&
    lists.missingSendEvidenceEntries.length === 0 &&
    lists.missingAckEntries.length === 0 &&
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
    dueSoonDays,
    ackWindowDays,
    maxSnoozeDays,
    maxActivePerRecipient,
    ...lists,
    duplicateActiveKeys,
    overloadedRecipients,
    byRecipient,
    sendingEnabled: false,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 提醒断言:不过抛并点名首件问题与逾期/确认逾期/升级数。 */
export function assertLicenseReminderClean(
  reminder: LicenseReminder,
  entries: readonly LicenseReminderEntry[],
  options: LicenseReminderOptions,
): LicenseReminderVerdict {
  const verdict = judgeLicenseReminder(reminder, entries, options);
  if (!verdict.passed) {
    const first =
      verdict.overdueUnsentEntries[0] ??
      verdict.ackOverdueEntries[0] ??
      verdict.snoozeExpiredEntries[0] ??
      verdict.missingSendEvidenceEntries[0] ??
      verdict.missingAckEntries[0] ??
      verdict.purchaseForbiddenEntries[0] ??
      verdict.inconsistentEntries[0] ??
      verdict.duplicateActiveKeys[0] ??
      'count';
    throw new Error(
      `doors-license-reminder-not-clean:${first}` +
        `:covered=${verdict.coveredDoors}/${verdict.expectedDoors}` +
        `:overdueUnsent=${verdict.overdueUnsentEntries.length}` +
        `:ackOverdue=${verdict.ackOverdueEntries.length}` +
        `:escalationDue=${verdict.escalationDueEntries.length}` +
        `:purchaseForbidden=${verdict.purchaseForbiddenEntries.length}`,
    );
  }
  return verdict;
}

/**
 * 真发提醒断言恒抛:本片只判读点名,不代发。提醒通道另账施工,
 * 账清≠已真提醒。
 */
export function assertLicenseReminderSendAllowed(
  reminder: LicenseReminder,
  reminderId: string,
): never {
  assertEnabled(reminder);
  throw new Error(`doors-license-reminder-send-disabled:${reminderId}`);
}

/**
 * 购许可断言恒抛:提醒敲钟≠可购。钱保留域 price=null,
 * 购许可续费须掌舵人另账裁定,本片永不执行。
 */
export function assertLicenseReminderPurchaseAllowed(
  reminder: LicenseReminder,
  reminderId: string,
): never {
  assertEnabled(reminder);
  throw new Error(`doors-license-reminder-purchase-disabled:price=null:${reminderId}`);
}
