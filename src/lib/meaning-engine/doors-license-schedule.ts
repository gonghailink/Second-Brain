// 意义引擎许可排期口径 · 新功能片(liudi-new-s4w107-1225 · 2026-12-25)
//
// 背景:许可行动队列管已欠的行动怎么排,复核片管复核做没做,
// 续期/到期片管期限本身;但未来一段时间内每门许可的核查/续期/
// 复核/署名/付费停报何时开工、何时到期、谁负责、席位排不排得
// 下,没有一本前瞻排期账。有期限≠已排期,排了≠会按时做。本片
// 建许可排期口径:逐门登记排期条目,只判读覆盖/逾期/迟开/负荷,
// 不购许可、不真发提醒、不碰 D1、不推仓。排期齐≠许可已核实
// 可售卖≠已送达≠闭环≠验收;付费只停报,购许可恒禁。
//
// 口径:
// - 五类排期固定登记:verify-license/renewal/review/attribution/
//   paid-stop-report,种类外直接抛不自创类。状态四态:planned/
//   in-progress/done/cancelled;done 须 completedAt+完成证据双齐
//   才采信,cancelled 须取消理由,无据不采信不算覆盖。
// - 责任+备份双齐且不得同席;席位只认 commander/liudi/S1..S6,
//   james 是付费停报裁定人不是日常排期席,列 jamesRoutineOwners
//   恒不通过;未知席逐件点名。排期须计划证据指针,缺件不采信。
// - 时刻账:dueAt 须晚于 scheduledStartAt(倒置抛);活跃条目
//   (planned/in-progress)dueAt 已过列 overdueEntries 恒不通过,
//   planned 且开工时刻已过未开工列 lateStartEntries 恒不通过,
//   临期窗可配(默认 14 天只是口径起点)如实报 dueSoonEntries
//   不冒充逾期;到期超出排期地平线(默认 90 天可配)列
//   beyondHorizonEntries 如实报,不拿远期排期冒充近期覆盖。
// - 重复活跃:同门同种类多条活跃条目逐键点名
//   duplicateActiveKeys,不双计覆盖;已完成/已取消不挡新一轮。
// - 席位负荷封顶可配(默认每席活跃上限 60 只是口径起点),超限
//   责任席逐席点名 overloadedOwners,byOwner 逐席报活跃数。
// - 覆盖对账:有可采信活跃条目的门算已排期,锚点 208 可注入、
//   差额如实报;空集恒不通过(空≠每门已排期)。
// - 私购恒禁:purchaseExecuted=true 逐件点名恒不通过;
//   purchasingEnabled=false、assertLicenseSchedulePurchaseAllowed
//   恒抛。默认关 fail-closed:enabled 默认 false,关着判读/
//   断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseScheduleKind =
  | 'verify-license' | 'renewal' | 'review' | 'attribution' | 'paid-stop-report';
export type LicenseScheduleStatus = 'planned' | 'in-progress' | 'done' | 'cancelled';

const KINDS: readonly string[] = ['verify-license', 'renewal', 'review', 'attribution', 'paid-stop-report'];
const STATUSES: readonly string[] = ['planned', 'in-progress', 'done', 'cancelled'];
const SEATS: readonly string[] = ['commander', 'liudi', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'james'];

export interface LicenseScheduleEntry {
  scheduleId: string;
  doorId: string;
  kind: LicenseScheduleKind;
  ownerSeat: string;
  backupSeat: string;
  scheduledStartAt: string;
  dueAt: string;
  planEvidenceRef: string;
  status: LicenseScheduleStatus;
  completedAt?: string;
  completionEvidenceRef?: string;
  cancelReason?: string;
  purchaseExecuted?: boolean;
}

export interface LicenseScheduleOptions {
  now: string;
  expectedDoorCount?: number;
  dueSoonDays?: number;
  horizonDays?: number;
  maxActivePerOwner?: number;
}

