// 意义引擎许可日历口径 · 新功能片(liudi-new-s4w108-1225 · 2026-12-25)
//
// 背景:排期片管未来条目何时开工/到期/谁负责,行动队列管已欠
// 行动怎么排;但把排期落到日历面上看——哪天扎堆、哪席同日撞车、
// 哪件落在周末/节假日没人值守、窗口内哪门没排上——没有一本
// 日历账。排了期≠日历上排得下,日历齐≠许可已核实可售卖≠
// 已送达≠闭环≠验收。本片只判读日历落点,不购许可、不真发
// 提醒、不碰 D1、不推仓;付费只停报,购许可恒禁。
//
// 口径:
// - 六类事件固定登记:expiry/renewal/review/verify-license/
//   attribution/paid-stop-report,种类外直接抛不自创类。状态三态:
//   scheduled/completed/cancelled;completed 须完成证据才采信,
//   cancelled 须取消理由,无据不采信不算覆盖。
// - 日期只认 YYYY-MM-DD 日历日,星期按 UTC 日历算不猜时区;
//   坏日期(2027-02-30 等不存在的日)直接抛。窗口 [windowStart,
//   windowEnd] 闭区间必填,倒置抛;窗口外事件逐件点名不算覆盖,
//   不拿窗口外排期冒充窗口内覆盖。
// - 同日冲突:同席同日事件超上限(可配,默认 5 只是口径起点)
//   逐键点名 overloadedOwnerDays;全队同日超上限(可配,默认 40)
//   逐日点名 overloadedDays;同门同日同类重复逐键点名
//   duplicateDoorDayKeys,不双计覆盖。
// - 周末/节假日:周六周日事件须 weekendApprovalRef 值守批准,
//   无批准逐件点名 weekendWithoutApproval 恒不通过;节假日清单
//   调用方注入,落在节假日同样须批准,逐件点名
//   holidayWithoutApproval;未注入节假日清单不垫判定(空清单
//   只表示调用方没登记,不冒充没有节假日,verdict 明标
//   holidaysRegistered=false)。
// - 过去未办:scheduled 事件日期早于 today 逐件点名
//   pastScheduledEntries 恒不通过;today 恰到不算过去。
// - 责任席只认 commander/liudi/S1..S6,james 是付费停报裁定人
//   不是日常日历席,列 jamesRoutineOwners 恒不通过;未知席、
//   缺证据逐件点名不采信。
// - 覆盖对账:窗口内有可采信 scheduled/completed 事件的门算
//   已上日历,锚点 208 可注入、差额如实报;逐月/逐日/逐类
//   分账 byMonth/byDate/byKind;空集恒不通过。
// - 私购恒禁:purchaseExecuted=true 逐件点名恒不通过;
//   purchasingEnabled=false、assertLicenseCalendarPurchaseAllowed
//   恒抛。默认关 fail-closed:enabled 默认 false,关着判读/
//   断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseCalendarKind =
  | 'expiry' | 'renewal' | 'review' | 'verify-license' | 'attribution' | 'paid-stop-report';
export type LicenseCalendarStatus = 'scheduled' | 'completed' | 'cancelled';

const KINDS: readonly string[] = ['expiry', 'renewal', 'review', 'verify-license', 'attribution', 'paid-stop-report'];
const STATUSES: readonly string[] = ['scheduled', 'completed', 'cancelled'];
const SEATS: readonly string[] = ['commander', 'liudi', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'james'];

export interface LicenseCalendarEvent {
  eventId: string;
  doorId: string;
  kind: LicenseCalendarKind;
  date: string;
  ownerSeat: string;
  evidenceRef: string;
  status: LicenseCalendarStatus;
  weekendApprovalRef?: string;
  completionEvidenceRef?: string;
  cancelReason?: string;
  purchaseExecuted?: boolean;
}

export interface LicenseCalendarOptions {
  today: string;
  windowStart: string;
  windowEnd: string;
  expectedDoorCount?: number;
  maxEventsPerOwnerPerDay?: number;
  maxEventsPerDay?: number;
  holidays?: readonly string[];
}

