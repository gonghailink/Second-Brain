// 意义引擎许可责任人口径 · 新功能片(liudi-new-s4w104-1225 · 2026-12-25)
//
// 背景:许可审计/行动队列能点名未核、未知、缺证据、付费停报、
// 续期等问题,但每扇门的许可账平时归谁盯、谁是备份、多久复核
// 一次、交接时谁仍负责,没有一本责任人账。行动有 ownerSeat
// 不等于门有长期责任人。本片建许可责任人口径:逐门登记责任席/
// 备份席/职责/指派证据/复核期限/交接状态,只判读覆盖与负荷,
// 不购许可、不真发提醒、不碰 D1、不推仓。责任人齐≠许可已核
// ≠可售卖≠已送达≠闭环≠验收;付费只停报掌舵人,购许可恒禁、
// price=null,掌舵人不作日常责任席。
//
// 口径:
// - 一门一现任:每门恰一条 active/handover 指派算覆盖;同门多条
//   现任列 duplicateOwnerDoors 恒不通过,不双计覆盖。vacant 明示
//   空缺、retired 只留痕不算覆盖,只有空缺/退役的门列 uncovered。
// - 责任席与备份席:现任须 ownerSeat+deputySeat 双齐且不得同席
//   (自己备份自己不算备份);席位只认 commander/liudi/S1..S6,
//   james 是付费停报裁定人不是日常责任席,列 jamesRoutineOwners
//   恒不通过;未知席位逐件点名不采信。
// - 职责五项固定:verify-license / commercial-review /
//   attribution / paid-stop-report / renewal,现任指派须五项全
//   覆盖,缺项逐门点名 missingDutyDoors;职责外取值直接抛。
// - 指派须证据:现任须 assignmentEvidenceRef+assignedAt,缺一
//   不采信;assignedAt 在未来抛。复核期限 reviewDueAt 必填,
//   须晚于 assignedAt;逾期复核逐门点名恒不通过,临期窗
//   reviewDueSoonDays 可配(默认 7 只是口径起点)如实报。
// - 交接不真空:handover 须 handoverToSeat(≠现任、合法席位、
//   非 james)+handoverEvidenceRef+handoverEffectiveAt;生效前
//   现任仍负责,生效时刻已到却仍挂 handover 列
//   handoverOverdueDoors 恒不通过(该转正未转正)。
// - 负荷封顶:maxDoorsPerOwner 可配(默认 60 只是口径起点),
//   超限责任席逐席点名 overloadedOwners 恒不通过,防一席包打
//   天下;byOwner 逐席报现任门数。
// - 覆盖对账:期望门数锚点 208 可注入,差额 doorDelta 如实报
//   不凑平;空指派集恒不通过(空≠每门有人负责)。
// - 私购恒禁:任一指派 purchaseExecuted=true 逐件点名恒不
//   通过;purchasingEnabled=false、assertLicensePurchaseAllowed
//   恒抛,钱保留域另账。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseOwnerSeat =
  | 'commander'
  | 'liudi'
  | 'S1'
  | 'S2'
  | 'S3'
  | 'S4'
  | 'S5'
  | 'S6'
  | 'james';

export type LicenseOwnerDuty =
  | 'verify-license'
  | 'commercial-review'
  | 'attribution'
  | 'paid-stop-report'
  | 'renewal';

export type LicenseOwnerStatus = 'active' | 'handover' | 'vacant' | 'retired';

