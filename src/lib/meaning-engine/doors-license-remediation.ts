// 意义引擎许可整改口径 · 新功能片(liudi-new-s4w122-1225 · 2026-12-25)
//
// 背景:违约片管违约案从发现到结清,治愈片管单个违约的治愈工;
// 本片管「整改」本身——根因查没查清、纠正动作与预防动作是否
// 双齐(CAPA)、范围与任务逐数对版、实施后有效性有没有实测、
// 谁独立核验、凭什么关闭。只判读,不真发、不购许可、不碰 D1、
// 不推仓。整改关闭≠义务已履行≠许可已购≠可售卖≠已送达≠
// 闭环≠验收;付费类整改只许停报止损,本片永不清付费账、
// 不私下赔付,price=null,豁免走违约片不冒充整改关闭。
//
// 口径:
// - 违约十类与义务/违约/治愈片同登记,类外抛;严重度四级,
//   级外抛。状态八态 drafted/approved/in-progress/blocked/
//   implemented/effectiveness-check/closed/cancelled,状态外抛;
//   除 closed 外全是未关闭恒不通过——方案批了、实施完了、
//   有效性核查中都不算整改关闭;cancelled 须指挥官批准+理由,
//   取消不算覆盖、不冒充关闭。
// - 根因先行:rootCauseCategory 七类(process-gap/tooling-gap/
//   training-gap/contract-misread/source-change/oversight/
//   unknown)类外抛,unknown 恒不通过——根因没查清不许报整改;
//   rootCauseEvidenceRef+licenseRef+clauseRef 全齐,缺件列
//   missingRootCauseEntries。high/critical 根因核验只许 commander。
// - 纠正+预防双动作:correctiveActionRef(治已发生的)+
//   preventiveActionRef(防再发生的)双齐,缺一列
//   missingActionEntries——只纠正不预防等于等复发;high/
//   critical 另须 containmentActionRef 止损先行。fee 类纠正
//   动作只许 remove-distribution 止损停报。
// - 方案先批后干:planRef+planApprovedBySeat+planApprovedAt
//   全齐,批准席不得是 ownerSeat(自批自干),high/critical
//   方案批准与关闭核验只许 commander。owner/verifier 双齐
//   不得同席,james 非日常席、未知席逐件点名。
// - 范围与任务逐数对版:affectedDoors>0、0<=remediatedDoors
//   <=affectedDoors,declaredTasks>0、0<=completedTasks<=
//   declaredTasks,越界列 inconsistentEntries;implemented 起
//   remediatedDoors 须等于 affectedDoors、任务须全完,没做满
//   自报实施列 inconsistent。
// - 时序只进不退:planApprovedAt<=startedAt<=implementedAt<=
//   effectivenessStartedAt<=effectivenessUntilAt,closedAt 不早于
//   effectivenessUntilAt,任一未来时刻、倒序、dueAt 不晚于
//   startedAt 列 inconsistent。未关闭过 dueAt 列 overdueEntries,
//   临近(可配默认 3 天)列 dueSoonEntries 如实报不挡。延期
//   extensionCount 封顶可配(默认 2),延期须指挥官批准+理由且
//   dueAt 晚于 originalDueAt,缺件列 missingExtensionEntries。
// - 实施须实证:implemented 起须 implementedAt+
//   implementationEvidenceRef+regressionCheckRef(防整改一处
//   坏一处)+distributionStopped 为 true,缺件列
//   missingImplementationEntries,仍分发列
//   distributionContinuedEntries。
// - 有效性实测才许关闭:effectiveness-check/closed 须
//   effectivenessMetricRef+baselineValue+targetValue+
//   observedValue+direction(lower-is-better/higher-is-better,
//   方向外抛),observed 未达 target 列
//   effectivenessNotMetEntries——感觉好了不算,数到了才算;
//   baseline 与 target 同值(无改善目标)列 inconsistent。
//   有效性观察时长不短于可配下限(默认 30 天口径起点),
//   太短列 effectivenessTooShortEntries。closed 另须
//   effectivenessUntilAt 已到+effectivenessEvidenceRef+
//   closedAt+closureEvidenceRef,观察未满自报关闭、
//   recurrenceDetected=true 而状态 closed 均列 inconsistent——
//   观察期复发必须重开整改,不许捂着关闭。
// - 关闭核验独立:closed 须 verifiedBySeat 等于登记
//   verifierSeat+verifiedAt+verificationEvidenceRef,owner 自验、
//   代核验列 inconsistent/missingVerificationEntries。
// - 受阻留痕:blocked 须 blockerCategory 六类(waiting-rights-
//   holder/waiting-legal/waiting-tooling/waiting-source/
//   resource-gap/dependency)+blockerEvidenceRef+
//   escalationRef,缺件列 missingBlockerEntries;受阻超可配
//   上限(默认 14 天)列 blockedTooLongEntries 恒挡,受阻不
//   等于停摆免责。blockedSinceAt 必填且不晚于 now。
// - 当事人双明:obligorType 只认 team/user/downstream,
//   obligeeRef 必填;整改责任转嫁 user/downstream 须
//   disclosureRef,未披露列 undisclosedEntries。
// - 付费停报:fee 类 amount 恒须 null,paymentExecuted/
//   purchaseExecuted 逐件点名 purchaseForbiddenEntries;fee
//   自报 closed 列 inconsistent+feePendingEntries——付费账
//   本片整改不了,只能止损停报等裁定/豁免。sellableClaimed
//   而未 closed 列 sellableUnprovenEntries,price 仍 null。
// - 重复与负荷:同 breach 未关闭重复登记逐键点名
//   duplicateActiveKeys 不双计;责任席未关闭负荷封顶可配
//   (默认 60),超限逐席点名 overloadedOwners。
//   byKind/bySeverity/byOwner/byStatus 报数。
// - 覆盖对账:有 closed 且无挡因的门算已覆盖,锚点 208 可
//   注入、差额如实报 doorDelta;空集恒不通过——没有整改案
//   登记不等于没有问题要整改。
// - 私购恒禁、真发恒禁:purchasingEnabled=false、
//   sendingEnabled=false,断言恒抛。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseRemediationKind =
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
export type LicenseRemediationSeverity = 'low' | 'medium' | 'high' | 'critical';
export type LicenseRemediationStatus =
  | 'drafted'
  | 'approved'
  | 'in-progress'
  | 'blocked'
  | 'implemented'
  | 'effectiveness-check'
  | 'closed'
  | 'cancelled';
