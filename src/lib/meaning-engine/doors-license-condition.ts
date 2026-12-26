// 意义引擎许可条件口径 · 新功能片(liudi-new-s4w113-1225 · 2026-12-25)
//
// 背景:每扇门的许可都带条件——归属标注、通知保留、相同方式
// 共享、非商用、禁止演绎、登记、定期报告、审计配合。条件最
// 容易烂在纸面:登记了没人履行、履行了没人核验、违反了没人
// 整改、过期了还当有效、拿豁免冒充条件已满足。本片建许可
// 条件口径:逐条登记条件种类/许可原文出处/责任席/核验席/
// 生效与到期/履行证据/违反与整改,只判读,不真发、不购许可、
// 不碰 D1、不推仓。条件账清≠条件已真履行≠许可已购≠可售卖
// ≠已送达≠闭环≠验收;付费只停报,购许可恒禁 price=null。
// 与豁免片分工:豁免管例外批准,本片管条件本身的履行账;
// 声称豁免须带豁免引用,不许在本片自批自免。
//
// 口径:
// - 条件八类固定登记:attribution/notice/share-alike/
//   noncommercial/no-derivatives/registration/reporting/audit,
//   类外直接抛。其中 share-alike/noncommercial/no-derivatives
//   是高风险条件:核验席只许 commander,非指挥官核验列
//   verifierSeatMismatchEntries 恒不通过——限制性条件不许
//   低席位自查自过。状态五态:pending/satisfied/violated/
//   remediated/waived,状态外抛。
// - 登记须出处:licenseSourceRef(许可原文)+conditionTextRef
//   (条件条文)+registeredAt(不得在未来)+登记证据四齐,
//   缺件列 missingRegistrationEntries 不采信——没有原文出处
//   的条件是自创条件。责任席 ownerSeat 与核验席 verifierSeat
//   双齐且不得同席(自履自验列 inconsistentEntries);席位只
//   认 commander/liudi/S1..S6,james 是付费裁定人不是日常
//   责任/核验席,列 jamesRoutineEntries;未知席逐件点名。
// - 生效窗有界:effectiveFrom 必填,expiresAt 须晚于
//   effectiveFrom;窗未开始列 upcomingEntries,已过期列
//   expiredEntries 恒不通过(须重新登记或确认续效,不许靠
//   过期条件账);临近到期(可配默认 14 天)列
//   expiringSoonEntries 如实报不垫续效。
// - 待履行有期:pending 须 dueAt,恰到/过 dueAt 未履行列
//   overdueEntries 恒不通过;临近 dueAt(可配默认 7 天)列
//   dueSoonEntries 如实报;pending 自报履行/违反字段列
//   inconsistentEntries 不采信。无 dueAt 列
//   missingRegistrationEntries——无期条件等于没条件。
// - 履行须核验:satisfied 须 fulfillmentEvidenceRef+
//   fulfilledAt(不早于 effectiveFrom、不在未来)+核验账
//   verifiedBySeat(须是登记核验席)+verifiedAt(不早于
//   fulfilledAt、不在未来)+verificationEvidenceRef 全齐,
//   缺件列 missingFulfillmentEntries;代核验(核验人不是登记
//   核验席)列 inconsistentEntries 不采信。
// - 周期复核:recurring 条件须 reviewIntervalDays(正整数)
//   与 lastVerifiedAt;距上次核验超过周期列
//   reviewOverdueEntries 恒不通过,临近复核(可配默认 7 天)
//   列 reviewDueSoonEntries;recurring 无 lastVerifiedAt 列
//   missingFulfillmentEntries,不垫已复核。
// - 违反必整改:violated 须 detectedAt(不早于
//   effectiveFrom、不在未来)+violationEvidenceRef+severity
//   (low/medium/high/critical)+remediationPlanRef+
//   remediationDueAt 全齐,缺件列 missingViolationEntries;
//   violated 本身恒不通过;过整改期未整改列
//   remediationOverdueEntries;high/critical 违反另列
//   severeViolationEntries 点名须指挥官知情(知情证据
//   commanderNotifiedRef 缺失列 missingViolationEntries)。
// - 整改须复核:remediated 须先有完整违反账,再加
//   remediatedAt(不早于 detectedAt、不在未来)+
//   remediationEvidenceRef+复核账(登记核验席+时刻+证据),
//   缺件列 missingRemediationEntries;整改晚于
//   remediationDueAt 列 lateRemediationEntries 如实报恒不
//   通过——迟整改不洗白迟到。
// - 豁免不自批:waived 须 waiverRef(豁免片引用)+
//   waiverApprovedBySeat 只许 commander+waiverEvidenceRef
//   三齐,缺件列 missingWaiverEntries;waived 不算履行覆盖,
//   只是例外有账,覆盖数单独报 waivedEntries。
// - 重复活跃:同门同条件多条活跃(pending/satisfied/violated)
//   逐键点名 duplicateActiveKeys 恒不通过,不双计覆盖——
//   一扇门一种条件只许一条活账。责任席活跃负荷封顶可配
//   (默认每席 60 只是口径起点),超限逐席点名
//   overloadedOwners,byKind/byOwner 逐类逐席报数。
// - 覆盖对账:有可采信 satisfied/remediated(且未过期、复核
//   未逾期)条件的门算已覆盖,锚点 208 可注入、差额如实报
//   doorDelta;空集恒不通过。
// - 私购恒禁:purchaseExecuted=true 逐件点名恒不通过;
//   purchasingEnabled=false、assertLicenseConditionPurchaseAllowed
//   恒抛。真发同样不在本片:sendingEnabled=false、
//   assertLicenseConditionSendAllowed 恒抛,账清≠已真履行。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseConditionKind =
  | 'attribution'
  | 'notice'
  | 'share-alike'
  | 'noncommercial'
  | 'no-derivatives'
  | 'registration'
  | 'reporting'
  | 'audit';
