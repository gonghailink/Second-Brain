// 意义引擎许可治愈口径 · 新功能片(liudi-new-s4w121-1225 · 2026-12-25)
//
// 背景:违约片管违约案从发现到结清的状态,义务/履行片管义务
// 本身;本片只管「治愈」这一段工:整改计划谁批、范围治了多少、
// 里程碑完没完、提交凭什么、谁独立核验、观察期满没满、失败/
// 复发怎么重开。只判读,不真发、不购许可、不碰 D1、不推仓。
// 治愈账清≠义务已履行≠许可已购≠可售卖≠已送达≠闭环≠验收;
// 付费类治愈只许停报止损,本片永不清付费账、不私下赔付,
// price=null,豁免走违约片不冒充治愈。
//
// 口径:
// - 违约十类与义务/违约片同登记,类外抛;严重度四级,级外抛。
//   状态八态 planned/in-progress/submitted/verified/observing/
//   cured/failed/reopened,状态外抛;除 cured 外全是未治愈,
//   恒不通过——计划批了、提交了、核验了、观察中都不算治愈。
// - 计划先批后干:breachId+obligationId+licenseRef+clauseRef+
//   planRef+planApprovedBySeat+planApprovedAt 全齐,缺件列
//   missingPlanEntries;批准席不得是 ownerSeat(自批自干),
//   high/critical 计划批准与核验只许 commander。治愈动作八类
//   attribution-fix/notice-restore/source-disclosure/
//   remove-distribution/replace-content/registration-fix/
//   reporting-fix/audit-evidence,另 other 须指挥官批准引用,
//   fee 类只许 remove-distribution 止损停报,动作外抛。
// - 范围逐数对版:affectedCount>0、0<=remediatedCount<=
//   affectedCount,里程碑 declaredMilestones>0、
//   0<=completedMilestones<=declaredMilestones,越界列
//   inconsistentEntries;submitted 起 remediated 须等于
//   affected、里程碑须全完,没治满自报提交列 inconsistent。
// - 时序只进不退:planApprovedAt<=startedAt<=submittedAt<=
//   verifiedAt<=observationStartedAt<=observationUntilAt,
//   curedAt 不早于 observationUntilAt,任一未来时刻、倒序、
//   dueAt 不晚于 startedAt 列 inconsistentEntries。未治愈
//   过 dueAt 列 cureOverdueEntries,临近(可配默认 3 天)列
//   cureDueSoonEntries 如实报不挡。延期 extensionCount 封顶
//   可配(默认 2),延期须指挥官批准+理由且 dueAt 晚于
//   originalDueAt,缺件列 missingExtensionEntries。
// - 提交须实证:submitted 起须 submittedAt+submissionEvidenceRef
//   +regressionCheckRef(防治好一处坏一处)+distributionStopped
//   为 true(治愈期间不许继续分发问题内容),缺件列
//   missingSubmissionEntries,仍分发列 distributionContinued。
// - 核验独立:verified 起须 verifiedBySeat 等于登记 verifierSeat、
//   verifiedAt+verificationEvidenceRef,owner 自验、代核验列
//   inconsistent;owner/verifier 双齐不得同席,james 非日常席、
//   未知席逐件点名。
// - 观察期满才算治愈:observing/cured 须 observationStartedAt+
//   observationUntilAt,观察时长不短于可配下限(默认 30 天
//   口径起点),太短列 observationTooShortEntries;cured 另须
//   observationUntilAt 已到+observationEvidenceRef+curedAt+
//   cureEvidenceRef,观察未满自报治愈列 inconsistent;
//   recurrenceDetected=true 而状态 cured 列 inconsistent——
//   观察期复发必须重开,不许捂着报治愈。
// - 失败/重开留痕:failed 须 failureCategory 六类
//   (scope-underestimated/evidence-rejected/
//   regression-found/rights-holder-rejected/tooling-gap/
//   deadline-missed)+failureEvidenceRef+nextPlanRef,缺件列
//   missingFailureEntries;reopened 须 reopenedAt+
//   recurrenceEvidenceRef+新 cureDueAt 晚于 reopenedAt。
//   同 breach 重开/失败尝试达阈(可配默认 3)须
//   commanderReviewRef,缺件列 missingCommanderReviewEntries。
// - 当事人双明:obligorType 只认 team/user/downstream,
//   obligeeRef 必填;治愈责任转嫁 user/downstream 须
//   disclosureRef,未披露列 undisclosedEntries。
// - 付费停报:fee 类 amount 恒须 null,paymentExecuted/
//   purchaseExecuted 逐件点名 purchaseForbiddenEntries;fee
//   自报 cured 列 inconsistent+feePendingEntries——付费账
//   本片治不了,只能止损停报等裁定/豁免。sellableClaimed
//   而未 cured 列 sellableUnprovenEntries,price 仍 null。
// - 重复与负荷:同 breach 未治愈重复登记逐键点名
//   duplicateActiveKeys 不双计;责任席未治愈负荷封顶可配
//   (默认 60),超限逐席点名 overloadedOwners。
//   byKind/bySeverity/byOwner/byAction 报数。
// - 覆盖对账:有 cured 且无挡因的门算已覆盖,锚点 208 可
//   注入、差额如实报 doorDelta;空集恒不通过——没有治愈案
//   登记不等于没有违约要治。
// - 私购恒禁、真发恒禁:purchasingEnabled=false、
//   sendingEnabled=false,断言恒抛。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseCureKind =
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
export type LicenseCureSeverity = 'low' | 'medium' | 'high' | 'critical';
export type LicenseCureStatus =
  | 'planned'
  | 'in-progress'
  | 'submitted'
  | 'verified'
  | 'observing'
  | 'cured'
  | 'failed'
  | 'reopened';