export type LicenseRemediationRootCause =
  | 'process-gap'
  | 'tooling-gap'
  | 'training-gap'
  | 'contract-misread'
  | 'source-change'
  | 'oversight'
  | 'unknown';
export type LicenseRemediationBlocker =
  | 'waiting-rights-holder'
  | 'waiting-legal'
  | 'waiting-tooling'
  | 'waiting-source'
  | 'resource-gap'
  | 'dependency';
export type LicenseRemediationDirection = 'lower-is-better' | 'higher-is-better';
export type LicenseRemediationObligor = 'team' | 'user' | 'downstream';

const KINDS: readonly string[] = [
  'attribution', 'notice-retention', 'share-alike', 'noncommercial-limit',
  'no-derivatives-limit', 'registration', 'reporting', 'audit-cooperation',
  'source-disclosure', 'fee',
];
const SEVERITIES: readonly string[] = ['low', 'medium', 'high', 'critical'];
const HIGH: readonly string[] = ['high', 'critical'];
const STATUSES: readonly string[] = [
  'drafted', 'approved', 'in-progress', 'blocked', 'implemented',
  'effectiveness-check', 'closed', 'cancelled',
];
const ROOT_CAUSES: readonly string[] = [
  'process-gap', 'tooling-gap', 'training-gap', 'contract-misread',
  'source-change', 'oversight', 'unknown',
];
const BLOCKERS: readonly string[] = [
  'waiting-rights-holder', 'waiting-legal', 'waiting-tooling',
  'waiting-source', 'resource-gap', 'dependency',
];
const DIRECTIONS: readonly string[] = ['lower-is-better', 'higher-is-better'];
const OBLIGORS: readonly string[] = ['team', 'user', 'downstream'];
const SEATS: readonly string[] = [
  'commander', 'liudi', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'james',
];
const DAY_MS = 86_400_000;