const SEATS: readonly LicenseOwnerSeat[] = [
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
const DUTIES: readonly LicenseOwnerDuty[] = [
  'verify-license',
  'commercial-review',
  'attribution',
  'paid-stop-report',
  'renewal',
];
const STATUSES: readonly LicenseOwnerStatus[] = ['active', 'handover', 'vacant', 'retired'];

export interface LicenseOwnerAssignment {
  assignmentId: string;
  doorId: string;
  status: LicenseOwnerStatus;
  /** 现任责任席;active/handover 必填。 */
  ownerSeat: string;
  /** 备份席;现任必填且不得与责任席同席。 */
  deputySeat: string;
  /** 职责清单;现任须五项全覆盖。 */
  duties: readonly LicenseOwnerDuty[];
  /** 指派时刻 ISO;现任必填。 */
  assignedAt: string;
  /** 指派证据指针;现任必填。 */
  assignmentEvidenceRef: string;
  /** 复核期限 ISO;现任必填且须晚于指派时刻。 */
  reviewDueAt: string;
  /** handover 时必填:接任席。 */
  handoverToSeat?: string;
  /** handover 时必填:交接证据指针。 */
  handoverEvidenceRef?: string;
  /** handover 时必填:交接生效时刻,生效前现任仍负责。 */
  handoverEffectiveAt?: string;
  /** 私购许可恒禁:true 逐件点名恒不通过。 */
  purchaseExecuted?: boolean;
}

export interface LicenseOwnerOptions {
  /** 判读时刻,必填注入可复现,不偷读系统时钟。 */
  now: string;
  /** 期望门数锚点,可注入,默认 208(总览实盘)。 */
  expectedDoorCount?: number;
  /** 单席现任门数上限,可配,默认 60 只是口径起点。 */
  maxDoorsPerOwner?: number;
  /** 复核临期窗天数,可配,默认 7 只是口径起点。 */
  reviewDueSoonDays?: number;
}

export interface LicenseOwnerVerdict {
  /** 非空、覆盖对平、无空缺/重复/缺件/逾期/超载/私购才 true。 */
  passed: boolean;
  totalAssignments: number;
  /** 有现任责任人的门数(同门多现任只计一门)。 */
  coveredDoors: number;
  expectedDoorCount: number;
  /** coveredDoors - expectedDoorCount,如实报不凑平。 */
  doorDelta: number;
  activeDoors: string[];
  handoverDoors: string[];
  vacantDoors: string[];
  retiredOnlyDoors: string[];
  /** 无现任覆盖的门(vacant/retired-only/缺件不采信)。 */
  uncoveredDoors: string[];
  duplicateOwnerDoors: string[];
  missingOwnerDoors: string[];
  missingDeputyDoors: string[];
  selfDeputyDoors: string[];
  unknownSeatAssignments: string[];
  jamesRoutineOwners: string[];
  missingDutyDoors: string[];
  missingEvidenceDoors: string[];
  reviewOverdueDoors: string[];
  reviewDueSoonDoors: string[];
  handoverIncompleteDoors: string[];
  handoverOverdueDoors: string[];
  overloadedOwners: string[];
  purchaseForbiddenAssignments: string[];
  byOwner: Record<string, number>;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseOwnerRegistry {
  enabled: boolean;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 建片时实盘锚点(208 门全接;责任人实数由调用方实查注入,不预填)。 */
export const LICENSE_OWNER_SNAPSHOT = {
  at: '2026-12-25T17:17:56+08:00',
  overviewDoors: 208,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseOwnerRegistry(enabled = false): LicenseOwnerRegistry {
  return {
    enabled,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function assertEnabled(registry: LicenseOwnerRegistry): void {
  if (!registry.enabled) throw new Error('doors-license-owner-disabled');
}

function parseTime(value: string, label: string): number {
  const ms = Date.parse(value);
  if (!value.trim() || Number.isNaN(ms)) {
    throw new Error(`doors-license-owner-bad-time:${label}:${value}`);
  }
  return ms;
}

/** 购许可恒禁:责任人只盯账停报,任何状态下断言恒抛。 */
export function assertLicensePurchaseAllowed(_registry: LicenseOwnerRegistry): never {
  throw new Error('doors-license-owner-purchase-forbidden:stop-report-only');
}

/**
 * 许可责任人判读:逐门核现任覆盖、备份、职责、指派证据、复核
 * 期限、交接与负荷。缺件的现任不采信不算覆盖;空集恒不通过。
 */
export function evaluateLicenseOwners(
  registry: LicenseOwnerRegistry,
  assignments: readonly LicenseOwnerAssignment[],
  options: LicenseOwnerOptions,
): LicenseOwnerVerdict {
  assertEnabled(registry);
  const nowMs = parseTime(options.now, 'now');
  const expectedDoorCount = options.expectedDoorCount ?? 208;
  if (!Number.isInteger(expectedDoorCount) || expectedDoorCount < 0) {
    throw new Error(`doors-license-owner-bad-expected:${expectedDoorCount}`);
  }
  const maxDoorsPerOwner = options.maxDoorsPerOwner ?? 60;
  if (!Number.isInteger(maxDoorsPerOwner) || maxDoorsPerOwner <= 0) {
    throw new Error(`doors-license-owner-bad-max-per-owner:${maxDoorsPerOwner}`);
  }
  const reviewDueSoonDays = options.reviewDueSoonDays ?? 7;
  if (!Number.isFinite(reviewDueSoonDays) || reviewDueSoonDays < 0) {
    throw new Error(`doors-license-owner-bad-review-due-soon-days:${reviewDueSoonDays}`);
  }
  const reviewDueSoonMs = reviewDueSoonDays * 24 * 60 * 60 * 1000;

  const seenIds = new Set<string>();
  const currentByDoor = new Map<string, number>();
  const vacantDoors = new Set<string>();
  const retiredDoors = new Set<string>();
  const activeDoors: string[] = [];
  const handoverDoors: string[] = [];
  const duplicateOwnerDoors: string[] = [];
  const missingOwnerDoors: string[] = [];
  const missingDeputyDoors: string[] = [];
  const selfDeputyDoors: string[] = [];
  const unknownSeatAssignments: string[] = [];
  const jamesRoutineOwners: string[] = [];
  const missingDutyDoors: string[] = [];
  const missingEvidenceDoors: string[] = [];
  const reviewOverdueDoors: string[] = [];
  const reviewDueSoonDoors: string[] = [];
  const handoverIncompleteDoors: string[] = [];
  const handoverOverdueDoors: string[] = [];
  const purchaseForbiddenAssignments: string[] = [];
  const byOwner: Record<string, number> = {};

  for (const assignment of assignments) {
    if (!assignment.assignmentId.trim()) throw new Error('doors-license-owner-empty-assignment');
    if (!assignment.doorId.trim()) {
      throw new Error(`doors-license-owner-empty-door:${assignment.assignmentId}`);
    }
    if (seenIds.has(assignment.assignmentId)) {
      throw new Error(`doors-license-owner-duplicate-assignment:${assignment.assignmentId}`);
    }
    seenIds.add(assignment.assignmentId);
    if (!STATUSES.includes(assignment.status)) {
      throw new Error(
        `doors-license-owner-bad-status:${assignment.assignmentId}:${assignment.status}`,
      );
    }
    for (const duty of assignment.duties) {
      if (!DUTIES.includes(duty)) {
        throw new Error(`doors-license-owner-bad-duty:${assignment.assignmentId}:${duty}`);
      }
    }
    if (new Set(assignment.duties).size !== assignment.duties.length) {
      throw new Error(`doors-license-owner-duplicate-duty:${assignment.assignmentId}`);
    }
    if (assignment.purchaseExecuted === true) {
      purchaseForbiddenAssignments.push(assignment.assignmentId);
    }

    if (assignment.status === 'vacant') {
      vacantDoors.add(assignment.doorId);
      continue;
    }
    if (assignment.status === 'retired') {
      retiredDoors.add(assignment.doorId);
      continue;
    }

    // 现任(active/handover):逐项核,任一缺件不采信不算覆盖。
    let creditable = true;
    const owner = assignment.ownerSeat.trim();
    const deputy = assignment.deputySeat.trim();
    if (!owner) {
      missingOwnerDoors.push(assignment.doorId);
      creditable = false;
    } else if (!SEATS.includes(owner as LicenseOwnerSeat)) {
      unknownSeatAssignments.push(assignment.assignmentId);
      creditable = false;
    } else if (owner === 'james') {
      jamesRoutineOwners.push(assignment.doorId);
      creditable = false;
    }
    if (!deputy) {
      missingDeputyDoors.push(assignment.doorId);
      creditable = false;
    } else if (!SEATS.includes(deputy as LicenseOwnerSeat)) {
      unknownSeatAssignments.push(assignment.assignmentId);
      creditable = false;
    } else if (deputy === 'james') {
      jamesRoutineOwners.push(assignment.doorId);
      creditable = false;
    } else if (owner && deputy === owner) {
      selfDeputyDoors.push(assignment.doorId);
      creditable = false;
    }
    if (DUTIES.some((duty) => !assignment.duties.includes(duty))) {
      missingDutyDoors.push(assignment.doorId);
      creditable = false;
    }
    if (!assignment.assignmentEvidenceRef.trim() || !assignment.assignedAt.trim()) {
      missingEvidenceDoors.push(assignment.doorId);
      creditable = false;
    } else {
      const assignedMs = parseTime(assignment.assignedAt, assignment.assignmentId);
      if (assignedMs > nowMs) {
        throw new Error(`doors-license-owner-future-assignment:${assignment.assignmentId}`);
      }
      if (!assignment.reviewDueAt.trim()) {
        missingEvidenceDoors.push(assignment.doorId);
        creditable = false;
      } else {
        const reviewMs = parseTime(assignment.reviewDueAt, assignment.assignmentId);
        if (reviewMs <= assignedMs) {
          throw new Error(`doors-license-owner-review-not-after-assigned:${assignment.assignmentId}`);
        }
        if (reviewMs < nowMs) reviewOverdueDoors.push(assignment.doorId);
        else if (reviewMs - nowMs <= reviewDueSoonMs) reviewDueSoonDoors.push(assignment.doorId);
      }
    }

    if (assignment.status === 'handover') {
      handoverDoors.push(assignment.doorId);
      const toSeat = assignment.handoverToSeat?.trim() ?? '';
      const complete =
        Boolean(toSeat) &&
        SEATS.includes(toSeat as LicenseOwnerSeat) &&
        toSeat !== 'james' &&
        toSeat !== owner &&
        Boolean(assignment.handoverEvidenceRef?.trim()) &&
        Boolean(assignment.handoverEffectiveAt?.trim());
      if (!complete) {
        handoverIncompleteDoors.push(assignment.doorId);
        creditable = false;
      } else {
        const effectiveMs = parseTime(
          assignment.handoverEffectiveAt as string,
          assignment.assignmentId,
        );
        if (effectiveMs <= nowMs) handoverOverdueDoors.push(assignment.doorId);
      }
    } else {
      activeDoors.push(assignment.doorId);
    }

    if (!creditable) continue;
    const count = (currentByDoor.get(assignment.doorId) ?? 0) + 1;
    currentByDoor.set(assignment.doorId, count);
    if (count > 1) duplicateOwnerDoors.push(assignment.doorId);
    byOwner[owner] = (byOwner[owner] ?? 0) + 1;
  }

  const covered = new Set(currentByDoor.keys());
  const uncovered = new Set<string>();
  for (const doorId of vacantDoors) if (!covered.has(doorId)) uncovered.add(doorId);
  const retiredOnlyDoors: string[] = [];
  for (const doorId of retiredDoors) {
    if (!covered.has(doorId) && !vacantDoors.has(doorId)) {
      retiredOnlyDoors.push(doorId);
      uncovered.add(doorId);
    }
  }
  for (const doorId of [
    ...missingOwnerDoors,
    ...missingDeputyDoors,
    ...selfDeputyDoors,
    ...jamesRoutineOwners,
    ...missingDutyDoors,
    ...missingEvidenceDoors,
    ...handoverIncompleteDoors,
  ]) {
    if (!covered.has(doorId)) uncovered.add(doorId);
  }

  const overloadedOwners = Object.entries(byOwner)
    .filter(([, count]) => count > maxDoorsPerOwner)
    .map(([seat]) => seat)
    .sort();

  const lists = [
    activeDoors,
    handoverDoors,
    duplicateOwnerDoors,
    missingOwnerDoors,
    missingDeputyDoors,
    selfDeputyDoors,
    unknownSeatAssignments,
    jamesRoutineOwners,
    missingDutyDoors,
    missingEvidenceDoors,
    reviewOverdueDoors,
    reviewDueSoonDoors,
    handoverIncompleteDoors,
    handoverOverdueDoors,
    purchaseForbiddenAssignments,
    retiredOnlyDoors,
  ];
  for (const list of lists) list.sort();
  const vacantList = [...vacantDoors].sort();
  const uncoveredDoors = [...uncovered].sort();
  const coveredDoors = covered.size;
  const doorDelta = coveredDoors - expectedDoorCount;

  const passed =
    assignments.length > 0 &&
    doorDelta === 0 &&
    uncoveredDoors.length === 0 &&
    duplicateOwnerDoors.length === 0 &&
    missingOwnerDoors.length === 0 &&
    missingDeputyDoors.length === 0 &&
    selfDeputyDoors.length === 0 &&
    unknownSeatAssignments.length === 0 &&
    jamesRoutineOwners.length === 0 &&
    missingDutyDoors.length === 0 &&
    missingEvidenceDoors.length === 0 &&
    reviewOverdueDoors.length === 0 &&
    handoverIncompleteDoors.length === 0 &&
    handoverOverdueDoors.length === 0 &&
    overloadedOwners.length === 0 &&
    purchaseForbiddenAssignments.length === 0;

  return {
    passed,
    totalAssignments: assignments.length,
    coveredDoors,
    expectedDoorCount,
    doorDelta,
    activeDoors,
    handoverDoors,
    vacantDoors: vacantList,
    retiredOnlyDoors,
    uncoveredDoors,
    duplicateOwnerDoors,
    missingOwnerDoors,
    missingDeputyDoors,
    selfDeputyDoors,
    unknownSeatAssignments,
    jamesRoutineOwners,
    missingDutyDoors,
    missingEvidenceDoors,
    reviewOverdueDoors,
    reviewDueSoonDoors,
    handoverIncompleteDoors,
    handoverOverdueDoors,
    overloadedOwners,
    purchaseForbiddenAssignments,
    byOwner,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 覆盖断言:未全覆盖抛并点名首件(空缺/重复/逾期/超载/私购)。 */
export function assertLicenseOwnersCovered(
  registry: LicenseOwnerRegistry,
  assignments: readonly LicenseOwnerAssignment[],
  options: LicenseOwnerOptions,
): LicenseOwnerVerdict {
  const verdict = evaluateLicenseOwners(registry, assignments, options);
  if (!verdict.passed) {
    const first =
      verdict.purchaseForbiddenAssignments[0] ??
      verdict.uncoveredDoors[0] ??
      verdict.duplicateOwnerDoors[0] ??
      verdict.reviewOverdueDoors[0] ??
      verdict.handoverOverdueDoors[0] ??
      verdict.overloadedOwners[0] ??
      'empty-or-delta';
    throw new Error(
      `doors-license-owner-not-covered:${first}` +
        `:covered=${verdict.coveredDoors}/${verdict.expectedDoorCount}` +
        `:uncovered=${verdict.uncoveredDoors.length}` +
        `:duplicate=${verdict.duplicateOwnerDoors.length}` +
        `:reviewOverdue=${verdict.reviewOverdueDoors.length}` +
        `:overloaded=${verdict.overloadedOwners.length}`,
    );
  }
  return verdict;
}