export type LicenseCureAction =
  | 'attribution-fix'
  | 'notice-restore'
  | 'source-disclosure'
  | 'remove-distribution'
  | 'replace-content'
  | 'registration-fix'
  | 'reporting-fix'
  | 'audit-evidence'
  | 'other';
export type LicenseCureObligor = 'team' | 'user' | 'downstream';
export type LicenseCureFailureCategory =
  | 'scope-underestimated'
  | 'evidence-rejected'
  | 'regression-found'
  | 'rights-holder-rejected'
  | 'tooling-gap'
  | 'deadline-missed';

const KINDS: readonly string[] = [
  'attribution', 'notice-retention', 'share-alike', 'noncommercial-limit',
  'no-derivatives-limit', 'registration', 'reporting', 'audit-cooperation',
  'source-disclosure', 'fee',
];
const SEVERITIES: readonly string[] = ['low', 'medium', 'high', 'critical'];
const HIGH: readonly string[] = ['high', 'critical'];
const STATUSES: readonly string[] = [
  'planned', 'in-progress', 'submitted', 'verified', 'observing',
  'cured', 'failed', 'reopened',
];
const ACTIONS: readonly string[] = [
  'attribution-fix', 'notice-restore', 'source-disclosure',
  'remove-distribution', 'replace-content', 'registration-fix',
  'reporting-fix', 'audit-evidence', 'other',
];
const OBLIGORS: readonly string[] = ['team', 'user', 'downstream'];
const FAILURE_CATEGORIES: readonly string[] = [
  'scope-underestimated', 'evidence-rejected', 'regression-found',
  'rights-holder-rejected', 'tooling-gap', 'deadline-missed',
];
const SEATS: readonly string[] = [
  'commander', 'liudi', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'james',
];
const DAY_MS = 86_400_000;

export interface LicenseCureEntry {
  cureId: string;
  doorId: string;
  breachId: string;
  obligationId: string;
  kind: LicenseCureKind;
  severity: LicenseCureSeverity;
  status: LicenseCureStatus;
  action: LicenseCureAction;
  licenseRef: string;
  clauseRef: string;
  obligorType: LicenseCureObligor;
  obligeeRef: string;
  disclosureRef?: string;
  planRef: string;
  planApprovedBySeat: string;
  planApprovedAt: string;
  otherActionApprovalRef?: string;
  ownerSeat: string;
  verifierSeat: string;
  affectedCount: number;
  remediatedCount: number;
  declaredMilestones: number;
  completedMilestones: number;
  startedAt?: string;
  originalDueAt: string;
  dueAt: string;
  extensionCount?: number;
  extensionApprovedBySeat?: string;
  extensionReasonRef?: string;
  submittedAt?: string;
  submissionEvidenceRef?: string;
  regressionCheckRef?: string;
  distributionStopped?: boolean;
  verifiedBySeat?: string;
  verifiedAt?: string;
  verificationEvidenceRef?: string;
  observationStartedAt?: string;
  observationUntilAt?: string;
  observationEvidenceRef?: string;
  recurrenceDetected?: boolean;
  curedAt?: string;
  cureEvidenceRef?: string;
  failureCategory?: LicenseCureFailureCategory;
  failureEvidenceRef?: string;
  nextPlanRef?: string;
  reopenedAt?: string;
  recurrenceEvidenceRef?: string;
  commanderReviewRef?: string;
  sellableClaimed?: boolean;
  amount?: number | null;
  paymentExecuted?: boolean;
  purchaseExecuted?: boolean;
}