export interface LicenseRemediationEntry {
  remediationId: string;
  doorId: string;
  breachId: string;
  obligationId: string;
  kind: LicenseRemediationKind;
  severity: LicenseRemediationSeverity;
  status: LicenseRemediationStatus;
  licenseRef: string;
  clauseRef: string;
  obligorType: LicenseRemediationObligor;
  obligeeRef: string;
  disclosureRef?: string;
  rootCauseCategory: LicenseRemediationRootCause;
  rootCauseEvidenceRef: string;
  rootCauseVerifiedBySeat: string;
  containmentActionRef?: string;
  correctiveActionRef: string;
  preventiveActionRef: string;
  planRef: string;
  planApprovedBySeat: string;
  planApprovedAt: string;
  ownerSeat: string;
  verifierSeat: string;
  affectedDoors: number;
  remediatedDoors: number;
  declaredTasks: number;
  completedTasks: number;
  startedAt?: string;
  originalDueAt: string;
  dueAt: string;
  extensionCount?: number;
  extensionApprovedBySeat?: string;
  extensionReasonRef?: string;
  blockedSinceAt?: string;
  blockerCategory?: LicenseRemediationBlocker;
  blockerEvidenceRef?: string;
  escalationRef?: string;
  implementedAt?: string;
  implementationEvidenceRef?: string;
  regressionCheckRef?: string;
  distributionStopped?: boolean;
  effectivenessMetricRef?: string;
  effectivenessDirection?: LicenseRemediationDirection;
  baselineValue?: number;
  targetValue?: number;
  observedValue?: number;
  effectivenessStartedAt?: string;
  effectivenessUntilAt?: string;
  effectivenessEvidenceRef?: string;
  recurrenceDetected?: boolean;
  verifiedBySeat?: string;
  verifiedAt?: string;
  verificationEvidenceRef?: string;
  closedAt?: string;
  closureEvidenceRef?: string;
  cancelledAt?: string;
  cancelApprovedBySeat?: string;
  cancelReasonRef?: string;
  sellableClaimed?: boolean;
  amount?: number | null;
  paymentExecuted?: boolean;
  purchaseExecuted?: boolean;
}

export interface LicenseRemediationOptions {
  now: string;
  dueSoonDays?: number;
  minEffectivenessDays?: number;
  maxExtensions?: number;
  maxBlockedDays?: number;
  maxOpenPerOwner?: number;
  expectedDoors?: number;
}