export interface LicenseCalendarVerdict {
  passed: boolean;
  totalEvents: number;
  scheduledEvents: number;
  completedEvents: number;
  cancelledEvents: number;
  calendarDoors: number;
  expectedDoorCount: number;
  doorDelta: number;
  holidaysRegistered: boolean;
  pastScheduledEntries: string[];
  outsideWindowEntries: string[];
  weekendWithoutApproval: string[];
  holidayWithoutApproval: string[];
  overloadedOwnerDays: string[];
  overloadedDays: string[];
  duplicateDoorDayKeys: string[];
  jamesRoutineOwners: string[];
  unknownSeatEntries: string[];
  missingEvidenceEntries: string[];
  completedWithoutEvidenceEntries: string[];
  cancelledWithoutReasonEntries: string[];
  purchaseForbiddenEntries: string[];
  byMonth: Record<string, number>;
  byDate: Record<string, number>;
  byKind: Record<string, number>;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseCalendarRegistry {
  enabled: boolean;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const LICENSE_CALENDAR_SNAPSHOT = {
  at: '2026-12-25T17:23:00+08:00',
  overviewDoors: 208,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseCalendarRegistry(enabled = false): LicenseCalendarRegistry {
  return { enabled, purchasingEnabled: false, delivered: false, accepted: false, price: null, chainClosed: false };
}

function assertEnabled(registry: LicenseCalendarRegistry): void {
  if (!registry.enabled) throw new Error('doors-license-calendar-disabled');
}

function parseDate(value: string, label: string): { ms: number; weekday: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) throw new Error(`doors-license-calendar-bad-date:${label}:${value}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const parsed = new Date(ms);
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) {
    throw new Error(`doors-license-calendar-nonexistent-date:${label}:${value}`);
  }
  return { ms, weekday: parsed.getUTCDay() };
}

export function assertLicenseCalendarPurchaseAllowed(_registry: LicenseCalendarRegistry): never {
  throw new Error('doors-license-calendar-purchase-forbidden:stop-report-only');
}

export function evaluateLicenseCalendar(
  registry: LicenseCalendarRegistry,
  events: readonly LicenseCalendarEvent[],
  options: LicenseCalendarOptions,
): LicenseCalendarVerdict {
  assertEnabled(registry);
  const todayMs = parseDate(options.today, 'today').ms;
  const windowStartMs = parseDate(options.windowStart, 'windowStart').ms;
  const windowEndMs = parseDate(options.windowEnd, 'windowEnd').ms;
  if (windowEndMs < windowStartMs) throw new Error('doors-license-calendar-window-inverted');
  const expectedDoorCount = options.expectedDoorCount ?? 208;
  if (!Number.isInteger(expectedDoorCount) || expectedDoorCount < 0) {
    throw new Error(`doors-license-calendar-bad-expected:${expectedDoorCount}`);
  }
  const maxPerOwnerDay = options.maxEventsPerOwnerPerDay ?? 5;
  if (!Number.isInteger(maxPerOwnerDay) || maxPerOwnerDay <= 0) {
    throw new Error(`doors-license-calendar-bad-max-owner-day:${maxPerOwnerDay}`);
  }
  const maxPerDay = options.maxEventsPerDay ?? 40;
  if (!Number.isInteger(maxPerDay) || maxPerDay <= 0) {
    throw new Error(`doors-license-calendar-bad-max-day:${maxPerDay}`);
  }
  const holidaysRegistered = options.holidays !== undefined;
  const holidaySet = new Set<string>();
  for (const holiday of options.holidays ?? []) {
    parseDate(holiday, 'holiday');
    holidaySet.add(holiday.trim());
  }

  const seenIds = new Set<string>();
  const pastScheduledEntries: string[] = [];
  const outsideWindowEntries: string[] = [];
  const weekendWithoutApproval: string[] = [];
  const holidayWithoutApproval: string[] = [];
  const jamesRoutineOwners: string[] = [];
  const unknownSeatEntries: string[] = [];
  const missingEvidenceEntries: string[] = [];
  const completedWithoutEvidenceEntries: string[] = [];
  const cancelledWithoutReasonEntries: string[] = [];
  const purchaseForbiddenEntries: string[] = [];
  const byMonth: Record<string, number> = {};
  const byDate: Record<string, number> = {};
  const byKind: Record<string, number> = {};
  const calendarDoorSet = new Set<string>();
  const ownerDayCount = new Map<string, number>();
  const doorDayKindCount = new Map<string, number>();
  let scheduledEvents = 0;
  let completedEvents = 0;
  let cancelledEvents = 0;

  for (const event of events) {
    if (!event.eventId.trim()) throw new Error('doors-license-calendar-empty-event');
    if (!event.doorId.trim()) throw new Error(`doors-license-calendar-empty-door:${event.eventId}`);
    if (seenIds.has(event.eventId)) throw new Error(`doors-license-calendar-duplicate-event:${event.eventId}`);
    seenIds.add(event.eventId);
    if (!KINDS.includes(event.kind)) {
      throw new Error(`doors-license-calendar-bad-kind:${event.eventId}:${event.kind}`);
    }
    if (!STATUSES.includes(event.status)) {
      throw new Error(`doors-license-calendar-bad-status:${event.eventId}:${event.status}`);
    }
    if (event.purchaseExecuted === true) purchaseForbiddenEntries.push(event.eventId);
    const date = event.date.trim();
    const { ms: dateMs, weekday } = parseDate(date, event.eventId);

    let creditable = true;
    const owner = event.ownerSeat.trim();
    if (!owner || !SEATS.includes(owner)) { unknownSeatEntries.push(event.eventId); creditable = false; }
    if (owner === 'james') { jamesRoutineOwners.push(event.eventId); creditable = false; }
    if (!event.evidenceRef.trim()) { missingEvidenceEntries.push(event.eventId); creditable = false; }

    if (event.status === 'cancelled') {
      if (!event.cancelReason?.trim()) { cancelledWithoutReasonEntries.push(event.eventId); creditable = false; }
      if (creditable) cancelledEvents += 1;
      continue;
    }
    if (event.status === 'completed' && !event.completionEvidenceRef?.trim()) {
      completedWithoutEvidenceEntries.push(event.eventId);
      creditable = false;
    }
    if (event.status === 'scheduled' && dateMs < todayMs) pastScheduledEntries.push(event.eventId);
    if (dateMs < windowStartMs || dateMs > windowEndMs) {
      outsideWindowEntries.push(event.eventId);
      continue;
    }
    const approved = Boolean(event.weekendApprovalRef?.trim());
    if ((weekday === 0 || weekday === 6) && !approved) weekendWithoutApproval.push(event.eventId);
    if (holidaySet.has(date) && !approved) holidayWithoutApproval.push(event.eventId);
    if (!creditable) continue;

    if (event.status === 'scheduled') scheduledEvents += 1;
    else completedEvents += 1;
    calendarDoorSet.add(event.doorId);
    byMonth[date.slice(0, 7)] = (byMonth[date.slice(0, 7)] ?? 0) + 1;
    byDate[date] = (byDate[date] ?? 0) + 1;
    byKind[event.kind] = (byKind[event.kind] ?? 0) + 1;
    const ownerDayKey = `${owner}@${date}`;
    ownerDayCount.set(ownerDayKey, (ownerDayCount.get(ownerDayKey) ?? 0) + 1);
    const doorDayKindKey = `${event.doorId}@${date}:${event.kind}`;
    doorDayKindCount.set(doorDayKindKey, (doorDayKindCount.get(doorDayKindKey) ?? 0) + 1);
  }

  const overloadedOwnerDays = [...ownerDayCount.entries()]
    .filter(([, count]) => count > maxPerOwnerDay).map(([key]) => key).sort();
  const overloadedDays = Object.entries(byDate)
    .filter(([, count]) => count > maxPerDay).map(([date]) => date).sort();
  const duplicateDoorDayKeys = [...doorDayKindCount.entries()]
    .filter(([, count]) => count > 1).map(([key]) => key).sort();
  const lists = [pastScheduledEntries, outsideWindowEntries, weekendWithoutApproval,
    holidayWithoutApproval, jamesRoutineOwners, unknownSeatEntries, missingEvidenceEntries,
    completedWithoutEvidenceEntries, cancelledWithoutReasonEntries, purchaseForbiddenEntries];
  for (const list of lists) list.sort();
  const calendarDoors = calendarDoorSet.size;
  const doorDelta = calendarDoors - expectedDoorCount;

  const passed =
    events.length > 0 &&
    doorDelta === 0 &&
    pastScheduledEntries.length === 0 &&
    outsideWindowEntries.length === 0 &&
    weekendWithoutApproval.length === 0 &&
    holidayWithoutApproval.length === 0 &&
    overloadedOwnerDays.length === 0 &&
    overloadedDays.length === 0 &&
    duplicateDoorDayKeys.length === 0 &&
    jamesRoutineOwners.length === 0 &&
    unknownSeatEntries.length === 0 &&
    missingEvidenceEntries.length === 0 &&
    completedWithoutEvidenceEntries.length === 0 &&
    cancelledWithoutReasonEntries.length === 0 &&
    purchaseForbiddenEntries.length === 0;

  return {
    passed,
    totalEvents: events.length,
    scheduledEvents, completedEvents, cancelledEvents,
    calendarDoors, expectedDoorCount, doorDelta,
    holidaysRegistered,
    pastScheduledEntries, outsideWindowEntries,
    weekendWithoutApproval, holidayWithoutApproval,
    overloadedOwnerDays, overloadedDays, duplicateDoorDayKeys,
    jamesRoutineOwners, unknownSeatEntries, missingEvidenceEntries,
    completedWithoutEvidenceEntries, cancelledWithoutReasonEntries,
    purchaseForbiddenEntries,
    byMonth, byDate, byKind,
    purchasingEnabled: false, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertLicenseCalendarPassed(
  registry: LicenseCalendarRegistry,
  events: readonly LicenseCalendarEvent[],
  options: LicenseCalendarOptions,
): LicenseCalendarVerdict {
  const verdict = evaluateLicenseCalendar(registry, events, options);
  if (!verdict.passed) {
    const first = verdict.purchaseForbiddenEntries[0] ?? verdict.pastScheduledEntries[0]
      ?? verdict.weekendWithoutApproval[0] ?? verdict.holidayWithoutApproval[0]
      ?? verdict.overloadedOwnerDays[0] ?? verdict.duplicateDoorDayKeys[0]
      ?? 'empty-or-delta';
    throw new Error(
      `doors-license-calendar-not-passed:${first}:doors=${verdict.calendarDoors}/${verdict.expectedDoorCount}` +
      `:past=${verdict.pastScheduledEntries.length}:weekend=${verdict.weekendWithoutApproval.length}` +
      `:overloadedOwnerDays=${verdict.overloadedOwnerDays.length}`,
    );
  }
  return verdict;
}
