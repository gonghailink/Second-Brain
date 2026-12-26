// 意义引擎许可履行口径 · 新功能片(liudi-new-s4w114-1225 · 2026-12-25)
//
// 背景:许可条件登记了不等于履行了。履行最容易烂在半路:排了
// 计划没人动手、动手了没提交、提交了没人核验、只覆盖一部分
// 记录就声称完成、被驳回没人重交、迟交了还当准时。本片建许
// 可履行口径:逐周期登记履行实例的计划/动手/提交/覆盖范围/
// 核验/驳回/重交,只判读,不真发、不购许可、不碰 D1、不推仓。
// 履行账清≠已真履行≠许可已购≠可售卖≠已送达≠闭环≠验收;
// 付费只停报,购许可恒禁 price=null。
// 与条件片分工:条件片管条文与状态账,本片管每一次履行实例
// 本身的生命周期;履行须绑 conditionRef,不许无条件出处自创
// 履行。豁免不走本片:被豁免的义务不登记履行实例冒充已履行。
//
// 口径:
// - 义务八类固定登记:attribution/notice/share-alike/
//   noncommercial/no-derivatives/registration/reporting/audit,
//   类外直接抛。其中 share-alike/noncommercial/no-derivatives
//   是高风险义务:核验席只许 commander,非指挥官核验列
//   verifierSeatMismatchEntries 恒不通过。状态六态:planned/
//   in-progress/submitted/verified/rejected/cancelled,外抛。
// - 计划须绑条件:conditionRef+cycleId(履行周期)+ownerSeat+
//   verifierSeat(双齐不得同席,自履自验列 inconsistent)+
//   plannedAt(不得在未来)+dueAt(须晚于 plannedAt)全齐,
//   缺件列 missingPlanEntries 不采信。席位只认 commander/
//   liudi/S1..S6,james 是付费裁定人不是日常履行/核验席,列
//   jamesRoutineEntries;未知席逐件点名。
// - 未交有期:planned/in-progress 恰到/过 dueAt 未提交列
//   overdueEntries 恒不通过;临近 dueAt(可配默认 7 天)列
//   dueSoonEntries 如实报。in-progress 须 startedAt(不早于
//   plannedAt、不在未来),缺失列 missingPlanEntries;
//   planned 自报动手/提交/核验字段列 inconsistent 不采信。
// - 提交须实物与全覆盖:submitted/verified/rejected 须
//   submittedAt(不早于 plannedAt、不在未来)+
//   submissionEvidenceRef+artifactRef(履行产物指针)全齐,
//   缺件列 missingSubmissionEntries。覆盖范围 scopeTotal/
//   scopeCovered 必填正整数对:未登记列 scopeUnknownEntries
//   不垫已全覆盖,covered<total 列 partialScopeEntries——
//   部分履行不算履行,covered>total 列 inconsistent。
//   迟交(submittedAt 晚于 dueAt)列 lateSubmissionEntries
//   如实报恒不通过,迟交核验通过也不洗白迟到。
// - 核验须独立:submitted 列 submittedAwaitingEntries 如实
//   报,提交后超过核验窗(可配默认 3 天)未核验列
//   verificationOverdueEntries 恒不通过。verified 须提交账
//   可采信+全覆盖+verifiedBySeat 是登记核验席(代核验列
//   inconsistent 不采信)+verifiedAt(不早于 submittedAt、
//   不在未来)+verificationEvidenceRef 全齐,缺件列
//   missingVerificationEntries。
// - 驳回必重交:rejected 须提交账可采信+rejectedBySeat 是
//   登记核验席+rejectedAt(不早于 submittedAt、不在未来)+
//   rejectionReason+resubmitDueAt(晚于 rejectedAt)全齐,
//   缺件列 missingRejectionEntries;rejected 本身恒不通过,
//   过重交期未重交列 resubmitOverdueEntries。核验与驳回
//   字段并存列 inconsistent——一次提交只有一个裁定。
// - 取消留痕:cancelled 须 cancelReason,无理由不采信仍算
//   活跃;已核验实例不许事后取消洗账(带核验字段的
//   cancelled 列 inconsistent)。
// - 重复活跃:同门同义务同周期多条活跃(planned/in-progress/
//   submitted/rejected)逐键点名 duplicateActiveKeys 恒不
//   通过,不双计覆盖——一个周期一次履行只许一条活账。
//   责任席活跃负荷封顶可配(默认每席 60 只是口径起点),
//   超限逐席点名 overloadedOwners,byKind/byOwner 报数。
// - 覆盖对账:有可采信 verified 履行实例的门算已覆盖,锚点
//   208 可注入、差额如实报 doorDelta;空集恒不通过。未交/
//   待核验/被驳回实例在场恒不通过,不靠别门覆盖垫数。
// - 私购恒禁:purchaseExecuted=true 逐件点名恒不通过;
//   purchasingEnabled=false、assertLicenseFulfillmentPurchaseAllowed
//   恒抛。真发同样不在本片:sendingEnabled=false、
//   assertLicenseFulfillmentSendAllowed 恒抛,账清≠已真履行。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseFulfillmentKind =
  | 'attribution'
  | 'notice'
  | 'share-alike'
  | 'noncommercial'
  | 'no-derivatives'
  | 'registration'
  | 'reporting'
  | 'audit';