export interface LicenseRemediationVerdict {
  passed: boolean;
  entries: number;
  coveredDoors: number;
  expectedDoors: number;
  doorDelta: number;
  now: string;
  dueSoonDays: number;
  minEffectivenessDays: number;
  maxExtensions: number;
  maxBlockedDays: number;
  maxOpenPerOwner: number;
  draftedEntries: string[];
  approvedEntries: string[];
  inProgressEntries: string[];
  blockedEntries: string[];
  implementedEntries: string[];
  effectivenessCheckEntries: string[];
  closedEntries: string[];
  cancelledEntries: string[];
  openEntries: string[];
  overdueEntries: string[];
  dueSoonEntries: string[];
  blockedTooLongEntries: string[];
  effectivenessTooShortEntries: string[];
  effectivenessNotMetEntries: string[];
  rootCauseUnknownEntries: string[];
  distributionContinuedEntries: string[];
  feePendingEntries: string[];
  sellableUnprovenEntries: string[];
  inconsistentEntries: string[];
  missingRootCauseEntries: string[];
  missingActionEntries: string[];
  missingPlanEntries: string[];
  missingPartyEntries: string[];
  undisclosedEntries: string[];
  missingBlockerEntries: string[];
  missingImplementationEntries: string[];
  missingEffectivenessEntries: string[];
  missingVerificationEntries: string[];
  missingExtensionEntries: string[];
  missingCancelEntries: string[];
  approverSeatMismatchEntries: string[];
  jamesRoutineEntries: string[];
  unknownSeatEntries: string[];
  duplicateActiveKeys: string[];
  overloadedOwners: string[];
  byKind: Record<string, number>;
  bySeverity: Record<string, number>;
  byOwner: Record<string, number>;
  byStatus: Record<string, number>;
  purchaseForbiddenEntries: string[];
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseRemediation {
  enabled: boolean;
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const LICENSE_REMEDIATION_SNAPSHOT = {
  at: '2026-12-25T17:52:30+08:00',
  overviewDoors: 208,
  defaultDueSoonDays: 3,
  defaultMinEffectivenessDays: 30,
  defaultMaxExtensions: 2,
  defaultMaxBlockedDays: 14,
  defaultMaxOpenPerOwner: 60,
  sendingEnabled: false,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseRemediation(enabled = false): LicenseRemediation {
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

function assertEnabled(remediation: LicenseRemediation): void {
  if (!remediation.enabled) throw new Error('doors-license-remediation-disabled');
}

function parseRequired(value: string, id: string, field: string): number {
  const ms = Date.parse(value ?? '');
  if (!value?.trim() || Number.isNaN(ms)) {
    throw new Error(`doors-license-remediation-bad-${field}:${id}:${String(value)}`);
  }
  return ms;
}

function parseOptional(value: string | undefined, id: string, field: string): number | null {
  if (!value?.trim()) return null;
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) throw new Error(`doors-license-remediation-bad-${field}:${id}:${value}`);
  return ms;
}

export function judgeLicenseRemediation(
  remediation: LicenseRemediation,
  entries: readonly LicenseRemediationEntry[],
  options: LicenseRemediationOptions,
): LicenseRemediationVerdict {
  assertEnabled(remediation);
  const nowMs = Date.parse(options.now ?? '');
  if (!options.now?.trim() || Number.isNaN(nowMs)) {
    throw new Error(`doors-license-remediation-bad-now:${String(options.now)}`);
  }
  const dueSoonDays = options.dueSoonDays ?? LICENSE_REMEDIATION_SNAPSHOT.defaultDueSoonDays;
  const minEffectivenessDays =
    options.minEffectivenessDays ?? LICENSE_REMEDIATION_SNAPSHOT.defaultMinEffectivenessDays;
  const maxExtensions = options.maxExtensions ?? LICENSE_REMEDIATION_SNAPSHOT.defaultMaxExtensions;
  const maxBlockedDays = options.maxBlockedDays ?? LICENSE_REMEDIATION_SNAPSHOT.defaultMaxBlockedDays;
  const maxOpenPerOwner =
    options.maxOpenPerOwner ?? LICENSE_REMEDIATION_SNAPSHOT.defaultMaxOpenPerOwner;
  const expectedDoors = options.expectedDoors ?? LICENSE_REMEDIATION_SNAPSHOT.overviewDoors;
  for (const [name, value] of [
    ['due-soon-days', dueSoonDays],
    ['min-effectiveness-days', minEffectivenessDays],
    ['max-extensions', maxExtensions],
    ['max-blocked-days', maxBlockedDays],
    ['max-open-per-owner', maxOpenPerOwner],
    ['expected-doors', expectedDoors],
  ] as const) {
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`doors-license-remediation-bad-${name}:${value}`);
    }
  }

  const seen = new Set<string>();
  const lists = {
    draftedEntries: [] as string[],
    approvedEntries: [] as string[],
    inProgressEntries: [] as string[],
    blockedEntries: [] as string[],
    implementedEntries: [] as string[],
    effectivenessCheckEntries: [] as string[],
    closedEntries: [] as string[],
    cancelledEntries: [] as string[],
    openEntries: [] as string[],
    overdueEntries: [] as string[],
    dueSoonEntries: [] as string[],
    blockedTooLongEntries: [] as string[],
    effectivenessTooShortEntries: [] as string[],
    effectivenessNotMetEntries: [] as string[],
    rootCauseUnknownEntries: [] as string[],
    distributionContinuedEntries: [] as string[],
    feePendingEntries: [] as string[],
    sellableUnprovenEntries: [] as string[],
    inconsistentEntries: [] as string[],
    missingRootCauseEntries: [] as string[],
    missingActionEntries: [] as string[],
    missingPlanEntries: [] as string[],
    missingPartyEntries: [] as string[],
    undisclosedEntries: [] as string[],
    missingBlockerEntries: [] as string[],
    missingImplementationEntries: [] as string[],
    missingEffectivenessEntries: [] as string[],
    missingVerificationEntries: [] as string[],
    missingExtensionEntries: [] as string[],
    missingCancelEntries: [] as string[],
    approverSeatMismatchEntries: [] as string[],
    jamesRoutineEntries: [] as string[],
    unknownSeatEntries: [] as string[],
    purchaseForbiddenEntries: [] as string[],
  };
  const blocked = new Set<string>();
  const activeKeys = new Map<string, number>();
  const covered = new Set<string>();
  const byKind: Record<string, number> = {};
  const bySeverity: Record<string, number> = {};
  const byOwner: Record<string, number> = {};
  const byStatus: Record<string, number> = {};
  const flag = (list: string[], id: string): void => {
    if (!list.includes(id)) list.push(id);
    blocked.add(id);
  };

  for (const entry of entries) {
    if (!entry.remediationId?.trim()) throw new Error('doors-license-remediation-empty-id');
    if (seen.has(entry.remediationId)) {
      throw new Error(`doors-license-remediation-duplicate-id:${entry.remediationId}`);
    }
    seen.add(entry.remediationId);
    if (!entry.doorId?.trim()) {
      throw new Error(`doors-license-remediation-empty-door:${entry.remediationId}`);
    }
    for (const [field, value, allowed] of [
      ['kind', entry.kind, KINDS],
      ['severity', entry.severity, SEVERITIES],
      ['status', entry.status, STATUSES],
      ['root-cause-category', entry.rootCauseCategory, ROOT_CAUSES],
      ['obligor-type', entry.obligorType, OBLIGORS],
    ] as const) {
      if (!allowed.includes(value)) {
        throw new Error(
          `doors-license-remediation-bad-${field}:${entry.remediationId}:${String(value)}`,
        );
      }
    }
    if (entry.blockerCategory !== undefined && !BLOCKERS.includes(entry.blockerCategory)) {
      throw new Error(
        `doors-license-remediation-bad-blocker-category:${entry.remediationId}:${entry.blockerCategory}`,
      );
    }
    if (entry.effectivenessDirection !== undefined &&
        !DIRECTIONS.includes(entry.effectivenessDirection)) {
      throw new Error(
        `doors-license-remediation-bad-effectiveness-direction:${entry.remediationId}:${entry.effectivenessDirection}`,
      );
    }
    for (const [field, value] of [
      ['affected-doors', entry.affectedDoors],
      ['remediated-doors', entry.remediatedDoors],
      ['declared-tasks', entry.declaredTasks],
      ['completed-tasks', entry.completedTasks],
      ['extension-count', entry.extensionCount ?? 0],
    ] as const) {
      if (!Number.isInteger(value) || value < 0) {
        throw new Error(
          `doors-license-remediation-bad-${field}:${entry.remediationId}:${String(value)}`,
        );
      }
    }
    for (const [field, value] of [
      ['baseline-value', entry.baselineValue],
      ['target-value', entry.targetValue],
      ['observed-value', entry.observedValue],
    ] as const) {
      if (value !== undefined && (typeof value !== 'number' || Number.isNaN(value))) {
        throw new Error(
          `doors-license-remediation-bad-${field}:${entry.remediationId}:${String(value)}`,
        );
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
        throw new Error(
          `doors-license-remediation-bad-${field}:${entry.remediationId}:${String(value)}`,
        );
      }
    }
    if (entry.amount !== undefined && entry.amount !== null &&
        (typeof entry.amount !== 'number' || Number.isNaN(entry.amount))) {
      throw new Error(
        `doors-license-remediation-bad-amount:${entry.remediationId}:${String(entry.amount)}`,
      );
    }
    if (entry.purchaseExecuted || entry.paymentExecuted) {
      flag(lists.purchaseForbiddenEntries, entry.remediationId);
    }

    const planApprovedMs = parseRequired(entry.planApprovedAt, entry.remediationId, 'plan-approved-at');
    const originalDueMs = parseRequired(entry.originalDueAt, entry.remediationId, 'original-due-at');
    const dueMs = parseRequired(entry.dueAt, entry.remediationId, 'due-at');
    const startedMs = parseOptional(entry.startedAt, entry.remediationId, 'started-at');
    const blockedSinceMs = parseOptional(entry.blockedSinceAt, entry.remediationId, 'blocked-since-at');
    const implementedMs = parseOptional(entry.implementedAt, entry.remediationId, 'implemented-at');
    const effStartMs = parseOptional(
      entry.effectivenessStartedAt, entry.remediationId, 'effectiveness-started-at');
    const effUntilMs = parseOptional(
      entry.effectivenessUntilAt, entry.remediationId, 'effectiveness-until-at');
    const verifiedMs = parseOptional(entry.verifiedAt, entry.remediationId, 'verified-at');
    const closedMs = parseOptional(entry.closedAt, entry.remediationId, 'closed-at');
    const cancelledMs = parseOptional(entry.cancelledAt, entry.remediationId, 'cancelled-at');

    byKind[entry.kind] = (byKind[entry.kind] ?? 0) + 1;
    bySeverity[entry.severity] = (bySeverity[entry.severity] ?? 0) + 1;
    byStatus[entry.status] = (byStatus[entry.status] ?? 0) + 1;
    const isOpen = entry.status !== 'closed' && entry.status !== 'cancelled';
    if (isOpen) {
      lists.openEntries.push(entry.remediationId);
      blocked.add(entry.remediationId);
      byOwner[entry.ownerSeat] = (byOwner[entry.ownerSeat] ?? 0) + 1;
      activeKeys.set(entry.breachId, (activeKeys.get(entry.breachId) ?? 0) + 1);
    }
    ({
      drafted: lists.draftedEntries,
      approved: lists.approvedEntries,
      'in-progress': lists.inProgressEntries,
      blocked: lists.blockedEntries,
      implemented: lists.implementedEntries,
      'effectiveness-check': lists.effectivenessCheckEntries,
      closed: lists.closedEntries,
      cancelled: lists.cancelledEntries,
    })[entry.status].push(entry.remediationId);

    if (!entry.breachId?.trim() || !entry.obligationId?.trim() ||
        !entry.licenseRef?.trim() || !entry.clauseRef?.trim() ||
        !entry.rootCauseEvidenceRef?.trim() || !entry.rootCauseVerifiedBySeat?.trim()) {
      flag(lists.missingRootCauseEntries, entry.remediationId);
    }
    if (entry.rootCauseCategory === 'unknown') {
      flag(lists.rootCauseUnknownEntries, entry.remediationId);
    }
    if (HIGH.includes(entry.severity) && entry.rootCauseVerifiedBySeat !== 'commander') {
      flag(lists.approverSeatMismatchEntries, entry.remediationId);
    }
    if (!entry.correctiveActionRef?.trim() || !entry.preventiveActionRef?.trim()) {
      flag(lists.missingActionEntries, entry.remediationId);
    }
    if (HIGH.includes(entry.severity) && !entry.containmentActionRef?.trim()) {
      flag(lists.missingActionEntries, entry.remediationId);
    }
    if (entry.kind === 'fee' &&
        entry.correctiveActionRef?.trim() !== 'remove-distribution') {
      flag(lists.inconsistentEntries, entry.remediationId);
    }

    if (!entry.planRef?.trim() || !entry.planApprovedBySeat?.trim()) {
      flag(lists.missingPlanEntries, entry.remediationId);
    }
    if (entry.planApprovedBySeat && entry.planApprovedBySeat === entry.ownerSeat) {
      flag(lists.inconsistentEntries, entry.remediationId);
    }
    if (HIGH.includes(entry.severity) &&
        (entry.planApprovedBySeat !== 'commander' || entry.verifierSeat !== 'commander')) {
      flag(lists.approverSeatMismatchEntries, entry.remediationId);
    }
    if (!entry.obligeeRef?.trim()) flag(lists.missingPartyEntries, entry.remediationId);
    if (entry.obligorType !== 'team' && !entry.disclosureRef?.trim()) {
      flag(lists.undisclosedEntries, entry.remediationId);
    }

    const seats = [
      entry.ownerSeat, entry.verifierSeat, entry.planApprovedBySeat,
      entry.rootCauseVerifiedBySeat,
    ];
    if (!entry.ownerSeat?.trim() || !entry.verifierSeat?.trim()) {
      flag(lists.missingPlanEntries, entry.remediationId);
    }
    if (entry.ownerSeat && entry.ownerSeat === entry.verifierSeat) {
      flag(lists.inconsistentEntries, entry.remediationId);
    }
    if (seats.includes('james')) flag(lists.jamesRoutineEntries, entry.remediationId);
    if (seats.some((seat) => seat?.trim() && !SEATS.includes(seat))) {
      flag(lists.unknownSeatEntries, entry.remediationId);
    }

    if (entry.affectedDoors <= 0 || entry.remediatedDoors > entry.affectedDoors ||
        entry.declaredTasks <= 0 || entry.completedTasks > entry.declaredTasks) {
      flag(lists.inconsistentEntries, entry.remediationId);
    }
    const implementedOrLater = ['implemented', 'effectiveness-check', 'closed'].includes(entry.status);
    if (implementedOrLater &&
        (entry.remediatedDoors !== entry.affectedDoors ||
         entry.completedTasks !== entry.declaredTasks)) {
      flag(lists.inconsistentEntries, entry.remediationId);
    }

    const chain: Array<number | null> = [
      planApprovedMs, startedMs, implementedMs, effStartMs, effUntilMs,
    ];
    for (let i = 1; i < chain.length; i += 1) {
      const prev = chain[i - 1];
      const cur = chain[i];
      if (prev !== null && cur !== null && cur < prev) {
        flag(lists.inconsistentEntries, entry.remediationId);
      }
    }
    for (const ms of [
      planApprovedMs, startedMs, blockedSinceMs, implementedMs, effStartMs,
      verifiedMs, closedMs, cancelledMs,
    ]) {
      if (ms !== null && ms > nowMs) flag(lists.inconsistentEntries, entry.remediationId);
    }
    if (startedMs !== null && dueMs <= startedMs) {
      flag(lists.inconsistentEntries, entry.remediationId);
    }
    if (!['drafted', 'approved', 'cancelled'].includes(entry.status) && startedMs === null) {
      flag(lists.missingPlanEntries, entry.remediationId);
    }
    if ((entry.status === 'drafted' || entry.status === 'approved') &&
        (implementedMs !== null || closedMs !== null)) {
      flag(lists.inconsistentEntries, entry.remediationId);
    }

    const extensions = entry.extensionCount ?? 0;
    if (extensions > maxExtensions) flag(lists.missingExtensionEntries, entry.remediationId);
    if (extensions > 0 &&
        (entry.extensionApprovedBySeat !== 'commander' ||
         !entry.extensionReasonRef?.trim() || dueMs <= originalDueMs)) {
      flag(lists.missingExtensionEntries, entry.remediationId);
    }
    if (extensions === 0 && dueMs !== originalDueMs) {
      flag(lists.inconsistentEntries, entry.remediationId);
    }

    if (isOpen) {
      if (nowMs > dueMs) flag(lists.overdueEntries, entry.remediationId);
      else if (dueMs - nowMs <= dueSoonDays * DAY_MS) {
        lists.dueSoonEntries.push(entry.remediationId);
      }
    }

    if (entry.status === 'blocked') {
      if (blockedSinceMs === null || !entry.blockerCategory ||
          !entry.blockerEvidenceRef?.trim() || !entry.escalationRef?.trim()) {
        flag(lists.missingBlockerEntries, entry.remediationId);
      }
      if (blockedSinceMs !== null && nowMs - blockedSinceMs > maxBlockedDays * DAY_MS) {
        flag(lists.blockedTooLongEntries, entry.remediationId);
      }
    }

    if (implementedOrLater) {
      if (implementedMs === null || !entry.implementationEvidenceRef?.trim() ||
          !entry.regressionCheckRef?.trim() || entry.distributionStopped !== true) {
        flag(lists.missingImplementationEntries, entry.remediationId);
      }
      if (entry.distributionStopped === false) {
        flag(lists.distributionContinuedEntries, entry.remediationId);
      }
    }

    if (entry.status === 'effectiveness-check' || entry.status === 'closed') {
      if (!entry.effectivenessMetricRef?.trim() || !entry.effectivenessDirection ||
          entry.baselineValue === undefined || entry.targetValue === undefined ||
          entry.observedValue === undefined ||
          effStartMs === null || effUntilMs === null) {
        flag(lists.missingEffectivenessEntries, entry.remediationId);
      } else {
        if (entry.baselineValue === entry.targetValue) {
          flag(lists.inconsistentEntries, entry.remediationId);
        }
        const met = entry.effectivenessDirection === 'lower-is-better'
          ? entry.observedValue <= entry.targetValue
          : entry.observedValue >= entry.targetValue;
        if (!met) flag(lists.effectivenessNotMetEntries, entry.remediationId);
        if (effUntilMs - effStartMs < minEffectivenessDays * DAY_MS) {
          flag(lists.effectivenessTooShortEntries, entry.remediationId);
        }
      }
    }

    if (entry.status === 'closed') {
      if (!entry.verifiedBySeat?.trim() || verifiedMs === null ||
          !entry.verificationEvidenceRef?.trim()) {
        flag(lists.missingVerificationEntries, entry.remediationId);
      }
      if (entry.verifiedBySeat && entry.verifiedBySeat !== entry.verifierSeat) {
        flag(lists.inconsistentEntries, entry.remediationId);
      }
      if (closedMs === null || !entry.closureEvidenceRef?.trim() ||
          !entry.effectivenessEvidenceRef?.trim()) {
        flag(lists.missingEffectivenessEntries, entry.remediationId);
      }
      if (effUntilMs !== null && (effUntilMs > nowMs ||
          (closedMs !== null && closedMs < effUntilMs))) {
        flag(lists.inconsistentEntries, entry.remediationId);
      }
      if (entry.recurrenceDetected) flag(lists.inconsistentEntries, entry.remediationId);
    }

    if (entry.status === 'cancelled') {
      if (cancelledMs === null || entry.cancelApprovedBySeat !== 'commander' ||
          !entry.cancelReasonRef?.trim()) {
        flag(lists.missingCancelEntries, entry.remediationId);
      }
      if (closedMs !== null) flag(lists.inconsistentEntries, entry.remediationId);
      blocked.add(entry.remediationId);
    }

    if (entry.kind === 'fee') {
      if (entry.amount !== undefined && entry.amount !== null) {
        flag(lists.inconsistentEntries, entry.remediationId);
      }
      flag(lists.feePendingEntries, entry.remediationId);
      if (entry.status === 'closed') flag(lists.inconsistentEntries, entry.remediationId);
    }
    if (entry.sellableClaimed && entry.status !== 'closed') {
      flag(lists.sellableUnprovenEntries, entry.remediationId);
    }
  }

  const duplicateActiveKeys = [...activeKeys.entries()]
    .filter(([, count]) => count > 1).map(([key]) => key);
  if (duplicateActiveKeys.length > 0) {
    for (const entry of entries) {
      if (entry.status !== 'closed' && entry.status !== 'cancelled' &&
          duplicateActiveKeys.includes(entry.breachId)) {
        blocked.add(entry.remediationId);
      }
    }
  }
  const overloadedOwners = Object.entries(byOwner)
    .filter(([, count]) => count > maxOpenPerOwner).map(([owner]) => owner);
  if (overloadedOwners.length > 0) {
    for (const entry of entries) {
      if (entry.status !== 'closed' && entry.status !== 'cancelled' &&
          overloadedOwners.includes(entry.ownerSeat)) {
        blocked.add(entry.remediationId);
      }
    }
  }

  for (const entry of entries) {
    if (entry.status === 'closed' && !blocked.has(entry.remediationId)) {
      covered.add(entry.doorId);
    }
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
    dueSoonDays,
    minEffectivenessDays,
    maxExtensions,
    maxBlockedDays,
    maxOpenPerOwner,
    ...lists,
    duplicateActiveKeys,
    overloadedOwners,
    byKind,
    bySeverity,
    byOwner,
    byStatus,
    sendingEnabled: false,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertLicenseRemediationClean(
  remediation: LicenseRemediation,
  entries: readonly LicenseRemediationEntry[],
  options: LicenseRemediationOptions,
): LicenseRemediationVerdict {
  const verdict = judgeLicenseRemediation(remediation, entries, options);
  if (!verdict.passed) {
    throw new Error(
      `doors-license-remediation-not-clean:open=${verdict.openEntries.length}:covered=${verdict.coveredDoors}/${verdict.expectedDoors}`,
    );
  }
  return verdict;
}

export function assertLicenseRemediationSendAllowed(
  remediation: LicenseRemediation,
  remediationId: string,
): never {
  assertEnabled(remediation);
  throw new Error(`doors-license-remediation-send-disabled:${remediationId}`);
}

export function assertLicenseRemediationPurchaseAllowed(
  remediation: LicenseRemediation,
  remediationId: string,
): never {
  assertEnabled(remediation);
  throw new Error(`doors-license-remediation-purchase-disabled:price=null:${remediationId}`);
}