export type LicenseConditionStatus =
  | 'pending'
  | 'satisfied'
  | 'violated'
  | 'remediated'
  | 'waived';
export type LicenseConditionSeverity = 'low' | 'medium' | 'high' | 'critical';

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
  'pending',
  'satisfied',
  'violated',
  'remediated',
  'waived',
];
const SEVERITIES: readonly string[] = ['low', 'medium', 'high', 'critical'];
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

export interface LicenseConditionEntry {
  conditionId: string;
  doorId: string;
  kind: LicenseConditionKind;
  /** 许可原文出处指针;必填,无出处是自创条件。 */
  licenseSourceRef: string;
  /** 条件条文指针;必填。 */
  conditionTextRef: string;
  ownerSeat: string;
  verifierSeat: string;
  registeredAt: string;
  registrationEvidenceRef: string;
  effectiveFrom: string;
  expiresAt?: string;
  status: LicenseConditionStatus;
  /** pending 履行期限 ISO;pending 必填。 */
  dueAt?: string;
  fulfillmentEvidenceRef?: string;
  fulfilledAt?: string;
  verifiedBySeat?: string;
  verifiedAt?: string;
  verificationEvidenceRef?: string;
  recurring?: boolean;
  reviewIntervalDays?: number;
  lastVerifiedAt?: string;
  detectedAt?: string;
  violationEvidenceRef?: string;
  severity?: LicenseConditionSeverity;
  remediationPlanRef?: string;
  remediationDueAt?: string;
  commanderNotifiedRef?: string;
  remediatedAt?: string;
  remediationEvidenceRef?: string;
  waiverRef?: string;
  waiverApprovedBySeat?: string;
  waiverEvidenceRef?: string;
  purchaseExecuted?: boolean;
}