export type LicenseFulfillmentStatus =
  | 'planned'
  | 'in-progress'
  | 'submitted'
  | 'verified'
  | 'rejected'
  | 'cancelled';

const KINDS: readonly string[] = [
  'attribution',
  'notice',
  'share-alike',
  'noncommercial',
  'no-derivatives',
  'registration',
  'reporting',
  'audit',
];
const HIGH_RISK_KINDS: readonly string[] = [
  'share-alike',
  'noncommercial',
  'no-derivatives',
];
const STATUSES: readonly string[] = [
  'planned',
  'in-progress',
  'submitted',
  'verified',
  'rejected',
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

export interface LicenseFulfillmentEntry {
  fulfillmentId: string;
  doorId: string;
  /** 条件片条文引用;必填,无出处是自创履行。 */
  conditionRef: string;
  kind: LicenseFulfillmentKind;
  /** 履行周期标识,如 2026-12;必填。 */
  cycleId: string;
  ownerSeat: string;
  verifierSeat: string;
  plannedAt: string;
  dueAt: string;
  status: LicenseFulfillmentStatus;
  startedAt?: string;
  submittedAt?: string;
  submissionEvidenceRef?: string;
  /** 履行产物指针(标注页/通知文本/报告等);提交必填。 */
  artifactRef?: string;
  /** 应覆盖记录总数;提交必填,不垫。 */
  scopeTotal?: number;
  /** 已覆盖记录数;须等于 scopeTotal 才算全覆盖。 */
  scopeCovered?: number;
  verifiedBySeat?: string;
  verifiedAt?: string;
  verificationEvidenceRef?: string;
  rejectedBySeat?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  resubmitDueAt?: string;
  cancelReason?: string;
  purchaseExecuted?: boolean;
}

export interface LicenseFulfillmentOptions {
  /** 判读时刻 ISO,必填注入可复现。 */
  now: string;
  /** 未交临近期限窗天数,可配;默认 7 只是口径起点。 */
  dueSoonDays?: number;
  /** 提交后核验窗天数,可配;默认 3。 */
  verificationWindowDays?: number;
  /** 每责任席活跃履行上限,可配;默认 60。 */
  maxActivePerOwner?: number;
  expectedDoors?: number;
}

export interface LicenseFulfillmentVerdict {
  passed: boolean;
  entries: number;
  coveredDoors: number;
  expectedDoors: number;
  doorDelta: number;
  now: string;
  dueSoonDays: number;
  verificationWindowDays: number;
  maxActivePerOwner: number;
  plannedEntries: string[];
  inProgressEntries: string[];
  dueSoonEntries: string[];
  overdueEntries: string[];
  submittedAwaitingEntries: string[];
  verificationOverdueEntries: string[];
  verifiedEntries: string[];
  lateSubmissionEntries: string[];
  rejectedEntries: string[];
  resubmitOverdueEntries: string[];
  cancelledEntries: string[];
  inconsistentEntries: string[];
  missingPlanEntries: string[];
  missingSubmissionEntries: string[];
  missingVerificationEntries: string[];
  missingRejectionEntries: string[];
  partialScopeEntries: string[];
  scopeUnknownEntries: string[];
  verifierSeatMismatchEntries: string[];
  jamesRoutineEntries: string[];
  unknownSeatEntries: string[];
  duplicateActiveKeys: string[];
  overloadedOwners: string[];
  byKind: Record<string, number>;
  byOwner: Record<string, number>;
  purchaseForbiddenEntries: string[];
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseFulfillment {
  enabled: boolean;
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const LICENSE_FULFILLMENT_SNAPSHOT = {
  at: '2026-12-25T17:36:16+08:00',
  overviewDoors: 208,
  defaultDueSoonDays: 7,
  defaultVerificationWindowDays: 3,
  defaultMaxActivePerOwner: 60,
  sendingEnabled: false,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseFulfillment(enabled = false): LicenseFulfillment {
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

function assertEnabled(fulfillment: LicenseFulfillment): void {
  if (!fulfillment.enabled) throw new Error('doors-license-fulfillment-disabled');
}

function parseRequired(value: string, id: string, field: string): number {
  const ms = Date.parse(value ?? '');
  if (!value?.trim() || Number.isNaN(ms)) {
    throw new Error(`doors-license-fulfillment-bad-${field}:${id}:${String(value)}`);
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
    throw new Error(`doors-license-fulfillment-bad-${field}:${id}:${value}`);
  }
  return ms;
}

export function judgeLicenseFulfillment(
  fulfillment: LicenseFulfillment,
  entries: readonly LicenseFulfillmentEntry[],
  options: LicenseFulfillmentOptions,
): LicenseFulfillmentVerdict {
  assertEnabled(fulfillment);
  const nowMs = Date.parse(options.now ?? '');
  if (!options.now?.trim() || Number.isNaN(nowMs)) {
    throw new Error(`doors-license-fulfillment-bad-now:${String(options.now)}`);
  }
  const dueSoonDays =
    options.dueSoonDays ?? LICENSE_FULFILLMENT_SNAPSHOT.defaultDueSoonDays;
  const verificationWindowDays =
    options.verificationWindowDays ??
    LICENSE_FULFILLMENT_SNAPSHOT.defaultVerificationWindowDays;
  const maxActivePerOwner =
    options.maxActivePerOwner ??
    LICENSE_FULFILLMENT_SNAPSHOT.defaultMaxActivePerOwner;
  for (const [name, value] of [
    ['due-soon-days', dueSoonDays],
    ['verification-window-days', verificationWindowDays],
    ['max-active-per-owner', maxActivePerOwner],
  ] as const) {
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`doors-license-fulfillment-bad-${name}:${value}`);
    }
  }
  const expectedDoors =
    options.expectedDoors ?? LICENSE_FULFILLMENT_SNAPSHOT.overviewDoors;
  if (!Number.isInteger(expectedDoors) || expectedDoors < 0) {
    throw new Error(`doors-license-fulfillment-bad-expected:doors:${expectedDoors}`);
  }

  const seen = new Set<string>();
  const lists = {
    plannedEntries: [] as string[],
    inProgressEntries: [] as string[],
    dueSoonEntries: [] as string[],
    overdueEntries: [] as string[],
    submittedAwaitingEntries: [] as string[],
    verificationOverdueEntries: [] as string[],
    verifiedEntries: [] as string[],
    lateSubmissionEntries: [] as string[],
    rejectedEntries: [] as string[],
    resubmitOverdueEntries: [] as string[],
    cancelledEntries: [] as string[],
    inconsistentEntries: [] as string[],
    missingPlanEntries: [] as string[],
    missingSubmissionEntries: [] as string[],
    missingVerificationEntries: [] as string[],
    missingRejectionEntries: [] as string[],
    partialScopeEntries: [] as string[],
    scopeUnknownEntries: [] as string[],
    verifierSeatMismatchEntries: [] as string[],
    jamesRoutineEntries: [] as string[],
    unknownSeatEntries: [] as string[],
    purchaseForbiddenEntries: [] as string[],
  };
  const activeKeys = new Map<string, number>();
  const covered = new Set<string>();
  const byKind: Record<string, number> = {};
  const byOwner: Record<string, number> = {};

  for (const entry of entries) {
    if (!entry.fulfillmentId?.trim()) {
      throw new Error('doors-license-fulfillment-empty-id');
    }
    if (seen.has(entry.fulfillmentId)) {
      throw new Error(`doors-license-fulfillment-duplicate-id:${entry.fulfillmentId}`);
    }
    seen.add(entry.fulfillmentId);
    if (!entry.doorId?.trim()) {
      throw new Error(`doors-license-fulfillment-empty-door:${entry.fulfillmentId}`);
    }
    if (!KINDS.includes(entry.kind)) {
      throw new Error(
        `doors-license-fulfillment-bad-kind:${entry.fulfillmentId}:${String(entry.kind)}`,
      );
    }
    if (!STATUSES.includes(entry.status)) {
      throw new Error(
        `doors-license-fulfillment-bad-status:${entry.fulfillmentId}:${String(entry.status)}`,
      );
    }
    if (
      entry.purchaseExecuted !== undefined &&
      typeof entry.purchaseExecuted !== 'boolean'
    ) {
      throw new Error(
        `doors-license-fulfillment-bad-purchase-executed:${entry.fulfillmentId}:${String(entry.purchaseExecuted)}`,
      );
    }
    for (const [field, value] of [
      ['scope-total', entry.scopeTotal],
      ['scope-covered', entry.scopeCovered],
    ] as const) {
      if (value !== undefined && (!Number.isInteger(value) || value < 0)) {
        throw new Error(
          `doors-license-fulfillment-bad-${field}:${entry.fulfillmentId}:${value}`,
        );
      }
    }
    if (entry.purchaseExecuted) {
      lists.purchaseForbiddenEntries.push(entry.fulfillmentId);
    }

    const plannedMs = parseRequired(entry.plannedAt, entry.fulfillmentId, 'planned-at');
    const dueMs = parseRequired(entry.dueAt, entry.fulfillmentId, 'due-at');
    const startedMs = parseOptional(entry.startedAt, entry.fulfillmentId, 'started-at');
    const submittedMs = parseOptional(
      entry.submittedAt,
      entry.fulfillmentId,
      'submitted-at',
    );
    const verifiedMs = parseOptional(entry.verifiedAt, entry.fulfillmentId, 'verified-at');
    const rejectedMs = parseOptional(entry.rejectedAt, entry.fulfillmentId, 'rejected-at');
    const resubmitDueMs = parseOptional(
      entry.resubmitDueAt,
      entry.fulfillmentId,
      'resubmit-due-at',
    );

    // 计划账:绑条件+周期+双席分开,james 非日常席。
    let seatBad = false;
    const seatsToCheck = [
      entry.ownerSeat,
      entry.verifierSeat,
      entry.verifiedBySeat,
      entry.rejectedBySeat,
    ].filter((seat): seat is string => Boolean(seat?.trim()));
    for (const seat of seatsToCheck) {
      if (!SEATS.includes(seat)) {
        lists.unknownSeatEntries.push(entry.fulfillmentId);
        seatBad = true;
        break;
      }
    }
    if (!entry.ownerSeat?.trim() || !entry.verifierSeat?.trim()) seatBad = true;
    if (seatsToCheck.includes('james')) {
      lists.jamesRoutineEntries.push(entry.fulfillmentId);
    }
    if (entry.ownerSeat?.trim() && entry.ownerSeat === entry.verifierSeat) {
      lists.inconsistentEntries.push(entry.fulfillmentId);
      seatBad = true;
    }
    if (
      HIGH_RISK_KINDS.includes(entry.kind) &&
      entry.verifierSeat?.trim() &&
      entry.verifierSeat !== 'commander'
    ) {
      lists.verifierSeatMismatchEntries.push(entry.fulfillmentId);
      seatBad = true;
    }
    const planCredible =
      !seatBad &&
      entry.ownerSeat !== 'james' &&
      entry.verifierSeat !== 'james' &&
      Boolean(entry.conditionRef?.trim()) &&
      Boolean(entry.cycleId?.trim()) &&
      plannedMs <= nowMs &&
      dueMs > plannedMs;
    if (
      !entry.conditionRef?.trim() ||
      !entry.cycleId?.trim() ||
      plannedMs > nowMs ||
      dueMs <= plannedMs
    ) {
      lists.missingPlanEntries.push(entry.fulfillmentId);
    }

    const hasStartedFields = startedMs !== null;
    const hasSubmissionFields =
      submittedMs !== null ||
      Boolean(entry.submissionEvidenceRef?.trim()) ||
      Boolean(entry.artifactRef?.trim());
    const hasVerificationFields =
      verifiedMs !== null ||
      Boolean(entry.verifiedBySeat?.trim()) ||
      Boolean(entry.verificationEvidenceRef?.trim());
    const hasRejectionFields =
      rejectedMs !== null ||
      Boolean(entry.rejectedBySeat?.trim()) ||
      Boolean(entry.rejectionReason?.trim());

    // 提交账与覆盖范围(submitted/verified/rejected 共用)。
    const judgeSubmission = (): boolean => {
      let credible = planCredible;
      if (
        submittedMs === null ||
        submittedMs < plannedMs ||
        submittedMs > nowMs ||
        !entry.submissionEvidenceRef?.trim() ||
        !entry.artifactRef?.trim()
      ) {
        lists.missingSubmissionEntries.push(entry.fulfillmentId);
        credible = false;
      }
      if (
        entry.scopeTotal === undefined ||
        entry.scopeTotal <= 0 ||
        entry.scopeCovered === undefined
      ) {
        lists.scopeUnknownEntries.push(entry.fulfillmentId);
        credible = false;
      } else if (entry.scopeCovered > entry.scopeTotal) {
        lists.inconsistentEntries.push(entry.fulfillmentId);
        credible = false;
      } else if (entry.scopeCovered < entry.scopeTotal) {
        lists.partialScopeEntries.push(entry.fulfillmentId);
        credible = false;
      }
      if (submittedMs !== null && submittedMs > dueMs) {
        lists.lateSubmissionEntries.push(entry.fulfillmentId);
      }
      return credible;
    };

    let active = false;
    let covers = false;

    if (entry.status === 'planned' || entry.status === 'in-progress') {
      active = true;
      if (entry.status === 'planned') {
        lists.plannedEntries.push(entry.fulfillmentId);
        if (hasStartedFields || hasSubmissionFields || hasVerificationFields || hasRejectionFields) {
          lists.inconsistentEntries.push(entry.fulfillmentId);
        }
      } else {
        lists.inProgressEntries.push(entry.fulfillmentId);
        if (startedMs === null || startedMs < plannedMs || startedMs > nowMs) {
          lists.missingPlanEntries.push(entry.fulfillmentId);
        }
        if (hasSubmissionFields || hasVerificationFields || hasRejectionFields) {
          lists.inconsistentEntries.push(entry.fulfillmentId);
        }
      }
      if (nowMs >= dueMs) {
        lists.overdueEntries.push(entry.fulfillmentId);
      } else if (dueMs - nowMs <= dueSoonDays * DAY_MS) {
        lists.dueSoonEntries.push(entry.fulfillmentId);
      }
    } else if (entry.status === 'submitted') {
      active = true;
      judgeSubmission();
      if (hasVerificationFields || hasRejectionFields) {
        lists.inconsistentEntries.push(entry.fulfillmentId);
      }
      lists.submittedAwaitingEntries.push(entry.fulfillmentId);
      if (
        submittedMs !== null &&
        nowMs - submittedMs > verificationWindowDays * DAY_MS
      ) {
        lists.verificationOverdueEntries.push(entry.fulfillmentId);
      }
    } else if (entry.status === 'verified') {
      const submissionCredible = judgeSubmission();
      if (hasRejectionFields) {
        lists.inconsistentEntries.push(entry.fulfillmentId);
      }
      if (entry.verifiedBySeat?.trim() && entry.verifiedBySeat !== entry.verifierSeat) {
        lists.inconsistentEntries.push(entry.fulfillmentId);
      }
      const verificationCredible =
        submissionCredible &&
        !hasRejectionFields &&
        entry.verifiedBySeat === entry.verifierSeat &&
        verifiedMs !== null &&
        (submittedMs === null || verifiedMs >= submittedMs) &&
        verifiedMs <= nowMs &&
        Boolean(entry.verificationEvidenceRef?.trim());
      if (verificationCredible) {
        lists.verifiedEntries.push(entry.fulfillmentId);
        covers = true;
      } else {
        lists.missingVerificationEntries.push(entry.fulfillmentId);
        active = true;
      }
    } else if (entry.status === 'rejected') {
      active = true;
      const submissionCredible = judgeSubmission();
      if (hasVerificationFields) {
        lists.inconsistentEntries.push(entry.fulfillmentId);
      }
      if (entry.rejectedBySeat?.trim() && entry.rejectedBySeat !== entry.verifierSeat) {
        lists.inconsistentEntries.push(entry.fulfillmentId);
      }
      const rejectionCredible =
        submissionCredible &&
        !hasVerificationFields &&
        entry.rejectedBySeat === entry.verifierSeat &&
        rejectedMs !== null &&
        (submittedMs === null || rejectedMs >= submittedMs) &&
        rejectedMs <= nowMs &&
        Boolean(entry.rejectionReason?.trim()) &&
        resubmitDueMs !== null &&
        resubmitDueMs > rejectedMs;
      if (!rejectionCredible) {
        lists.missingRejectionEntries.push(entry.fulfillmentId);
      }
      lists.rejectedEntries.push(entry.fulfillmentId);
      if (resubmitDueMs !== null && nowMs >= resubmitDueMs) {
        lists.resubmitOverdueEntries.push(entry.fulfillmentId);
      }
    } else {
      // cancelled:无理由不采信仍算活跃,已核验不许事后取消洗账。
      if (hasVerificationFields) {
        lists.inconsistentEntries.push(entry.fulfillmentId);
        active = true;
      } else if (entry.cancelReason?.trim()) {
        lists.cancelledEntries.push(entry.fulfillmentId);
      } else {
        lists.inconsistentEntries.push(entry.fulfillmentId);
        active = true;
      }
    }

    if (active) {
      const key = `${entry.doorId}:${entry.kind}:${entry.cycleId ?? ''}`;
      activeKeys.set(key, (activeKeys.get(key) ?? 0) + 1);
      byKind[entry.kind] = (byKind[entry.kind] ?? 0) + 1;
      const owner = entry.ownerSeat?.trim();
      if (owner && SEATS.includes(owner) && owner !== 'james') {
        byOwner[owner] = (byOwner[owner] ?? 0) + 1;
      }
    }
    if (covers) covered.add(entry.doorId);
  }

  const duplicateActiveKeys = [...activeKeys.entries()]
    .filter(([, count]) => count > 1)
    .map(([key]) => key)
    .sort();
  const overloadedOwners = Object.entries(byOwner)
    .filter(([, count]) => count > maxActivePerOwner)
    .map(([seat]) => seat)
    .sort();
  for (const list of Object.values(lists)) list.sort();

  const passed =
    entries.length > 0 &&
    covered.size === expectedDoors &&
    lists.plannedEntries.length === 0 &&
    lists.inProgressEntries.length === 0 &&
    lists.overdueEntries.length === 0 &&
    lists.submittedAwaitingEntries.length === 0 &&
    lists.verificationOverdueEntries.length === 0 &&
    lists.lateSubmissionEntries.length === 0 &&
    lists.rejectedEntries.length === 0 &&
    lists.resubmitOverdueEntries.length === 0 &&
    lists.inconsistentEntries.length === 0 &&
    lists.missingPlanEntries.length === 0 &&
    lists.missingSubmissionEntries.length === 0 &&
    lists.missingVerificationEntries.length === 0 &&
    lists.missingRejectionEntries.length === 0 &&
    lists.partialScopeEntries.length === 0 &&
    lists.scopeUnknownEntries.length === 0 &&
    lists.verifierSeatMismatchEntries.length === 0 &&
    lists.jamesRoutineEntries.length === 0 &&
    lists.unknownSeatEntries.length === 0 &&
    duplicateActiveKeys.length === 0 &&
    overloadedOwners.length === 0 &&
    lists.purchaseForbiddenEntries.length === 0;

  return {
    passed,
    entries: entries.length,
    coveredDoors: covered.size,
    expectedDoors,
    doorDelta: covered.size - expectedDoors,
    now: options.now,
    dueSoonDays,
    verificationWindowDays,
    maxActivePerOwner,
    ...lists,
    duplicateActiveKeys,
    overloadedOwners,
    byKind,
    byOwner,
    sendingEnabled: false,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 履行断言:不过抛并点名首件问题与逾期/待核验/驳回数。 */
export function assertLicenseFulfillmentClean(
  fulfillment: LicenseFulfillment,
  entries: readonly LicenseFulfillmentEntry[],
  options: LicenseFulfillmentOptions,
): LicenseFulfillmentVerdict {
  const verdict = judgeLicenseFulfillment(fulfillment, entries, options);
  if (!verdict.passed) {
    const first =
      verdict.overdueEntries[0] ??
      verdict.verificationOverdueEntries[0] ??
      verdict.rejectedEntries[0] ??
      verdict.resubmitOverdueEntries[0] ??
      verdict.lateSubmissionEntries[0] ??
      verdict.partialScopeEntries[0] ??
      verdict.scopeUnknownEntries[0] ??
      verdict.verifierSeatMismatchEntries[0] ??
      verdict.missingSubmissionEntries[0] ??
      verdict.missingVerificationEntries[0] ??
      verdict.missingRejectionEntries[0] ??
      verdict.purchaseForbiddenEntries[0] ??
      verdict.inconsistentEntries[0] ??
      verdict.duplicateActiveKeys[0] ??
      'count';
    throw new Error(
      `doors-license-fulfillment-not-clean:${first}` +
        `:covered=${verdict.coveredDoors}/${verdict.expectedDoors}` +
        `:overdue=${verdict.overdueEntries.length}` +
        `:awaiting=${verdict.submittedAwaitingEntries.length}` +
        `:rejected=${verdict.rejectedEntries.length}` +
        `:partial=${verdict.partialScopeEntries.length}` +
        `:purchaseForbidden=${verdict.purchaseForbiddenEntries.length}`,
    );
  }
  return verdict;
}

/**
 * 真发履行通知断言恒抛:本片只判读点名,不代发。通知通道
 * 另账施工,账清≠已真履行。
 */
export function assertLicenseFulfillmentSendAllowed(
  fulfillment: LicenseFulfillment,
  fulfillmentId: string,
): never {
  assertEnabled(fulfillment);
  throw new Error(`doors-license-fulfillment-send-disabled:${fulfillmentId}`);
}

/**
 * 购许可断言恒抛:履行≠已购。钱保留域 price=null,购许可
 * 续费须掌舵人另账裁定,本片永不执行。
 */
export function assertLicenseFulfillmentPurchaseAllowed(
  fulfillment: LicenseFulfillment,
  fulfillmentId: string,
): never {
  assertEnabled(fulfillment);
  throw new Error(`doors-license-fulfillment-purchase-disabled:price=null:${fulfillmentId}`);
}
