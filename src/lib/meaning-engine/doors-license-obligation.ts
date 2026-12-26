// 意义引擎许可义务口径 · 新功能片(liudi-new-s4w119-1225 · 2026-12-25)
//
// 背景:条件片管条文状态账,履行片管逐周期履行实例,两片都
// 预设「义务已经认清」。义务最容易烂在认清之前:条文看了
// 没登记、登记了不知道欠谁、不知道什么事件触发、不知道要
// 交什么证据才算清、违约后果没查、转嫁给用户的义务没向用户
// 披露、付费义务假装已清。本片建许可义务口径:逐条登记
// 义务种类/条文出处/义务人/权利人/触发事件/到期规则/证据
// 标准/违约后果/责任与核验席,只判读,不真发、不购许可、
// 不碰 D1、不推仓。义务账清≠义务已履行≠许可已购≠可售卖
// ≠已送达≠闭环≠验收;付费义务只停报 price=null。
//
// 口径:
// - 义务十类固定登记:attribution/notice-retention/share-alike/
//   noncommercial-limit/no-derivatives-limit/registration/
//   reporting/audit-cooperation/source-disclosure/fee,类外抛。
//   share-alike/noncommercial-limit/no-derivatives-limit/fee
//   是高风险义务:核验席只许 commander,非指挥官核验列
//   verifierSeatMismatchEntries 恒不通过。状态六态:identified/
//   active/discharged/breached/waived/expired,状态外抛。
// - 登记须出处:licenseRef+clauseRef(条文)+identifiedBySeat+
//   identifiedAt(不得在未来)+identificationEvidenceRef 全齐,
//   缺件列 missingIdentificationEntries——无条文出处的义务是
//   自创义务。责任席 ownerSeat 与核验席 verifierSeat 双齐
//   不得同席(自认自验列 inconsistent);席位只认 commander/
//   liudi/S1..S6,james 是付费裁定人不是日常席,列
//   jamesRoutineEntries;未知席逐件点名。
// - 义务人权利人双明:obligorType 只认 team/user/downstream,
//   obligeeRef(欠谁)必填,缺件列 missingPartyEntries。义务
//   转嫁 user/downstream 须 disclosureRef(已向其披露的条款
//   引用),未披露列 undisclosedEntries 恒不通过——不许把
//   义务偷偷转给用户。
// - 触发与到期规则:trigger 只认 on-use/on-distribution/
//   on-commercial-use/periodic/continuous/on-request/
//   on-termination。periodic 须 intervalDays 正整数,on-request
//   须 responseWindowDays 正整数,continuous 须 monitoringRef
//   (持续义务须有监控),缺件列 missingTriggerEntries。
//   effectiveFrom 必填,expiresAt 须晚于 effectiveFrom;未生效
//   列 upcomingEntries,已过期仍 active 列 staleActiveEntries。
// - 证据标准先行:requiredEvidenceKind 只认 artifact/report/
//   attestation/registry-record/audit-result/payment-record,
//   未登记列 missingEvidenceStandardEntries——不知道交什么
//   就不许声称能清。discharged 须 dischargeEvidenceRef+
//   dischargeEvidenceKind 与登记标准全等(种类不对列
//   evidenceKindMismatchEntries)+dischargedAt(不早于生效、
//   不在未来)+独立核验(登记核验席+时刻+证据),缺件列
//   missingDischargeEntries;代核验列 inconsistent。
// - 违约后果须查清:consequence 只认 termination/damages/
//   injunction/fee-due/unknown;unknown 列
//   consequenceUnknownEntries 恒不通过,不拿未知垫无后果。
//   breached 须 detectedAt+breachEvidenceRef+
//   remediationDueAt 全齐,缺件列 missingBreachEntries;
//   breached 本身恒不通过,过整改期列 remediationOverdueEntries。
// - 付费义务停报:fee 类义务 amount 恒须为 null(写死金额列
//   inconsistent),paymentExecuted=true 列
//   purchaseForbiddenEntries;fee 未 discharged 列
//   feePendingEntries 恒不通过——钱保留域,本片永不清付费账。
// - 未评估有期:identified 超评估窗(可配默认 7 天)未转
//   active 列 assessmentOverdueEntries;identified 自报清偿/
//   违约字段列 inconsistent。义务冲突:conflictsWithRef 指向
//   另一义务且 conflictResolvedRef 缺失列
//   unresolvedConflictEntries 恒不通过,自冲突列 inconsistent。
// - 豁免不自批:waived 须 waiverRef+waiverApprovedBySeat 只许
//   commander+waiverEvidenceRef,缺件列 missingWaiverEntries,
//   waived 不算清偿覆盖。expired 须 expiresAt 已到且
//   expiryEvidenceRef,未到自报过期列 inconsistent。
// - 周期复核:reviewIntervalDays 登记的义务须 lastReviewedAt,
//   超周期列 reviewOverdueEntries,临近(可配默认 7 天)列
//   reviewDueSoonEntries;无 lastReviewedAt 列
//   missingIdentificationEntries,不垫已复核。
// - 重复活跃:同门同类同义务人多条活跃(identified/active/
//   breached)逐键点名 duplicateActiveKeys,不双计覆盖。
//   责任席活跃负荷封顶可配(默认 60 口径起点),超限逐席点名
//   overloadedOwners,byKind/byOwner 报数。
// - 覆盖对账:有可采信 active/discharged 义务且无挡因的门
//   算已覆盖,锚点 208 可注入、差额如实报 doorDelta;空集
//   恒不通过。
// - 私购恒禁:purchaseExecuted/paymentExecuted 逐件点名;
//   purchasingEnabled=false、assertLicenseObligationPurchaseAllowed
//   恒抛。真发同样不在本片:sendingEnabled=false、
//   assertLicenseObligationSendAllowed 恒抛。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseObligationKind =
  | 'attribution'
  | 'notice-retention'
  | 'share-alike'
  | 'noncommercial-limit'
  | 'no-derivatives-limit'
  | 'registration'
  | 'reporting'
  | 'audit-cooperation'
  | 'source-disclosure'
  | 'fee';