export interface LicenseConditionOptions {
  /** 判读时刻 ISO,必填注入可复现。 */
  now: string;
  /** 待履行临近期限窗天数,可配;默认 7 只是口径起点。 */
  dueSoonDays?: number;
  /** 条件临近到期窗天数,可配;默认 14。 */
  expiringSoonDays?: number;
  /** 周期复核临近窗天数,可配;默认 7。 */
  reviewDueSoonDays?: number;
  /** 每责任席活跃条件上限,可配;默认 60。 */
  maxActivePerOwner?: number;
  expectedDoors?: number;
}

export interface LicenseConditionVerdict {
  passed: boolean;
  entries: number;
  coveredDoors: number;
  expectedDoors: number;
  doorDelta: number;
  now: string;
  dueSoonDays: number;
  expiringSoonDays: number;
  reviewDueSoonDays: number;
  maxActivePerOwner: number;
  pendingEntries: string[];
  dueSoonEntries: string[];
  overdueEntries: string[];
  satisfiedEntries: string[];
  violatedEntries: string[];
  severeViolationEntries: string[];
  remediationOverdueEntries: string[];
  remediatedEntries: string[];
  lateRemediationEntries: string[];
  waivedEntries: string[];
  upcomingEntries: string[];
  expiringSoonEntries: string[];
  expiredEntries: string[];
  reviewOverdueEntries: string[];
  reviewDueSoonEntries: string[];
  inconsistentEntries: string[];
  missingRegistrationEntries: string[];
  missingFulfillmentEntries: string[];
  missingViolationEntries: string[];
  missingRemediationEntries: string[];
  missingWaiverEntries: string[];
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

export interface LicenseCondition {
  enabled: boolean;
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const LICENSE_CONDITION_SNAPSHOT = {
  at: '2026-12-25T17:34:30+08:00',
  overviewDoors: 208,
  defaultDueSoonDays: 7,
  defaultExpiringSoonDays: 14,
  defaultReviewDueSoonDays: 7,
  defaultMaxActivePerOwner: 60,
  sendingEnabled: false,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseCondition(enabled = false): LicenseCondition {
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

function assertEnabled(condition: LicenseCondition): void {
  if (!condition.enabled) throw new Error('doors-license-condition-disabled');
}

function parseRequired(value: string, id: string, field: string): number {
  const ms = Date.parse(value ?? '');
  if (!value?.trim() || Number.isNaN(ms)) {
    throw new Error(`doors-license-condition-bad-${field}:${id}:${String(value)}`);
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
    throw new Error(`doors-license-condition-bad-${field}:${id}:${value}`);
  }
  return ms;
}

export function judgeLicenseCondition(
  condition: LicenseCondition,
  entries: readonly LicenseConditionEntry[],
  options: LicenseConditionOptions,
): LicenseConditionVerdict {
  assertEnabled(condition);
  const nowMs = Date.parse(options.now ?? '');
  if (!options.now?.trim() || Number.isNaN(nowMs)) {
    throw new Error(`doors-license-condition-bad-now:${String(options.now)}`);
  }
  const dueSoonDays =
    options.dueSoonDays ?? LICENSE_CONDITION_SNAPSHOT.defaultDueSoonDays;
  const expiringSoonDays =
    options.expiringSoonDays ?? LICENSE_CONDITION_SNAPSHOT.defaultExpiringSoonDays;
  const reviewDueSoonDays =
    options.reviewDueSoonDays ??
    LICENSE_CONDITION_SNAPSHOT.defaultReviewDueSoonDays;
  const maxActivePerOwner =
    options.maxActivePerOwner ??
    LICENSE_CONDITION_SNAPSHOT.defaultMaxActivePerOwner;
  for (const [name, value] of [
    ['due-soon-days', dueSoonDays],
    ['expiring-soon-days', expiringSoonDays],
    ['review-due-soon-days', reviewDueSoonDays],
    ['max-active-per-owner', maxActivePerOwner],
  ] as const) {
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`doors-license-condition-bad-${name}:${value}`);
    }
  }
  const expectedDoors =
    options.expectedDoors ?? LICENSE_CONDITION_SNAPSHOT.overviewDoors;
  if (!Number.isInteger(expectedDoors) || expectedDoors < 0) {
    throw new Error(`doors-license-condition-bad-expected:doors:${expectedDoors}`);
  }

  const seen = new Set<string>();
  const lists = {
    pendingEntries: [] as string[],
    dueSoonEntries: [] as string[],
    overdueEntries: [] as string[],
    satisfiedEntries: [] as string[],
    violatedEntries: [] as string[],
    severeViolationEntries: [] as string[],
    remediationOverdueEntries: [] as string[],
    remediatedEntries: [] as string[],
    lateRemediationEntries: [] as string[],
    waivedEntries: [] as string[],
    upcomingEntries: [] as string[],
    expiringSoonEntries: [] as string[],
    expiredEntries: [] as string[],
    reviewOverdueEntries: [] as string[],
    reviewDueSoonEntries: [] as string[],
    inconsistentEntries: [] as string[],
    missingRegistrationEntries: [] as string[],
    missingFulfillmentEntries: [] as string[],
    missingViolationEntries: [] as string[],
    missingRemediationEntries: [] as string[],
    missingWaiverEntries: [] as string[],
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
    if (!entry.conditionId?.trim()) {
      throw new Error('doors-license-condition-empty-id');
    }
    if (seen.has(entry.conditionId)) {
      throw new Error(`doors-license-condition-duplicate-id:${entry.conditionId}`);
    }
    seen.add(entry.conditionId);
    if (!entry.doorId?.trim()) {
      throw new Error(`doors-license-condition-empty-door:${entry.conditionId}`);
    }
    if (!KINDS.includes(entry.kind)) {
      throw new Error(
        `doors-license-condition-bad-kind:${entry.conditionId}:${String(entry.kind)}`,
      );
    }
    if (!STATUSES.includes(entry.status)) {
      throw new Error(
        `doors-license-condition-bad-status:${entry.conditionId}:${String(entry.status)}`,
      );
    }
    if (entry.severity !== undefined && !SEVERITIES.includes(entry.severity)) {
      throw new Error(
        `doors-license-condition-bad-severity:${entry.conditionId}:${String(entry.severity)}`,
      );
    }
    for (const [field, value] of [
      ['purchase-executed', entry.purchaseExecuted],
      ['recurring', entry.recurring],
    ] as const) {
      if (value !== undefined && typeof value !== 'boolean') {
        throw new Error(
          `doors-license-condition-bad-${field}:${entry.conditionId}:${String(value)}`,
        );
      }
    }
    if (
      entry.reviewIntervalDays !== undefined &&
      (!Number.isInteger(entry.reviewIntervalDays) ||
        entry.reviewIntervalDays <= 0)
    ) {
      throw new Error(
        `doors-license-condition-bad-review-interval-days:${entry.conditionId}:${entry.reviewIntervalDays}`,
      );
    }
    if (entry.purchaseExecuted) {
      lists.purchaseForbiddenEntries.push(entry.conditionId);
    }

    const registeredMs = parseRequired(
      entry.registeredAt,
      entry.conditionId,
      'registered-at',
    );
    const effectiveMs = parseRequired(
      entry.effectiveFrom,
      entry.conditionId,
      'effective-from',
    );
    const expiresMs = parseOptional(entry.expiresAt, entry.conditionId, 'expires-at');
    const dueMs = parseOptional(entry.dueAt, entry.conditionId, 'due-at');
    const fulfilledMs = parseOptional(
      entry.fulfilledAt,
      entry.conditionId,
      'fulfilled-at',
    );
    const verifiedMs = parseOptional(entry.verifiedAt, entry.conditionId, 'verified-at');
    const lastVerifiedMs = parseOptional(
      entry.lastVerifiedAt,
      entry.conditionId,
      'last-verified-at',
    );
    const detectedMs = parseOptional(entry.detectedAt, entry.conditionId, 'detected-at');
    const remediationDueMs = parseOptional(
      entry.remediationDueAt,
      entry.conditionId,
      'remediation-due-at',
    );
    const remediatedMs = parseOptional(
      entry.remediatedAt,
      entry.conditionId,
      'remediated-at',
    );

    // 登记账:出处+条文+证据+双席分开,james 非日常席。
    let seatBad = false;
    const seatsToCheck = [
      entry.ownerSeat,
      entry.verifierSeat,
      entry.verifiedBySeat,
      entry.waiverApprovedBySeat,
    ].filter((seat): seat is string => Boolean(seat?.trim()));
    for (const seat of seatsToCheck) {
      if (!SEATS.includes(seat)) {
        lists.unknownSeatEntries.push(entry.conditionId);
        seatBad = true;
        break;
      }
    }
    if (!entry.ownerSeat?.trim() || !entry.verifierSeat?.trim()) seatBad = true;
    if (seatsToCheck.includes('james')) {
      lists.jamesRoutineEntries.push(entry.conditionId);
    }
    if (
      entry.ownerSeat?.trim() &&
      entry.ownerSeat === entry.verifierSeat
    ) {
      lists.inconsistentEntries.push(entry.conditionId);
      seatBad = true;
    }
    if (
      HIGH_RISK_KINDS.includes(entry.kind) &&
      entry.verifierSeat?.trim() &&
      entry.verifierSeat !== 'commander'
    ) {
      lists.verifierSeatMismatchEntries.push(entry.conditionId);
      seatBad = true;
    }
    const registrationCredible =
      !seatBad &&
      entry.ownerSeat !== 'james' &&
      entry.verifierSeat !== 'james' &&
      Boolean(entry.licenseSourceRef?.trim()) &&
      Boolean(entry.conditionTextRef?.trim()) &&
      Boolean(entry.registrationEvidenceRef?.trim()) &&
      registeredMs <= nowMs &&
      (expiresMs === null || expiresMs > effectiveMs);
    if (
      !entry.licenseSourceRef?.trim() ||
      !entry.conditionTextRef?.trim() ||
      !entry.registrationEvidenceRef?.trim() ||
      registeredMs > nowMs ||
      (expiresMs !== null && expiresMs <= effectiveMs)
    ) {
      lists.missingRegistrationEntries.push(entry.conditionId);
    }

    // 生效窗:未开始/临近到期/已过期如实分列,过期恒不通过。
    const expired = expiresMs !== null && nowMs >= expiresMs;
    if (expired) {
      lists.expiredEntries.push(entry.conditionId);
    } else if (nowMs < effectiveMs) {
      lists.upcomingEntries.push(entry.conditionId);
    } else if (
      expiresMs !== null &&
      expiresMs - nowMs <= expiringSoonDays * DAY_MS
    ) {
      lists.expiringSoonEntries.push(entry.conditionId);
    }

    const hasFulfillmentFields =
      fulfilledMs !== null ||
      Boolean(entry.fulfillmentEvidenceRef?.trim()) ||
      verifiedMs !== null ||
      Boolean(entry.verifiedBySeat?.trim());
    const hasViolationFields =
      detectedMs !== null ||
      Boolean(entry.violationEvidenceRef?.trim()) ||
      entry.severity !== undefined;

    // 履行核验账(satisfied/remediated 复核共用核验席口径)。
    const verificationCredible = (afterMs: number | null): boolean => {
      if (entry.verifiedBySeat?.trim() && entry.verifiedBySeat !== entry.verifierSeat) {
        lists.inconsistentEntries.push(entry.conditionId);
        return false;
      }
      return (
        entry.verifiedBySeat === entry.verifierSeat &&
        verifiedMs !== null &&
        (afterMs === null || verifiedMs >= afterMs) &&
        verifiedMs <= nowMs &&
        Boolean(entry.verificationEvidenceRef?.trim())
      );
    };

    // 周期复核:satisfied/remediated 的 recurring 条件查复核逾期。
    const judgeReview = (): boolean => {
      if (!entry.recurring) return true;
      if (entry.reviewIntervalDays === undefined || lastVerifiedMs === null) {
        lists.missingFulfillmentEntries.push(entry.conditionId);
        return false;
      }
      if (lastVerifiedMs > nowMs) {
        lists.inconsistentEntries.push(entry.conditionId);
        return false;
      }
      const nextReviewMs = lastVerifiedMs + entry.reviewIntervalDays * DAY_MS;
      if (nowMs >= nextReviewMs) {
        lists.reviewOverdueEntries.push(entry.conditionId);
        return false;
      }
      if (nextReviewMs - nowMs <= reviewDueSoonDays * DAY_MS) {
        lists.reviewDueSoonEntries.push(entry.conditionId);
      }
      return true;
    };

    // 违反账(violated/remediated 共用)。
    const judgeViolation = (): boolean => {
      let credible = registrationCredible;
      const severe = entry.severity === 'high' || entry.severity === 'critical';
      if (
        detectedMs === null ||
        detectedMs < effectiveMs ||
        detectedMs > nowMs ||
        !entry.violationEvidenceRef?.trim() ||
        entry.severity === undefined ||
        !entry.remediationPlanRef?.trim() ||
        remediationDueMs === null ||
        (severe && !entry.commanderNotifiedRef?.trim())
      ) {
        lists.missingViolationEntries.push(entry.conditionId);
        credible = false;
      }
      if (severe) lists.severeViolationEntries.push(entry.conditionId);
      return credible;
    };

    let active = false;
    let covers = false;

    if (entry.status === 'pending') {
      active = true;
      lists.pendingEntries.push(entry.conditionId);
      if (hasFulfillmentFields || hasViolationFields) {
        lists.inconsistentEntries.push(entry.conditionId);
      }
      if (dueMs === null) {
        lists.missingRegistrationEntries.push(entry.conditionId);
      } else if (nowMs >= dueMs) {
        lists.overdueEntries.push(entry.conditionId);
      } else if (dueMs - nowMs <= dueSoonDays * DAY_MS) {
        lists.dueSoonEntries.push(entry.conditionId);
      }
    } else if (entry.status === 'satisfied') {
      active = true;
      const fulfilledCredible =
        registrationCredible &&
        Boolean(entry.fulfillmentEvidenceRef?.trim()) &&
        fulfilledMs !== null &&
        fulfilledMs >= effectiveMs &&
        fulfilledMs <= nowMs;
      const verifiedCredible = verificationCredible(fulfilledMs);
      if (!fulfilledCredible || !verifiedCredible) {
        lists.missingFulfillmentEntries.push(entry.conditionId);
      }
      const reviewCredible = judgeReview();
      if (hasViolationFields) {
        lists.inconsistentEntries.push(entry.conditionId);
      }
      if (fulfilledCredible && verifiedCredible && reviewCredible && !expired) {
        lists.satisfiedEntries.push(entry.conditionId);
        covers = true;
      }
    } else if (entry.status === 'violated') {
      active = true;
      judgeViolation();
      lists.violatedEntries.push(entry.conditionId);
      if (remediationDueMs !== null && nowMs >= remediationDueMs) {
        lists.remediationOverdueEntries.push(entry.conditionId);
      }
    } else if (entry.status === 'remediated') {
      const violationCredible = judgeViolation();
      const remediationCredible =
        violationCredible &&
        remediatedMs !== null &&
        (detectedMs === null || remediatedMs >= detectedMs) &&
        remediatedMs <= nowMs &&
        Boolean(entry.remediationEvidenceRef?.trim()) &&
        verificationCredible(remediatedMs);
      if (!remediationCredible) {
        lists.missingRemediationEntries.push(entry.conditionId);
        active = true;
      } else {
        const reviewCredible = judgeReview();
        if (
          remediationDueMs !== null &&
          remediatedMs !== null &&
          remediatedMs > remediationDueMs
        ) {
          lists.lateRemediationEntries.push(entry.conditionId);
        } else if (reviewCredible && !expired) {
          lists.remediatedEntries.push(entry.conditionId);
          covers = true;
        } else {
          lists.remediatedEntries.push(entry.conditionId);
        }
      }
    } else {
      // waived:豁免不自批,须豁免片引用+指挥官批准+证据。
      const waiverCredible =
        registrationCredible &&
        Boolean(entry.waiverRef?.trim()) &&
        entry.waiverApprovedBySeat === 'commander' &&
        Boolean(entry.waiverEvidenceRef?.trim());
      if (waiverCredible) {
        lists.waivedEntries.push(entry.conditionId);
      } else {
        lists.missingWaiverEntries.push(entry.conditionId);
        active = true;
      }
    }

    if (active) {
      const key = `${entry.doorId}:${entry.kind}`;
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
    lists.overdueEntries.length === 0 &&
    lists.violatedEntries.length === 0 &&
    lists.remediationOverdueEntries.length === 0 &&
    lists.lateRemediationEntries.length === 0 &&
    lists.expiredEntries.length === 0 &&
    lists.reviewOverdueEntries.length === 0 &&
    lists.inconsistentEntries.length === 0 &&
    lists.missingRegistrationEntries.length === 0 &&
    lists.missingFulfillmentEntries.length === 0 &&
    lists.missingViolationEntries.length === 0 &&
    lists.missingRemediationEntries.length === 0 &&
    lists.missingWaiverEntries.length === 0 &&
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
    expiringSoonDays,
    reviewDueSoonDays,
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

/** 条件断言:不过抛并点名首件问题与逾期/违反/整改逾期数。 */
export function assertLicenseConditionClean(
  condition: LicenseCondition,
  entries: readonly LicenseConditionEntry[],
  options: LicenseConditionOptions,
): LicenseConditionVerdict {
  const verdict = judgeLicenseCondition(condition, entries, options);
  if (!verdict.passed) {
    const first =
      verdict.overdueEntries[0] ??
      verdict.violatedEntries[0] ??
      verdict.remediationOverdueEntries[0] ??
      verdict.lateRemediationEntries[0] ??
      verdict.expiredEntries[0] ??
      verdict.reviewOverdueEntries[0] ??
      verdict.verifierSeatMismatchEntries[0] ??
      verdict.missingFulfillmentEntries[0] ??
      verdict.missingViolationEntries[0] ??
      verdict.missingWaiverEntries[0] ??
      verdict.purchaseForbiddenEntries[0] ??
      verdict.inconsistentEntries[0] ??
      verdict.duplicateActiveKeys[0] ??
      'count';
    throw new Error(
      `doors-license-condition-not-clean:${first}` +
        `:covered=${verdict.coveredDoors}/${verdict.expectedDoors}` +
        `:overdue=${verdict.overdueEntries.length}` +
        `:violated=${verdict.violatedEntries.length}` +
        `:remediationOverdue=${verdict.remediationOverdueEntries.length}` +
        `:reviewOverdue=${verdict.reviewOverdueEntries.length}` +
        `:purchaseForbidden=${verdict.purchaseForbiddenEntries.length}`,
    );
  }
  return verdict;
}

/**
 * 真发条件履行通知断言恒抛:本片只判读点名,不代发。通知通道
 * 另账施工,账清≠已真履行。
 */
export function assertLicenseConditionSendAllowed(
  condition: LicenseCondition,
  conditionId: string,
): never {
  assertEnabled(condition);
  throw new Error(`doors-license-condition-send-disabled:${conditionId}`);
}

/**
 * 购许可断言恒抛:条件履行≠已购。钱保留域 price=null,购许可
 * 续费须掌舵人另账裁定,本片永不执行。
 */
export function assertLicenseConditionPurchaseAllowed(
  condition: LicenseCondition,
  conditionId: string,
): never {
  assertEnabled(condition);
  throw new Error(`doors-license-condition-purchase-disabled:price=null:${conditionId}`);
}