export interface LicenseScheduleVerdict {
  passed: boolean;
  totalEntries: number;
  activeEntries: number;
  doneEntries: number;
  cancelledEntries: number;
  scheduledDoors: number;
  expectedDoorCount: number;
  doorDelta: number;
  overdueEntries: string[];
  lateStartEntries: string[];
  dueSoonEntries: string[];
  beyondHorizonEntries: string[];
  duplicateActiveKeys: string[];
  jamesRoutineOwners: string[];
  unknownSeatEntries: string[];
  missingEvidenceEntries: string[];
  doneWithoutEvidenceEntries: string[];
  cancelledWithoutReasonEntries: string[];
  overloadedOwners: string[];
  purchaseForbiddenEntries: string[];
  byOwner: Record<string, number>;
  byKind: Record<string, number>;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseScheduleRegistry {
  enabled: boolean;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const LICENSE_SCHEDULE_SNAPSHOT = {
  at: '2026-12-25T17:22:00+08:00',
  overviewDoors: 208,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseScheduleRegistry(enabled = false): LicenseScheduleRegistry {
  return { enabled, purchasingEnabled: false, delivered: false, accepted: false, price: null, chainClosed: false };
}

function assertEnabled(registry: LicenseScheduleRegistry): void {
  if (!registry.enabled) throw new Error('doors-license-schedule-disabled');
}

function parseTime(value: string, label: string): number {
  const ms = Date.parse(value);
  if (!value.trim() || Number.isNaN(ms)) throw new Error(`doors-license-schedule-bad-time:${label}:${value}`);
  return ms;
}

export function assertLicenseSchedulePurchaseAllowed(_registry: LicenseScheduleRegistry): never {
  throw new Error('doors-license-schedule-purchase-forbidden:stop-report-only');
}

export function evaluateLicenseSchedule(
  registry: LicenseScheduleRegistry,
  entries: readonly LicenseScheduleEntry[],
  options: LicenseScheduleOptions,
): LicenseScheduleVerdict {
  assertEnabled(registry);
  const nowMs = parseTime(options.now, 'now');
  const expectedDoorCount = options.expectedDoorCount ?? 208;
  if (!Number.isInteger(expectedDoorCount) || expectedDoorCount < 0) {
    throw new Error(`doors-license-schedule-bad-expected:${expectedDoorCount}`);
  }
  const dueSoonDays = options.dueSoonDays ?? 14;
  if (!Number.isFinite(dueSoonDays) || dueSoonDays < 0) {
    throw new Error(`doors-license-schedule-bad-due-soon-days:${dueSoonDays}`);
  }
  const horizonDays = options.horizonDays ?? 90;
  if (!Number.isFinite(horizonDays) || horizonDays <= 0) {
    throw new Error(`doors-license-schedule-bad-horizon-days:${horizonDays}`);
  }
  const maxActivePerOwner = options.maxActivePerOwner ?? 60;
  if (!Number.isInteger(maxActivePerOwner) || maxActivePerOwner <= 0) {
    throw new Error(`doors-license-schedule-bad-max-active:${maxActivePerOwner}`);
  }
  const dayMs = 24 * 60 * 60 * 1000;

  const seenIds = new Set<string>();
  const overdueEntries: string[] = [];
  const lateStartEntries: string[] = [];
  const dueSoonEntries: string[] = [];
  const beyondHorizonEntries: string[] = [];
  const jamesRoutineOwners: string[] = [];
  const unknownSeatEntries: string[] = [];
  const missingEvidenceEntries: string[] = [];
  const doneWithoutEvidenceEntries: string[] = [];
  const cancelledWithoutReasonEntries: string[] = [];
  const purchaseForbiddenEntries: string[] = [];
  const byOwner: Record<string, number> = {};
  const byKind: Record<string, number> = {};
  const scheduledDoorSet = new Set<string>();
  const activeKeyCount = new Map<string, number>();
  let activeEntries = 0;
  let doneEntries = 0;
  let cancelledEntries = 0;

  for (const entry of entries) {
    if (!entry.scheduleId.trim()) throw new Error('doors-license-schedule-empty-schedule');
    if (!entry.doorId.trim()) throw new Error(`doors-license-schedule-empty-door:${entry.scheduleId}`);
    if (seenIds.has(entry.scheduleId)) throw new Error(`doors-license-schedule-duplicate-schedule:${entry.scheduleId}`);
    seenIds.add(entry.scheduleId);
    if (!KINDS.includes(entry.kind)) {
      throw new Error(`doors-license-schedule-bad-kind:${entry.scheduleId}:${entry.kind}`);
    }
    if (!STATUSES.includes(entry.status)) {
      throw new Error(`doors-license-schedule-bad-status:${entry.scheduleId}:${entry.status}`);
    }
    if (entry.purchaseExecuted === true) purchaseForbiddenEntries.push(entry.scheduleId);
    const startMs = parseTime(entry.scheduledStartAt, entry.scheduleId);
    const dueMs = parseTime(entry.dueAt, entry.scheduleId);
    if (dueMs <= startMs) throw new Error(`doors-license-schedule-due-not-after-start:${entry.scheduleId}`);

    let creditable = true;
    const owner = entry.ownerSeat.trim();
    const backup = entry.backupSeat.trim();
    for (const seat of [owner, backup]) {
      if (!seat || !SEATS.includes(seat)) { unknownSeatEntries.push(entry.scheduleId); creditable = false; }
    }
    if (owner === 'james' || backup === 'james') { jamesRoutineOwners.push(entry.scheduleId); creditable = false; }
    if (owner && backup && owner === backup) { unknownSeatEntries.push(entry.scheduleId); creditable = false; }
    if (!entry.planEvidenceRef.trim()) { missingEvidenceEntries.push(entry.scheduleId); creditable = false; }

    if (entry.status === 'done') {
      if (!entry.completedAt?.trim() || !entry.completionEvidenceRef?.trim()) {
        doneWithoutEvidenceEntries.push(entry.scheduleId);
        creditable = false;
      } else {
        const completedMs = parseTime(entry.completedAt, entry.scheduleId);
        if (completedMs > nowMs) throw new Error(`doors-license-schedule-future-completion:${entry.scheduleId}`);
        if (completedMs < startMs) throw new Error(`doors-license-schedule-completed-before-start:${entry.scheduleId}`);
      }
      if (creditable) doneEntries += 1;
      continue;
    }
    if (entry.status === 'cancelled') {
      if (!entry.cancelReason?.trim()) { cancelledWithoutReasonEntries.push(entry.scheduleId); creditable = false; }
      if (creditable) cancelledEntries += 1;
      continue;
    }

    // 活跃条目:planned / in-progress
    if (dueMs < nowMs) overdueEntries.push(entry.scheduleId);
    else if (dueMs - nowMs <= dueSoonDays * dayMs) dueSoonEntries.push(entry.scheduleId);
    if (entry.status === 'planned' && startMs < nowMs) lateStartEntries.push(entry.scheduleId);
    if (dueMs - nowMs > horizonDays * dayMs) beyondHorizonEntries.push(entry.scheduleId);
    if (!creditable) continue;
    activeEntries += 1;
    scheduledDoorSet.add(entry.doorId);
    byOwner[owner] = (byOwner[owner] ?? 0) + 1;
    byKind[entry.kind] = (byKind[entry.kind] ?? 0) + 1;
    const key = `${entry.doorId}:${entry.kind}`;
    activeKeyCount.set(key, (activeKeyCount.get(key) ?? 0) + 1);
  }

  const duplicateActiveKeys = [...activeKeyCount.entries()]
    .filter(([, count]) => count > 1).map(([key]) => key).sort();
  const overloadedOwners = Object.entries(byOwner)
    .filter(([, count]) => count > maxActivePerOwner).map(([owner]) => owner).sort();
  const lists = [overdueEntries, lateStartEntries, dueSoonEntries, beyondHorizonEntries,
    jamesRoutineOwners, unknownSeatEntries, missingEvidenceEntries,
    doneWithoutEvidenceEntries, cancelledWithoutReasonEntries, purchaseForbiddenEntries];
  for (const list of lists) list.sort();
  const scheduledDoors = scheduledDoorSet.size;
  const doorDelta = scheduledDoors - expectedDoorCount;

  const passed =
    entries.length > 0 &&
    doorDelta === 0 &&
    overdueEntries.length === 0 &&
    lateStartEntries.length === 0 &&
    duplicateActiveKeys.length === 0 &&
    jamesRoutineOwners.length === 0 &&
    unknownSeatEntries.length === 0 &&
    missingEvidenceEntries.length === 0 &&
    doneWithoutEvidenceEntries.length === 0 &&
    cancelledWithoutReasonEntries.length === 0 &&
    overloadedOwners.length === 0 &&
    purchaseForbiddenEntries.length === 0;

  return {
    passed,
    totalEntries: entries.length,
    activeEntries, doneEntries, cancelledEntries,
    scheduledDoors, expectedDoorCount, doorDelta,
    overdueEntries, lateStartEntries, dueSoonEntries, beyondHorizonEntries,
    duplicateActiveKeys, jamesRoutineOwners, unknownSeatEntries,
    missingEvidenceEntries, doneWithoutEvidenceEntries,
    cancelledWithoutReasonEntries, overloadedOwners, purchaseForbiddenEntries,
    byOwner, byKind,
    purchasingEnabled: false, delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertLicenseSchedulePassed(
  registry: LicenseScheduleRegistry,
  entries: readonly LicenseScheduleEntry[],
  options: LicenseScheduleOptions,
): LicenseScheduleVerdict {
  const verdict = evaluateLicenseSchedule(registry, entries, options);
  if (!verdict.passed) {
    const first = verdict.purchaseForbiddenEntries[0] ?? verdict.overdueEntries[0]
      ?? verdict.lateStartEntries[0] ?? verdict.duplicateActiveKeys[0]
      ?? verdict.overloadedOwners[0] ?? 'empty-or-delta';
    throw new Error(
      `doors-license-schedule-not-passed:${first}:scheduled=${verdict.scheduledDoors}/${verdict.expectedDoorCount}` +
      `:overdue=${verdict.overdueEntries.length}:lateStart=${verdict.lateStartEntries.length}` +
      `:duplicate=${verdict.duplicateActiveKeys.length}`,
    );
  }
  return verdict;
}