export type LicenseObligationStatus =
  | 'identified'
  | 'active'
  | 'discharged'
  | 'breached'
  | 'waived'
  | 'expired';
export type LicenseObligationObligor = 'team' | 'user' | 'downstream';
export type LicenseObligationTrigger =
  | 'on-use'
  | 'on-distribution'
  | 'on-commercial-use'
  | 'periodic'
  | 'continuous'
  | 'on-request'
  | 'on-termination';
export type LicenseObligationEvidenceKind =
  | 'artifact'
  | 'report'
  | 'attestation'
  | 'registry-record'
  | 'audit-result'
  | 'payment-record';
export type LicenseObligationConsequence =
  | 'termination'
  | 'damages'
  | 'injunction'
  | 'fee-due'
  | 'unknown';

const KINDS: readonly string[] = [
  'attribution',
  'notice-retention',
  'share-alike',
  'noncommercial-limit',
  'no-derivatives-limit',
  'registration',
  'reporting',
  'audit-cooperation',
  'source-disclosure',
  'fee',
];
const HIGH_RISK_KINDS: readonly string[] = [
  'share-alike',
  'noncommercial-limit',
  'no-derivatives-limit',
  'fee',
];
const STATUSES: readonly string[] = [
  'identified',
  'active',
  'discharged',
  'breached',
  'waived',
  'expired',
];
const OBLIGORS: readonly string[] = ['team', 'user', 'downstream'];
const TRIGGERS: readonly string[] = [
  'on-use',
  'on-distribution',
  'on-commercial-use',
  'periodic',
  'continuous',
  'on-request',
  'on-termination',
];
const EVIDENCE_KINDS: readonly string[] = [
  'artifact',
  'report',
  'attestation',
  'registry-record',
  'audit-result',
  'payment-record',
];
const CONSEQUENCES: readonly string[] = [
  'termination',
  'damages',
  'injunction',
  'fee-due',
  'unknown',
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

export interface LicenseObligationEntry {
  obligationId: string;
  doorId: string;
  kind: LicenseObligationKind;
  /** 许可引用;必填。 */
  licenseRef: string;
  /** 条文出处指针;必填,无出处是自创义务。 */
  clauseRef: string;
  identifiedBySeat: string;
  identifiedAt: string;
  identificationEvidenceRef: string;
  ownerSeat: string;
  verifierSeat: string;
  obligorType: LicenseObligationObligor;
  /** 权利人引用(欠谁);必填。 */
  obligeeRef: string;
  /** 转嫁 user/downstream 时的披露条款引用。 */
  disclosureRef?: string;
  trigger: LicenseObligationTrigger;
  intervalDays?: number;
  responseWindowDays?: number;
  monitoringRef?: string;
  effectiveFrom: string;
  expiresAt?: string;
  /** 清偿证据标准;必填,不知道交什么不许声称能清。 */
  requiredEvidenceKind?: LicenseObligationEvidenceKind;
  consequence?: LicenseObligationConsequence;
  status: LicenseObligationStatus;
  dischargedAt?: string;
  dischargeEvidenceRef?: string;
  dischargeEvidenceKind?: LicenseObligationEvidenceKind;
  verifiedBySeat?: string;
  verifiedAt?: string;
  verificationEvidenceRef?: string;
  detectedAt?: string;
  breachEvidenceRef?: string;
  remediationDueAt?: string;
  waiverRef?: string;
  waiverApprovedBySeat?: string;
  waiverEvidenceRef?: string;
  expiryEvidenceRef?: string;
  conflictsWithRef?: string;
  conflictResolvedRef?: string;
  reviewIntervalDays?: number;
  lastReviewedAt?: string;
  /** 付费义务金额恒须 null,价格不写死。 */
  amount?: number | null;
  paymentExecuted?: boolean;
  purchaseExecuted?: boolean;
}

export interface LicenseObligationOptions {
  now: string;
  /** identified 评估窗天数,可配;默认 7 只是口径起点。 */
  assessmentWindowDays?: number;
  /** 复核临近窗天数,可配;默认 7。 */
  reviewDueSoonDays?: number;
  maxActivePerOwner?: number;
  expectedDoors?: number;
}

export interface LicenseObligationVerdict {
  passed: boolean;
  entries: number;
  coveredDoors: number;
  expectedDoors: number;
  doorDelta: number;
  now: string;
  assessmentWindowDays: number;
  reviewDueSoonDays: number;
  maxActivePerOwner: number;
  identifiedEntries: string[];
  assessmentOverdueEntries: string[];
  activeEntries: string[];
  dischargedEntries: string[];
  breachedEntries: string[];
  remediationOverdueEntries: string[];
  waivedEntries: string[];
  expiredEntries: string[];
  upcomingEntries: string[];
  staleActiveEntries: string[];
  feePendingEntries: string[];
  undisclosedEntries: string[];
  consequenceUnknownEntries: string[];
  unresolvedConflictEntries: string[];
  evidenceKindMismatchEntries: string[];
  reviewOverdueEntries: string[];
  reviewDueSoonEntries: string[];
  inconsistentEntries: string[];
  missingIdentificationEntries: string[];
  missingPartyEntries: string[];
  missingTriggerEntries: string[];
  missingEvidenceStandardEntries: string[];
  missingDischargeEntries: string[];
  missingBreachEntries: string[];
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

export interface LicenseObligation {
  enabled: boolean;
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const LICENSE_OBLIGATION_SNAPSHOT = {
  at: '2026-12-25T17:45:10+08:00',
  overviewDoors: 208,
  defaultAssessmentWindowDays: 7,
  defaultReviewDueSoonDays: 7,
  defaultMaxActivePerOwner: 60,
  sendingEnabled: false,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseObligation(enabled = false): LicenseObligation {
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

function assertEnabled(obligation: LicenseObligation): void {
  if (!obligation.enabled) throw new Error('doors-license-obligation-disabled');
}

function parseRequired(value: string, id: string, field: string): number {
  const ms = Date.parse(value ?? '');
  if (!value?.trim() || Number.isNaN(ms)) {
    throw new Error(`doors-license-obligation-bad-${field}:${id}:${String(value)}`);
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
    throw new Error(`doors-license-obligation-bad-${field}:${id}:${value}`);
  }
  return ms;
}

export function judgeLicenseObligation(
  obligation: LicenseObligation,
  entries: readonly LicenseObligationEntry[],
  options: LicenseObligationOptions,
): LicenseObligationVerdict {
  assertEnabled(obligation);
  const nowMs = Date.parse(options.now ?? '');
  if (!options.now?.trim() || Number.isNaN(nowMs)) {
    throw new Error(`doors-license-obligation-bad-now:${String(options.now)}`);
  }
  const assessmentWindowDays =
    options.assessmentWindowDays ??
    LICENSE_OBLIGATION_SNAPSHOT.defaultAssessmentWindowDays;
  const reviewDueSoonDays =
    options.reviewDueSoonDays ??
    LICENSE_OBLIGATION_SNAPSHOT.defaultReviewDueSoonDays;
  const maxActivePerOwner =
    options.maxActivePerOwner ??
    LICENSE_OBLIGATION_SNAPSHOT.defaultMaxActivePerOwner;
  for (const [name, value] of [
    ['assessment-window-days', assessmentWindowDays],
    ['review-due-soon-days', reviewDueSoonDays],
    ['max-active-per-owner', maxActivePerOwner],
  ] as const) {
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`doors-license-obligation-bad-${name}:${value}`);
    }
  }
  const expectedDoors =
    options.expectedDoors ?? LICENSE_OBLIGATION_SNAPSHOT.overviewDoors;
  if (!Number.isInteger(expectedDoors) || expectedDoors < 0) {
    throw new Error(`doors-license-obligation-bad-expected:doors:${expectedDoors}`);
  }

  const seen = new Set<string>();
  const lists = {
    identifiedEntries: [] as string[],
    assessmentOverdueEntries: [] as string[],
    activeEntries: [] as string[],
    dischargedEntries: [] as string[],
    breachedEntries: [] as string[],
    remediationOverdueEntries: [] as string[],
    waivedEntries: [] as string[],
    expiredEntries: [] as string[],
    upcomingEntries: [] as string[],
    staleActiveEntries: [] as string[],
    feePendingEntries: [] as string[],
    undisclosedEntries: [] as string[],
    consequenceUnknownEntries: [] as string[],
    unresolvedConflictEntries: [] as string[],
    evidenceKindMismatchEntries: [] as string[],
    reviewOverdueEntries: [] as string[],
    reviewDueSoonEntries: [] as string[],
    inconsistentEntries: [] as string[],
    missingIdentificationEntries: [] as string[],
    missingPartyEntries: [] as string[],
    missingTriggerEntries: [] as string[],
    missingEvidenceStandardEntries: [] as string[],
    missingDischargeEntries: [] as string[],
    missingBreachEntries: [] as string[],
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
    if (!entry.obligationId?.trim()) {
      throw new Error('doors-license-obligation-empty-id');
    }
    if (seen.has(entry.obligationId)) {
      throw new Error(`doors-license-obligation-duplicate-id:${entry.obligationId}`);
    }
    seen.add(entry.obligationId);
    if (!entry.doorId?.trim()) {
      throw new Error(`doors-license-obligation-empty-door:${entry.obligationId}`);
    }
    for (const [field, value, allowed] of [
      ['kind', entry.kind, KINDS],
      ['status', entry.status, STATUSES],
      ['obligor-type', entry.obligorType, OBLIGORS],
      ['trigger', entry.trigger, TRIGGERS],
    ] as const) {
      if (!allowed.includes(value)) {
        throw new Error(
          `doors-license-obligation-bad-${field}:${entry.obligationId}:${String(value)}`,
        );
      }
    }
    if (
      entry.requiredEvidenceKind !== undefined &&
      !EVIDENCE_KINDS.includes(entry.requiredEvidenceKind)
    ) {
      throw new Error(
        `doors-license-obligation-bad-required-evidence-kind:${entry.obligationId}:${String(entry.requiredEvidenceKind)}`,
      );
    }
    if (
      entry.dischargeEvidenceKind !== undefined &&
      !EVIDENCE_KINDS.includes(entry.dischargeEvidenceKind)
    ) {
      throw new Error(
        `doors-license-obligation-bad-discharge-evidence-kind:${entry.obligationId}:${String(entry.dischargeEvidenceKind)}`,
      );
    }
    if (
      entry.consequence !== undefined &&
      !CONSEQUENCES.includes(entry.consequence)
    ) {
      throw new Error(
        `doors-license-obligation-bad-consequence:${entry.obligationId}:${String(entry.consequence)}`,
      );
    }
    for (const [field, value] of [
      ['interval-days', entry.intervalDays],
      ['response-window-days', entry.responseWindowDays],
      ['review-interval-days', entry.reviewIntervalDays],
    ] as const) {
      if (value !== undefined && (!Number.isInteger(value) || value <= 0)) {
        throw new Error(
          `doors-license-obligation-bad-${field}:${entry.obligationId}:${value}`,
        );
      }
    }
    for (const [field, value] of [
      ['payment-executed', entry.paymentExecuted],
      ['purchase-executed', entry.purchaseExecuted],
    ] as const) {
      if (value !== undefined && typeof value !== 'boolean') {
        throw new Error(
          `doors-license-obligation-bad-${field}:${entry.obligationId}:${String(value)}`,
        );
      }
    }
    if (
      entry.amount !== undefined &&
      entry.amount !== null &&
      (typeof entry.amount !== 'number' || Number.isNaN(entry.amount))
    ) {
      throw new Error(
        `doors-license-obligation-bad-amount:${entry.obligationId}:${String(entry.amount)}`,
      );
    }
    if (entry.purchaseExecuted || entry.paymentExecuted) {
      lists.purchaseForbiddenEntries.push(entry.obligationId);
    }

    const identifiedMs = parseRequired(
      entry.identifiedAt,
      entry.obligationId,
      'identified-at',
    );
    const effectiveMs = parseRequired(
      entry.effectiveFrom,
      entry.obligationId,
      'effective-from',
    );
    const expiresMs = parseOptional(entry.expiresAt, entry.obligationId, 'expires-at');
    const dischargedMs = parseOptional(
      entry.dischargedAt,
      entry.obligationId,
      'discharged-at',
    );
    const verifiedMs = parseOptional(entry.verifiedAt, entry.obligationId, 'verified-at');
    const detectedMs = parseOptional(entry.detectedAt, entry.obligationId, 'detected-at');
    const remediationDueMs = parseOptional(
      entry.remediationDueAt,
      entry.obligationId,
      'remediation-due-at',
    );
    const lastReviewedMs = parseOptional(
      entry.lastReviewedAt,
      entry.obligationId,
      'last-reviewed-at',
    );

    // 席位账:认清/责任/核验三席,james 非日常席。
    let seatBad = false;
    const seatsToCheck = [
      entry.identifiedBySeat,
      entry.ownerSeat,
      entry.verifierSeat,
      entry.verifiedBySeat,
      entry.waiverApprovedBySeat,
    ].filter((seat): seat is string => Boolean(seat?.trim()));
    for (const seat of seatsToCheck) {
      if (!SEATS.includes(seat)) {
        lists.unknownSeatEntries.push(entry.obligationId);
        seatBad = true;
        break;
      }
    }
    if (
      !entry.identifiedBySeat?.trim() ||
      !entry.ownerSeat?.trim() ||
      !entry.verifierSeat?.trim()
    ) {
      seatBad = true;
    }
    if (seatsToCheck.includes('james')) {
      lists.jamesRoutineEntries.push(entry.obligationId);
    }
    if (entry.ownerSeat?.trim() && entry.ownerSeat === entry.verifierSeat) {
      lists.inconsistentEntries.push(entry.obligationId);
      seatBad = true;
    }
    if (
      HIGH_RISK_KINDS.includes(entry.kind) &&
      entry.verifierSeat?.trim() &&
      entry.verifierSeat !== 'commander'
    ) {
      lists.verifierSeatMismatchEntries.push(entry.obligationId);
      seatBad = true;
    }

    // 认清账:出处+条文+证据,生效窗有界。
    const identificationCredible =
      !seatBad &&
      entry.identifiedBySeat !== 'james' &&
      entry.ownerSeat !== 'james' &&
      entry.verifierSeat !== 'james' &&
      Boolean(entry.licenseRef?.trim()) &&
      Boolean(entry.clauseRef?.trim()) &&
      Boolean(entry.identificationEvidenceRef?.trim()) &&
      identifiedMs <= nowMs &&
      (expiresMs === null || expiresMs > effectiveMs);
    if (
      !entry.licenseRef?.trim() ||
      !entry.clauseRef?.trim() ||
      !entry.identificationEvidenceRef?.trim() ||
      identifiedMs > nowMs ||
      (expiresMs !== null && expiresMs <= effectiveMs)
    ) {
      lists.missingIdentificationEntries.push(entry.obligationId);
    }

    // 当事人账:欠谁必填,转嫁须披露。
    let partyCredible = Boolean(entry.obligeeRef?.trim());
    if (!partyCredible) lists.missingPartyEntries.push(entry.obligationId);
    if (entry.obligorType !== 'team' && !entry.disclosureRef?.trim()) {
      lists.undisclosedEntries.push(entry.obligationId);
      partyCredible = false;
    }

    // 触发账:周期/按需/持续各有专属件。
    let triggerCredible = true;
    if (entry.trigger === 'periodic' && entry.intervalDays === undefined) {
      triggerCredible = false;
    }
    if (entry.trigger === 'on-request' && entry.responseWindowDays === undefined) {
      triggerCredible = false;
    }
    if (entry.trigger === 'continuous' && !entry.monitoringRef?.trim()) {
      triggerCredible = false;
    }
    if (!triggerCredible) lists.missingTriggerEntries.push(entry.obligationId);

    // 证据标准与后果:先行登记,不垫。
    const evidenceStandardCredible = entry.requiredEvidenceKind !== undefined;
    if (!evidenceStandardCredible) {
      lists.missingEvidenceStandardEntries.push(entry.obligationId);
    }
    const consequenceCredible =
      entry.consequence !== undefined && entry.consequence !== 'unknown';
    if (!consequenceCredible) {
      lists.consequenceUnknownEntries.push(entry.obligationId);
    }

    // 付费义务:金额不写死,未清恒停报。
    let feeCredible = true;
    if (entry.kind === 'fee') {
      if (entry.amount !== undefined && entry.amount !== null) {
        lists.inconsistentEntries.push(entry.obligationId);
        feeCredible = false;
      }
      if (entry.status !== 'discharged' && entry.status !== 'waived') {
        lists.feePendingEntries.push(entry.obligationId);
      }
    }

    // 冲突账:未消解恒挡,自冲突矛盾。
    let conflictCredible = true;
    if (entry.conflictsWithRef?.trim()) {
      if (entry.conflictsWithRef === entry.obligationId) {
        lists.inconsistentEntries.push(entry.obligationId);
        conflictCredible = false;
      } else if (!entry.conflictResolvedRef?.trim()) {
        lists.unresolvedConflictEntries.push(entry.obligationId);
        conflictCredible = false;
      }
    }

    // 生效窗与复核。
    const expiredByTime = expiresMs !== null && nowMs >= expiresMs;
    if (nowMs < effectiveMs) lists.upcomingEntries.push(entry.obligationId);
    let reviewCredible = true;
    if (entry.reviewIntervalDays !== undefined) {
      if (lastReviewedMs === null) {
        lists.missingIdentificationEntries.push(entry.obligationId);
        reviewCredible = false;
      } else if (lastReviewedMs > nowMs) {
        lists.inconsistentEntries.push(entry.obligationId);
        reviewCredible = false;
      } else {
        const nextReviewMs = lastReviewedMs + entry.reviewIntervalDays * DAY_MS;
        if (nowMs >= nextReviewMs) {
          lists.reviewOverdueEntries.push(entry.obligationId);
          reviewCredible = false;
        } else if (nextReviewMs - nowMs <= reviewDueSoonDays * DAY_MS) {
          lists.reviewDueSoonEntries.push(entry.obligationId);
        }
      }
    }

    const baseCredible =
      identificationCredible &&
      partyCredible &&
      triggerCredible &&
      evidenceStandardCredible &&
      consequenceCredible &&
      feeCredible &&
      conflictCredible &&
      reviewCredible;

    const hasDischargeFields =
      dischargedMs !== null || Boolean(entry.dischargeEvidenceRef?.trim());
    const hasBreachFields =
      detectedMs !== null || Boolean(entry.breachEvidenceRef?.trim());

    let active = false;
    let covers = false;

    if (entry.status === 'identified') {
      active = true;
      lists.identifiedEntries.push(entry.obligationId);
      if (hasDischargeFields || hasBreachFields) {
        lists.inconsistentEntries.push(entry.obligationId);
      }
      if (nowMs - identifiedMs > assessmentWindowDays * DAY_MS) {
        lists.assessmentOverdueEntries.push(entry.obligationId);
      }
    } else if (entry.status === 'active') {
      active = true;
      lists.activeEntries.push(entry.obligationId);
      if (expiredByTime) lists.staleActiveEntries.push(entry.obligationId);
      if (hasDischargeFields || hasBreachFields) {
        lists.inconsistentEntries.push(entry.obligationId);
      }
      if (baseCredible && !expiredByTime && nowMs >= effectiveMs) covers = true;
    } else if (entry.status === 'discharged') {
      if (
        entry.dischargeEvidenceKind !== undefined &&
        entry.requiredEvidenceKind !== undefined &&
        entry.dischargeEvidenceKind !== entry.requiredEvidenceKind
      ) {
        lists.evidenceKindMismatchEntries.push(entry.obligationId);
      }
      if (entry.verifiedBySeat?.trim() && entry.verifiedBySeat !== entry.verifierSeat) {
        lists.inconsistentEntries.push(entry.obligationId);
      }
      const dischargeCredible =
        baseCredible &&
        dischargedMs !== null &&
        dischargedMs >= effectiveMs &&
        dischargedMs <= nowMs &&
        Boolean(entry.dischargeEvidenceRef?.trim()) &&
        entry.dischargeEvidenceKind === entry.requiredEvidenceKind &&
        entry.verifiedBySeat === entry.verifierSeat &&
        verifiedMs !== null &&
        verifiedMs >= dischargedMs &&
        verifiedMs <= nowMs &&
        Boolean(entry.verificationEvidenceRef?.trim()) &&
        !hasBreachFields;
      if (dischargeCredible) {
        lists.dischargedEntries.push(entry.obligationId);
        covers = true;
      } else {
        lists.missingDischargeEntries.push(entry.obligationId);
        active = true;
      }
    } else if (entry.status === 'breached') {
      active = true;
      lists.breachedEntries.push(entry.obligationId);
      if (
        !baseCredible ||
        detectedMs === null ||
        detectedMs < effectiveMs ||
        detectedMs > nowMs ||
        !entry.breachEvidenceRef?.trim() ||
        remediationDueMs === null ||
        remediationDueMs <= detectedMs
      ) {
        lists.missingBreachEntries.push(entry.obligationId);
      }
      if (remediationDueMs !== null && nowMs >= remediationDueMs) {
        lists.remediationOverdueEntries.push(entry.obligationId);
      }
    } else if (entry.status === 'waived') {
      const waiverCredible =
        baseCredible &&
        Boolean(entry.waiverRef?.trim()) &&
        entry.waiverApprovedBySeat === 'commander' &&
        Boolean(entry.waiverEvidenceRef?.trim());
      if (waiverCredible) {
        lists.waivedEntries.push(entry.obligationId);
      } else {
        lists.missingWaiverEntries.push(entry.obligationId);
        active = true;
      }
    } else {
      // expired:须真到过期时刻且有证据,未到自报过期矛盾。
      if (expiredByTime && entry.expiryEvidenceRef?.trim() && baseCredible) {
        lists.expiredEntries.push(entry.obligationId);
      } else {
        lists.inconsistentEntries.push(entry.obligationId);
        active = true;
      }
    }

    if (active) {
      const key = `${entry.doorId}:${entry.kind}:${entry.obligorType}`;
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
    lists.identifiedEntries.length === 0 &&
    lists.assessmentOverdueEntries.length === 0 &&
    lists.breachedEntries.length === 0 &&
    lists.remediationOverdueEntries.length === 0 &&
    lists.staleActiveEntries.length === 0 &&
    lists.feePendingEntries.length === 0 &&
    lists.undisclosedEntries.length === 0 &&
    lists.consequenceUnknownEntries.length === 0 &&
    lists.unresolvedConflictEntries.length === 0 &&
    lists.evidenceKindMismatchEntries.length === 0 &&
    lists.reviewOverdueEntries.length === 0 &&
    lists.inconsistentEntries.length === 0 &&
    lists.missingIdentificationEntries.length === 0 &&
    lists.missingPartyEntries.length === 0 &&
    lists.missingTriggerEntries.length === 0 &&
    lists.missingEvidenceStandardEntries.length === 0 &&
    lists.missingDischargeEntries.length === 0 &&
    lists.missingBreachEntries.length === 0 &&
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
    assessmentWindowDays,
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

/** 义务断言:不过抛并点名首件问题与未评估/违约/付费停报数。 */
export function assertLicenseObligationClean(
  obligation: LicenseObligation,
  entries: readonly LicenseObligationEntry[],
  options: LicenseObligationOptions,
): LicenseObligationVerdict {
  const verdict = judgeLicenseObligation(obligation, entries, options);
  if (!verdict.passed) {
    const first =
      verdict.assessmentOverdueEntries[0] ??
      verdict.breachedEntries[0] ??
      verdict.remediationOverdueEntries[0] ??
      verdict.feePendingEntries[0] ??
      verdict.undisclosedEntries[0] ??
      verdict.consequenceUnknownEntries[0] ??
      verdict.unresolvedConflictEntries[0] ??
      verdict.evidenceKindMismatchEntries[0] ??
      verdict.staleActiveEntries[0] ??
      verdict.reviewOverdueEntries[0] ??
      verdict.verifierSeatMismatchEntries[0] ??
      verdict.missingDischargeEntries[0] ??
      verdict.missingBreachEntries[0] ??
      verdict.missingWaiverEntries[0] ??
      verdict.purchaseForbiddenEntries[0] ??
      verdict.inconsistentEntries[0] ??
      verdict.duplicateActiveKeys[0] ??
      'count';
    throw new Error(
      `doors-license-obligation-not-clean:${first}` +
        `:covered=${verdict.coveredDoors}/${verdict.expectedDoors}` +
        `:identified=${verdict.identifiedEntries.length}` +
        `:breached=${verdict.breachedEntries.length}` +
        `:feePending=${verdict.feePendingEntries.length}` +
        `:undisclosed=${verdict.undisclosedEntries.length}` +
        `:purchaseForbidden=${verdict.purchaseForbiddenEntries.length}`,
    );
  }
  return verdict;
}

/**
 * 真发义务通知断言恒抛:本片只判读点名,不代发。通知通道
 * 另账施工,账清≠义务已履行。
 */
export function assertLicenseObligationSendAllowed(
  obligation: LicenseObligation,
  obligationId: string,
): never {
  assertEnabled(obligation);
  throw new Error(`doors-license-obligation-send-disabled:${obligationId}`);
}

/**
 * 购许可/付费断言恒抛:义务认清≠已付。钱保留域 price=null,
 * 付费须掌舵人另账裁定,本片永不执行。
 */
export function assertLicenseObligationPurchaseAllowed(
  obligation: LicenseObligation,
  obligationId: string,
): never {
  assertEnabled(obligation);
  throw new Error(`doors-license-obligation-purchase-disabled:price=null:${obligationId}`);
}