export interface LicenseCureOptions {
  now: string;
  cureDueSoonDays?: number;
  minObservationDays?: number;
  maxExtensions?: number;
  repeatThreshold?: number;
  maxOpenPerOwner?: number;
  expectedDoors?: number;
}

export interface LicenseCureVerdict {
  passed: boolean;
  entries: number;
  coveredDoors: number;
  expectedDoors: number;
  doorDelta: number;
  now: string;
  cureDueSoonDays: number;
  minObservationDays: number;
  maxExtensions: number;
  repeatThreshold: number;
  maxOpenPerOwner: number;
  plannedEntries: string[];
  inProgressEntries: string[];
  submittedEntries: string[];
  verifiedEntries: string[];
  observingEntries: string[];
  curedEntries: string[];
  failedEntries: string[];
  reopenedEntries: string[];
  openEntries: string[];
  cureOverdueEntries: string[];
  cureDueSoonEntries: string[];
  observationTooShortEntries: string[];
  distributionContinuedEntries: string[];
  feePendingEntries: string[];
  sellableUnprovenEntries: string[];
  inconsistentEntries: string[];
  missingPlanEntries: string[];
  missingPartyEntries: string[];
  undisclosedEntries: string[];
  missingSubmissionEntries: string[];
  missingVerificationEntries: string[];
  missingObservationEntries: string[];
  missingFailureEntries: string[];
  missingExtensionEntries: string[];
  missingCommanderReviewEntries: string[];
  approverSeatMismatchEntries: string[];
  jamesRoutineEntries: string[];
  unknownSeatEntries: string[];
  duplicateActiveKeys: string[];
  overloadedOwners: string[];
  byKind: Record<string, number>;
  bySeverity: Record<string, number>;
  byOwner: Record<string, number>;
  byAction: Record<string, number>;
  purchaseForbiddenEntries: string[];
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseCure {
  enabled: boolean;
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const LICENSE_CURE_SNAPSHOT = {
  at: '2026-12-25T17:49:45+08:00',
  overviewDoors: 208,
  defaultCureDueSoonDays: 3,
  defaultMinObservationDays: 30,
  defaultMaxExtensions: 2,
  defaultRepeatThreshold: 3,
  defaultMaxOpenPerOwner: 60,
  sendingEnabled: false,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseCure(enabled = false): LicenseCure {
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

function assertEnabled(cure: LicenseCure): void {
  if (!cure.enabled) throw new Error('doors-license-cure-disabled');
}

function parseRequired(value: string, id: string, field: string): number {
  const ms = Date.parse(value ?? '');
  if (!value?.trim() || Number.isNaN(ms)) {
    throw new Error(`doors-license-cure-bad-${field}:${id}:${String(value)}`);
  }
  return ms;
}

function parseOptional(value: string | undefined, id: string, field: string): number | null {
  if (!value?.trim()) return null;
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) throw new Error(`doors-license-cure-bad-${field}:${id}:${value}`);
  return ms;
}

export function judgeLicenseCure(
  cure: LicenseCure,
  entries: readonly LicenseCureEntry[],
  options: LicenseCureOptions,
): LicenseCureVerdict {
  assertEnabled(cure);
  const nowMs = Date.parse(options.now ?? '');
  if (!options.now?.trim() || Number.isNaN(nowMs)) {
    throw new Error(`doors-license-cure-bad-now:${String(options.now)}`);
  }
  const cureDueSoonDays = options.cureDueSoonDays ?? LICENSE_CURE_SNAPSHOT.defaultCureDueSoonDays;
  const minObservationDays = options.minObservationDays ?? LICENSE_CURE_SNAPSHOT.defaultMinObservationDays;
  const maxExtensions = options.maxExtensions ?? LICENSE_CURE_SNAPSHOT.defaultMaxExtensions;
  const repeatThreshold = options.repeatThreshold ?? LICENSE_CURE_SNAPSHOT.defaultRepeatThreshold;
  const maxOpenPerOwner = options.maxOpenPerOwner ?? LICENSE_CURE_SNAPSHOT.defaultMaxOpenPerOwner;
  const expectedDoors = options.expectedDoors ?? LICENSE_CURE_SNAPSHOT.overviewDoors;
  for (const [name, value] of [
    ['cure-due-soon-days', cureDueSoonDays],
    ['min-observation-days', minObservationDays],
    ['max-extensions', maxExtensions],
    ['max-open-per-owner', maxOpenPerOwner],
    ['expected-doors', expectedDoors],
  ] as const) {
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`doors-license-cure-bad-${name}:${value}`);
    }
  }
  if (!Number.isInteger(repeatThreshold) || repeatThreshold < 2) {
    throw new Error(`doors-license-cure-bad-repeat-threshold:${repeatThreshold}`);
  }

  const seen = new Set<string>();
  const lists = {
    plannedEntries: [] as string[],
    inProgressEntries: [] as string[],
    submittedEntries: [] as string[],
    verifiedEntries: [] as string[],
    observingEntries: [] as string[],
    curedEntries: [] as string[],
    failedEntries: [] as string[],
    reopenedEntries: [] as string[],
    openEntries: [] as string[],
    cureOverdueEntries: [] as string[],
    cureDueSoonEntries: [] as string[],
    observationTooShortEntries: [] as string[],
    distributionContinuedEntries: [] as string[],
    feePendingEntries: [] as string[],
    sellableUnprovenEntries: [] as string[],
    inconsistentEntries: [] as string[],
    missingPlanEntries: [] as string[],
    missingPartyEntries: [] as string[],
    undisclosedEntries: [] as string[],
    missingSubmissionEntries: [] as string[],
    missingVerificationEntries: [] as string[],
    missingObservationEntries: [] as string[],
    missingFailureEntries: [] as string[],
    missingExtensionEntries: [] as string[],
    missingCommanderReviewEntries: [] as string[],
    approverSeatMismatchEntries: [] as string[],
    jamesRoutineEntries: [] as string[],
    unknownSeatEntries: [] as string[],
    purchaseForbiddenEntries: [] as string[],
  };
  const blocked = new Set<string>();
  const activeKeys = new Map<string, number>();
  const attemptsByBreach = new Map<string, string[]>();
  const covered = new Set<string>();
  const byKind: Record<string, number> = {};
  const bySeverity: Record<string, number> = {};
  const byOwner: Record<string, number> = {};
  const byAction: Record<string, number> = {};
  const flag = (list: string[], id: string): void => {
    if (!list.includes(id)) list.push(id);
    blocked.add(id);
  };

  for (const entry of entries) {
    if (!entry.cureId?.trim()) throw new Error('doors-license-cure-empty-id');
    if (seen.has(entry.cureId)) throw new Error(`doors-license-cure-duplicate-id:${entry.cureId}`);
    seen.add(entry.cureId);
    if (!entry.doorId?.trim()) throw new Error(`doors-license-cure-empty-door:${entry.cureId}`);
    for (const [field, value, allowed] of [
      ['kind', entry.kind, KINDS],
      ['severity', entry.severity, SEVERITIES],
      ['status', entry.status, STATUSES],
      ['action', entry.action, ACTIONS],
      ['obligor-type', entry.obligorType, OBLIGORS],
    ] as const) {
      if (!allowed.includes(value)) {
        throw new Error(`doors-license-cure-bad-${field}:${entry.cureId}:${String(value)}`);
      }
    }
    if (entry.failureCategory !== undefined && !FAILURE_CATEGORIES.includes(entry.failureCategory)) {
      throw new Error(`doors-license-cure-bad-failure-category:${entry.cureId}:${entry.failureCategory}`);
    }
    for (const [field, value] of [
      ['affected-count', entry.affectedCount],
      ['remediated-count', entry.remediatedCount],
      ['declared-milestones', entry.declaredMilestones],
      ['completed-milestones', entry.completedMilestones],
      ['extension-count', entry.extensionCount ?? 0],
    ] as const) {
      if (!Number.isInteger(value) || value < 0) {
        throw new Error(`doors-license-cure-bad-${field}:${entry.cureId}:${String(value)}`);
      }
    }
    for (const [field, value] of [
      ['distribution-stopped', entry.distributionStopped],
      ['recurrence-detected', entry.recurrenceDetected],
      ['sellable-claimed', entry.sellableClaimed],
      ['payment-executed', entry.paymentExecuted],
      ['purchase-executed', entry.purchaseExecuted],
    ] as const) {
      if (value !== undefined && typeof value !== 'boolean') {
        throw new Error(`doors-license-cure-bad-${field}:${entry.cureId}:${String(value)}`);
      }
    }
    if (entry.amount !== undefined && entry.amount !== null &&
        (typeof entry.amount !== 'number' || Number.isNaN(entry.amount))) {
      throw new Error(`doors-license-cure-bad-amount:${entry.cureId}:${String(entry.amount)}`);
    }
    if (entry.purchaseExecuted || entry.paymentExecuted) {
      flag(lists.purchaseForbiddenEntries, entry.cureId);
    }

    const planApprovedMs = parseRequired(entry.planApprovedAt, entry.cureId, 'plan-approved-at');
    const originalDueMs = parseRequired(entry.originalDueAt, entry.cureId, 'original-due-at');
    const dueMs = parseRequired(entry.dueAt, entry.cureId, 'due-at');
    const startedMs = parseOptional(entry.startedAt, entry.cureId, 'started-at');
    const submittedMs = parseOptional(entry.submittedAt, entry.cureId, 'submitted-at');
    const verifiedMs = parseOptional(entry.verifiedAt, entry.cureId, 'verified-at');
    const observationStartMs = parseOptional(entry.observationStartedAt, entry.cureId, 'observation-started-at');
    const observationUntilMs = parseOptional(entry.observationUntilAt, entry.cureId, 'observation-until-at');
    const curedMs = parseOptional(entry.curedAt, entry.cureId, 'cured-at');
    const reopenedMs = parseOptional(entry.reopenedAt, entry.cureId, 'reopened-at');

    byKind[entry.kind] = (byKind[entry.kind] ?? 0) + 1;
    bySeverity[entry.severity] = (bySeverity[entry.severity] ?? 0) + 1;
    byAction[entry.action] = (byAction[entry.action] ?? 0) + 1;
    const isOpen = entry.status !== 'cured';
    if (isOpen) {
      lists.openEntries.push(entry.cureId);
      blocked.add(entry.cureId);
      byOwner[entry.ownerSeat] = (byOwner[entry.ownerSeat] ?? 0) + 1;
      activeKeys.set(entry.breachId, (activeKeys.get(entry.breachId) ?? 0) + 1);
    }
    attemptsByBreach.set(entry.breachId, [...(attemptsByBreach.get(entry.breachId) ?? []), entry.cureId]);
    ({
      planned: lists.plannedEntries,
      'in-progress': lists.inProgressEntries,
      submitted: lists.submittedEntries,
      verified: lists.verifiedEntries,
      observing: lists.observingEntries,
      cured: lists.curedEntries,
      failed: lists.failedEntries,
      reopened: lists.reopenedEntries,
    })[entry.status].push(entry.cureId);

    if (!entry.breachId?.trim() || !entry.obligationId?.trim() ||
        !entry.licenseRef?.trim() || !entry.clauseRef?.trim() ||
        !entry.planRef?.trim() || !entry.planApprovedBySeat?.trim()) {
      flag(lists.missingPlanEntries, entry.cureId);
    }
    if (entry.planApprovedBySeat && entry.planApprovedBySeat === entry.ownerSeat) {
      flag(lists.inconsistentEntries, entry.cureId);
    }
    if (HIGH.includes(entry.severity) &&
        (entry.planApprovedBySeat !== 'commander' || entry.verifierSeat !== 'commander')) {
      flag(lists.approverSeatMismatchEntries, entry.cureId);
    }
    if (entry.action === 'other' && !entry.otherActionApprovalRef?.trim()) {
      flag(lists.missingPlanEntries, entry.cureId);
    }
    if (entry.kind === 'fee' && entry.action !== 'remove-distribution') {
      flag(lists.inconsistentEntries, entry.cureId);
    }
    if (!entry.obligeeRef?.trim()) flag(lists.missingPartyEntries, entry.cureId);
    if (entry.obligorType !== 'team' && !entry.disclosureRef?.trim()) {
      flag(lists.undisclosedEntries, entry.cureId);
    }

    const seats = [entry.ownerSeat, entry.verifierSeat, entry.planApprovedBySeat];
    if (!entry.ownerSeat?.trim() || !entry.verifierSeat?.trim()) {
      flag(lists.missingPlanEntries, entry.cureId);
    }
    if (entry.ownerSeat && entry.ownerSeat === entry.verifierSeat) {
      flag(lists.inconsistentEntries, entry.cureId);
    }
    if (seats.includes('james')) flag(lists.jamesRoutineEntries, entry.cureId);
    if (seats.some((seat) => seat?.trim() && !SEATS.includes(seat))) {
      flag(lists.unknownSeatEntries, entry.cureId);
    }

    if (entry.affectedCount <= 0 || entry.remediatedCount > entry.affectedCount ||
        entry.declaredMilestones <= 0 || entry.completedMilestones > entry.declaredMilestones) {
      flag(lists.inconsistentEntries, entry.cureId);
    }
    const submittedOrLater = ['submitted', 'verified', 'observing', 'cured'].includes(entry.status);
    if (submittedOrLater &&
        (entry.remediatedCount !== entry.affectedCount ||
         entry.completedMilestones !== entry.declaredMilestones)) {
      flag(lists.inconsistentEntries, entry.cureId);
    }

    const chain: Array<number | null> = [
      planApprovedMs, startedMs, submittedMs, verifiedMs, observationStartMs, observationUntilMs,
    ];
    for (let i = 1; i < chain.length; i += 1) {
      const prev = chain[i - 1];
      const cur = chain[i];
      if (prev !== null && cur !== null && cur < prev) flag(lists.inconsistentEntries, entry.cureId);
    }
    for (const ms of [planApprovedMs, startedMs, submittedMs, verifiedMs, observationStartMs, curedMs, reopenedMs]) {
      if (ms !== null && ms > nowMs) flag(lists.inconsistentEntries, entry.cureId);
    }
    if (startedMs !== null && dueMs <= startedMs) flag(lists.inconsistentEntries, entry.cureId);
    if (entry.status !== 'planned' && startedMs === null) {
      flag(lists.missingPlanEntries, entry.cureId);
    }
    if (entry.status === 'planned' && (submittedMs !== null || curedMs !== null)) {
      flag(lists.inconsistentEntries, entry.cureId);
    }

    const extensions = entry.extensionCount ?? 0;
    if (extensions > maxExtensions) flag(lists.missingExtensionEntries, entry.cureId);
    if (extensions > 0 &&
        (entry.extensionApprovedBySeat !== 'commander' ||
         !entry.extensionReasonRef?.trim() || dueMs <= originalDueMs)) {
      flag(lists.missingExtensionEntries, entry.cureId);
    }
    if (extensions === 0 && dueMs !== originalDueMs) flag(lists.inconsistentEntries, entry.cureId);

    if (isOpen) {
      if (nowMs > dueMs) flag(lists.cureOverdueEntries, entry.cureId);
      else if (dueMs - nowMs <= cureDueSoonDays * DAY_MS) lists.cureDueSoonEntries.push(entry.cureId);
    }

    if (submittedOrLater) {
      if (submittedMs === null || !entry.submissionEvidenceRef?.trim() ||
          !entry.regressionCheckRef?.trim() || entry.distributionStopped !== true) {
        flag(lists.missingSubmissionEntries, entry.cureId);
      }
      if (entry.distributionStopped === false) {
        flag(lists.distributionContinuedEntries, entry.cureId);
      }
    }

    const verifiedOrLater = ['verified', 'observing', 'cured'].includes(entry.status);
    if (verifiedOrLater) {
      if (!entry.verifiedBySeat?.trim() || verifiedMs === null ||
          !entry.verificationEvidenceRef?.trim()) {
        flag(lists.missingVerificationEntries, entry.cureId);
      }
      if (entry.verifiedBySeat && entry.verifiedBySeat !== entry.verifierSeat) {
        flag(lists.inconsistentEntries, entry.cureId);
      }
    }

    if (entry.status === 'observing' || entry.status === 'cured') {
      if (observationStartMs === null || observationUntilMs === null) {
        flag(lists.missingObservationEntries, entry.cureId);
      } else if (observationUntilMs - observationStartMs < minObservationDays * DAY_MS) {
        flag(lists.observationTooShortEntries, entry.cureId);
      }
    }

    if (entry.status === 'cured') {
      if (curedMs === null || !entry.cureEvidenceRef?.trim() ||
          !entry.observationEvidenceRef?.trim()) {
        flag(lists.missingObservationEntries, entry.cureId);
      }
      if (observationUntilMs !== null && (observationUntilMs > nowMs ||
          (curedMs !== null && curedMs < observationUntilMs))) {
        flag(lists.inconsistentEntries, entry.cureId);
      }
      if (entry.recurrenceDetected) flag(lists.inconsistentEntries, entry.cureId);
    }

    if (entry.status === 'failed') {
      if (!entry.failureCategory || !entry.failureEvidenceRef?.trim() ||
          !entry.nextPlanRef?.trim()) {
        flag(lists.missingFailureEntries, entry.cureId);
      }
      if (curedMs !== null) flag(lists.inconsistentEntries, entry.cureId);
    }

    if (entry.status === 'reopened') {
      if (reopenedMs === null || !entry.recurrenceEvidenceRef?.trim()) {
        flag(lists.missingFailureEntries, entry.cureId);
      }
      if (reopenedMs !== null && dueMs <= reopenedMs) {
        flag(lists.inconsistentEntries, entry.cureId);
      }
    }

    if (entry.kind === 'fee') {
      if (entry.amount !== undefined && entry.amount !== null) {
        flag(lists.inconsistentEntries, entry.cureId);
      }
      flag(lists.feePendingEntries, entry.cureId);
      if (entry.status === 'cured') flag(lists.inconsistentEntries, entry.cureId);
    }
    if (entry.sellableClaimed && entry.status !== 'cured') {
      flag(lists.sellableUnprovenEntries, entry.cureId);
    }
  }

  for (const ids of attemptsByBreach.values()) {
    if (ids.length >= repeatThreshold) {
      for (const id of ids) {
        const entry = entries.find((candidate) => candidate.cureId === id);
        if (!entry?.commanderReviewRef?.trim()) {
          flag(lists.missingCommanderReviewEntries, id);
        }
      }
    }
  }
  const duplicateActiveKeys = [...activeKeys.entries()]
    .filter(([, count]) => count > 1).map(([key]) => key);
  if (duplicateActiveKeys.length > 0) {
    for (const entry of entries) {
      if (entry.status !== 'cured' && duplicateActiveKeys.includes(entry.breachId)) {
        blocked.add(entry.cureId);
      }
    }
  }
  const overloadedOwners = Object.entries(byOwner)
    .filter(([, count]) => count > maxOpenPerOwner).map(([owner]) => owner);
  if (overloadedOwners.length > 0) {
    for (const entry of entries) {
      if (entry.status !== 'cured' && overloadedOwners.includes(entry.ownerSeat)) {
        blocked.add(entry.cureId);
      }
    }
  }

  for (const entry of entries) {
    if (entry.status === 'cured' && !blocked.has(entry.cureId)) covered.add(entry.doorId);
  }
  const coveredDoors = covered.size;
  const passed = entries.length > 0 && blocked.size === 0 &&
    coveredDoors >= expectedDoors && duplicateActiveKeys.length === 0 &&
    overloadedOwners.length === 0;

  return {
    passed,
    entries: entries.length,
    coveredDoors,
    expectedDoors,
    doorDelta: coveredDoors - expectedDoors,
    now: options.now,
    cureDueSoonDays,
    minObservationDays,
    maxExtensions,
    repeatThreshold,
    maxOpenPerOwner,
    ...lists,
    duplicateActiveKeys,
    overloadedOwners,
    byKind,
    bySeverity,
    byOwner,
    byAction,
    sendingEnabled: false,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertLicenseCureClean(
  cure: LicenseCure,
  entries: readonly LicenseCureEntry[],
  options: LicenseCureOptions,
): LicenseCureVerdict {
  const verdict = judgeLicenseCure(cure, entries, options);
  if (!verdict.passed) {
    throw new Error(
      `doors-license-cure-not-clean:open=${verdict.openEntries.length}:covered=${verdict.coveredDoors}/${verdict.expectedDoors}`,
    );
  }
  return verdict;
}

export function assertLicenseCureSendAllowed(cure: LicenseCure, cureId: string): never {
  assertEnabled(cure);
  throw new Error(`doors-license-cure-send-disabled:${cureId}`);
}

export function assertLicenseCurePurchaseAllowed(cure: LicenseCure, cureId: string): never {
  assertEnabled(cure);
  throw new Error(`doors-license-cure-purchase-disabled:price=null:${cureId}`);
}
