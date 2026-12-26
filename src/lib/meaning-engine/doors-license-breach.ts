// 意义引擎许可违约口径 · 新功能片(liudi-new-s4w120-1225 · 2026-12-25)
//
// 背景:义务片管义务认清,履行片管逐周期履行,条件片管条文
// 状态;三片都只在边上提违约。本片管违约案本身:一笔疑似
// 违约从发现、定级、确认、止损、通知权利人、整改、治愈核验,
// 到争议、豁免、驳回,每一步谁判、凭什么证据、期限到没到。
// 只判读,不真发、不购许可、不碰 D1、不推仓。违约账清≠义务
// 已履行≠许可已购≠可售卖≠已送达≠闭环≠验收;付费违约只
// 停报 price=null,本片永不清付费账、不私下赔付。
//
// 口径:
// - 违约十类与义务片同登记:attribution/notice-retention/
//   share-alike/noncommercial-limit/no-derivatives-limit/
//   registration/reporting/audit-cooperation/
//   source-disclosure/fee,类外抛。严重度四级 low/medium/
//   high/critical,级外抛;high/critical 核验席只许 commander,
//   非指挥官核验列 verifierSeatMismatchEntries 恒不通过。
//   状态七态 suspected/confirmed/curing/cured/disputed/
//   waived/dismissed,状态外抛;前四态里 suspected/confirmed/
//   curing/disputed 是未结案,恒不通过——有案未结不许报清。
// - 发现须留痕:obligationId+licenseRef+clauseRef(条文)+
//   detectionSource 五类(audit/self-report/rights-holder-notice/
//   automated-check/downstream-report)+detectedAt+
//   occurrenceStartedAt+detectionEvidenceRef+affectedScopeRef
//   全齐,缺件列 missingDetectionEntries;发生晚于发现、发现
//   在未来、发生结束早于开始列 inconsistentEntries。
// - 当事人双明:obligorType 只认 team/user/downstream,
//   obligeeRef(欠谁)必填,缺件列 missingPartyEntries;违约
//   主体是 user/downstream 须 disclosureRef(此前已向其披露
//   的条款引用),未披露列 undisclosedEntries——没披露过就
//   不许把违约算到用户头上。
// - 调查双席:ownerSeat 与 verifierSeat 双齐不得同席;席位
//   只认 commander/liudi/S1..S6,james 是付费裁定人不是日常
//   席列 jamesRoutineEntries,未知席逐件点名。suspected 须
//   triagedAt+triageEvidenceRef 在分诊窗(可配默认 3 天)内,
//   超窗未分诊列 triageOverdueEntries;suspected 自报确认/
//   治愈字段列 inconsistent。
// - 确认须实证:confirmed/curing/cured 须 confirmedAt(不早于
//   发现、不在未来)+confirmationEvidenceRef+rootCause 六类
//   (oversight/process-gap/tooling-gap/interpretation-dispute/
//   third-party/unknown)+impactRef,缺件列
//   missingConfirmationEntries;rootCause=unknown 列
//   inconsistent——确认了违约却说不清根因不算确认完成。
// - 止损与通知:high/critical 确认后须 containmentRef+
//   containmentAt(止损动作),缺件列 missingContainmentEntries;
//   distributionContinued=true(确认后仍在分发)列
//   distributionContinuedEntries 恒不通过。high/critical 须
//   noticeSentAt+noticeEvidenceRef 在通知窗(可配默认 1 天)
//   内通知权利人,超窗未通知列 noticeOverdueEntries——瞒着
//   权利人整改不算整改。通知是留痕口径,本片不真发任何信。
// - 整改有期:confirmed/curing 须 curePlanRef+cureDueAt,缺件
//   列 missingCureEntries;过 cureDueAt 未治愈列
//   cureOverdueEntries,临近(可配默认 3 天)列
//   cureDueSoonEntries 如实报不挡。cured 须 curedAt(不早于
//   确认、不在未来)+cureEvidenceRef+独立核验(登记核验席+
//   时刻+证据,代核验列 inconsistent)+monitoringUntilAt
//   (治愈后观察期,不得早于 curedAt),缺件列 missingCureEntries。
// - 争议不自判:disputed 须 disputedAt+disputeGrounds 四类
//   (not-applicable/already-complied/interpretation/
//   evidence-error)+disputeEvidenceRef,缺件列
//   missingDisputeEntries;争议未消解恒不通过。已消解须
//   disputeResolvedAt+disputeResolutionEvidenceRef 双齐,
//   只消解一半列 inconsistent;消解后仍停 disputed 列
//   inconsistent,须转回确认/驳回另判。
// - 豁免不自批:waived 须 waiverRef+waivedAt+
//   waiverApprovedBySeat 只许 commander+waiverEvidenceRef,
//   缺件列 missingWaiverEntries;waived 不算治愈覆盖之外的
//   清白,只是权利人/指挥官明示放行。dismissed 须
//   dismissalReason 四类(not-a-breach/duplicate-report/
//   out-of-scope/evidence-insufficient)+dismissedAt+
//   dismissalEvidenceRef,缺件列 missingDismissalEntries;
//   dismissed 自报确认字段列 inconsistent——驳回了就别留
//   确认尾巴。
// - 复发与负荷:同门同类违约案数达复发阈(可配默认 3)列
//   chronicKeys,涉案逐件须 commanderReviewRef,缺件列
//   missingCommanderReviewEntries。未结案同义务同发生时刻
//   重复登记逐键点名 duplicateActiveKeys,不双计。责任席
//   未结案负荷封顶可配(默认 60 口径起点),超限逐席点名
//   overloadedOwners,byKind/bySeverity/byOwner 报数。
// - 付费违约停报:fee 类 amount 恒须为 null(写死列
//   inconsistent),paymentExecuted/purchaseExecuted 逐件点名
//   purchaseForbiddenEntries;fee 未 cured/waived 列
//   feePendingEntries 恒不通过。sellableClaimed=true 而案未
//   结清列 sellableUnprovenEntries,price 仍 null。
// - 覆盖对账:有已结清(cured/waived/dismissed)且无挡因的
//   门算已覆盖,锚点 208 可注入、差额如实报 doorDelta;空集
//   恒不通过——没有违约案登记不等于没有违约。
// - 私购恒禁、真发恒禁:purchasingEnabled=false、
//   sendingEnabled=false,断言恒抛。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseBreachKind =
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
export type LicenseBreachSeverity = 'low' | 'medium' | 'high' | 'critical';
export type LicenseBreachStatus =
  | 'suspected'
  | 'confirmed'
  | 'curing'
  | 'cured'
  | 'disputed'
  | 'waived'
  | 'dismissed';
export type LicenseBreachObligor = 'team' | 'user' | 'downstream';
export type LicenseBreachDetectionSource =
  | 'audit'
  | 'self-report'
  | 'rights-holder-notice'
  | 'automated-check'
  | 'downstream-report';
export type LicenseBreachRootCause =
  | 'oversight'
  | 'process-gap'
  | 'tooling-gap'
  | 'interpretation-dispute'
  | 'third-party'
  | 'unknown';
export type LicenseBreachDisputeGrounds =
  | 'not-applicable'
  | 'already-complied'
  | 'interpretation'
  | 'evidence-error';
export type LicenseBreachDismissalReason =
  | 'not-a-breach'
  | 'duplicate-report'
  | 'out-of-scope'
  | 'evidence-insufficient';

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
const SEVERITIES: readonly string[] = ['low', 'medium', 'high', 'critical'];
const HIGH_SEVERITIES: readonly string[] = ['high', 'critical'];
const STATUSES: readonly string[] = [
  'suspected',
  'confirmed',
  'curing',
  'cured',
  'disputed',
  'waived',
  'dismissed',
];
const OPEN_STATUSES: readonly string[] = [
  'suspected',
  'confirmed',
  'curing',
  'disputed',
];
const OBLIGORS: readonly string[] = ['team', 'user', 'downstream'];
const DETECTION_SOURCES: readonly string[] = [
  'audit',
  'self-report',
  'rights-holder-notice',
  'automated-check',
  'downstream-report',
];
const ROOT_CAUSES: readonly string[] = [
  'oversight',
  'process-gap',
  'tooling-gap',
  'interpretation-dispute',
  'third-party',
  'unknown',
];
const DISPUTE_GROUNDS: readonly string[] = [
  'not-applicable',
  'already-complied',
  'interpretation',
  'evidence-error',
];
const DISMISSAL_REASONS: readonly string[] = [
  'not-a-breach',
  'duplicate-report',
  'out-of-scope',
  'evidence-insufficient',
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

export interface LicenseBreachEntry {
  breachId: string;
  doorId: string;
  obligationId: string;
  kind: LicenseBreachKind;
  severity: LicenseBreachSeverity;
  status: LicenseBreachStatus;
  licenseRef: string;
  clauseRef: string;
  obligorType: LicenseBreachObligor;
  obligeeRef: string;
  disclosureRef?: string;
  detectionSource: LicenseBreachDetectionSource;
  detectedAt: string;
  occurrenceStartedAt: string;
  occurrenceEndedAt?: string;
  detectionEvidenceRef: string;
  affectedScopeRef: string;
  ownerSeat: string;
  verifierSeat: string;
  triagedAt?: string;
  triageEvidenceRef?: string;
  confirmedAt?: string;
  confirmationEvidenceRef?: string;
  rootCause?: LicenseBreachRootCause;
  impactRef?: string;
  containmentRef?: string;
  containmentAt?: string;
  distributionContinued?: boolean;
  noticeSentAt?: string;
  noticeEvidenceRef?: string;
  curePlanRef?: string;
  cureDueAt?: string;
  curedAt?: string;
  cureEvidenceRef?: string;
  verifiedBySeat?: string;
  verifiedAt?: string;
  verificationEvidenceRef?: string;
  monitoringUntilAt?: string;
  disputedAt?: string;
  disputeGrounds?: LicenseBreachDisputeGrounds;
  disputeEvidenceRef?: string;
  disputeResolvedAt?: string;
  disputeResolutionEvidenceRef?: string;
  waiverRef?: string;
  waivedAt?: string;
  waiverApprovedBySeat?: string;
  waiverEvidenceRef?: string;
  dismissalReason?: LicenseBreachDismissalReason;
  dismissedAt?: string;
  dismissalEvidenceRef?: string;
  commanderReviewRef?: string;
  sellableClaimed?: boolean;
  /** 付费违约金额恒须 null,价格不写死。 */
  amount?: number | null;
  paymentExecuted?: boolean;
  purchaseExecuted?: boolean;
}

export interface LicenseBreachOptions {
  now: string;
  /** suspected 分诊窗天数,可配;默认 3 只是口径起点。 */
  triageWindowDays?: number;
  /** high/critical 通知权利人窗天数,可配;默认 1。 */
  noticeWindowDays?: number;
  /** 整改临近窗天数,可配;默认 3。 */
  cureDueSoonDays?: number;
  /** 同门同类复发阈,可配;默认 3。 */
  repeatThreshold?: number;
  maxOpenPerOwner?: number;
  expectedDoors?: number;
}

export interface LicenseBreachVerdict {
  passed: boolean;
  entries: number;
  coveredDoors: number;
  expectedDoors: number;
  doorDelta: number;
  now: string;
  triageWindowDays: number;
  noticeWindowDays: number;
  cureDueSoonDays: number;
  repeatThreshold: number;
  maxOpenPerOwner: number;
  suspectedEntries: string[];
  confirmedEntries: string[];
  curingEntries: string[];
  curedEntries: string[];
  disputedEntries: string[];
  waivedEntries: string[];
  dismissedEntries: string[];
  openEntries: string[];
  triageOverdueEntries: string[];
  noticeOverdueEntries: string[];
  cureOverdueEntries: string[];
  cureDueSoonEntries: string[];
  distributionContinuedEntries: string[];
  feePendingEntries: string[];
  sellableUnprovenEntries: string[];
  inconsistentEntries: string[];
  missingDetectionEntries: string[];
  missingPartyEntries: string[];
  undisclosedEntries: string[];
  missingInvestigationEntries: string[];
  missingConfirmationEntries: string[];
  missingContainmentEntries: string[];
  missingCureEntries: string[];
  missingDisputeEntries: string[];
  missingWaiverEntries: string[];
  missingDismissalEntries: string[];
  missingCommanderReviewEntries: string[];
  verifierSeatMismatchEntries: string[];
  jamesRoutineEntries: string[];
  unknownSeatEntries: string[];
  duplicateActiveKeys: string[];
  chronicKeys: string[];
  overloadedOwners: string[];
  byKind: Record<string, number>;
  bySeverity: Record<string, number>;
  byOwner: Record<string, number>;
  purchaseForbiddenEntries: string[];
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseBreach {
  enabled: boolean;
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const LICENSE_BREACH_SNAPSHOT = {
  at: '2026-12-25T17:47:33+08:00',
  overviewDoors: 208,
  defaultTriageWindowDays: 3,
  defaultNoticeWindowDays: 1,
  defaultCureDueSoonDays: 3,
  defaultRepeatThreshold: 3,
  defaultMaxOpenPerOwner: 60,
  sendingEnabled: false,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseBreach(enabled = false): LicenseBreach {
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

function assertEnabled(breach: LicenseBreach): void {
  if (!breach.enabled) throw new Error('doors-license-breach-disabled');
}

function parseRequired(value: string, id: string, field: string): number {
  const ms = Date.parse(value ?? '');
  if (!value?.trim() || Number.isNaN(ms)) {
    throw new Error(`doors-license-breach-bad-${field}:${id}:${String(value)}`);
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
    throw new Error(`doors-license-breach-bad-${field}:${id}:${value}`);
  }
  return ms;
}

export function judgeLicenseBreach(
  breach: LicenseBreach,
  entries: readonly LicenseBreachEntry[],
  options: LicenseBreachOptions,
): LicenseBreachVerdict {
  assertEnabled(breach);
  const nowMs = Date.parse(options.now ?? '');
  if (!options.now?.trim() || Number.isNaN(nowMs)) {
    throw new Error(`doors-license-breach-bad-now:${String(options.now)}`);
  }
  const triageWindowDays =
    options.triageWindowDays ?? LICENSE_BREACH_SNAPSHOT.defaultTriageWindowDays;
  const noticeWindowDays =
    options.noticeWindowDays ?? LICENSE_BREACH_SNAPSHOT.defaultNoticeWindowDays;
  const cureDueSoonDays =
    options.cureDueSoonDays ?? LICENSE_BREACH_SNAPSHOT.defaultCureDueSoonDays;
  const repeatThreshold =
    options.repeatThreshold ?? LICENSE_BREACH_SNAPSHOT.defaultRepeatThreshold;
  const maxOpenPerOwner =
    options.maxOpenPerOwner ?? LICENSE_BREACH_SNAPSHOT.defaultMaxOpenPerOwner;
  for (const [name, value] of [
    ['triage-window-days', triageWindowDays],
    ['notice-window-days', noticeWindowDays],
    ['cure-due-soon-days', cureDueSoonDays],
    ['max-open-per-owner', maxOpenPerOwner],
  ] as const) {
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`doors-license-breach-bad-${name}:${value}`);
    }
  }
  if (!Number.isInteger(repeatThreshold) || repeatThreshold < 2) {
    throw new Error(`doors-license-breach-bad-repeat-threshold:${repeatThreshold}`);
  }
  const expectedDoors =
    options.expectedDoors ?? LICENSE_BREACH_SNAPSHOT.overviewDoors;
  if (!Number.isInteger(expectedDoors) || expectedDoors < 0) {
    throw new Error(`doors-license-breach-bad-expected:doors:${expectedDoors}`);
  }

  const seen = new Set<string>();
  const lists = {
    suspectedEntries: [] as string[],
    confirmedEntries: [] as string[],
    curingEntries: [] as string[],
    curedEntries: [] as string[],
    disputedEntries: [] as string[],
    waivedEntries: [] as string[],
    dismissedEntries: [] as string[],
    openEntries: [] as string[],
    triageOverdueEntries: [] as string[],
    noticeOverdueEntries: [] as string[],
    cureOverdueEntries: [] as string[],
    cureDueSoonEntries: [] as string[],
    distributionContinuedEntries: [] as string[],
    feePendingEntries: [] as string[],
    sellableUnprovenEntries: [] as string[],
    inconsistentEntries: [] as string[],
    missingDetectionEntries: [] as string[],
    missingPartyEntries: [] as string[],
    undisclosedEntries: [] as string[],
    missingInvestigationEntries: [] as string[],
    missingConfirmationEntries: [] as string[],
    missingContainmentEntries: [] as string[],
    missingCureEntries: [] as string[],
    missingDisputeEntries: [] as string[],
    missingWaiverEntries: [] as string[],
    missingDismissalEntries: [] as string[],
    missingCommanderReviewEntries: [] as string[],
    verifierSeatMismatchEntries: [] as string[],
    jamesRoutineEntries: [] as string[],
    unknownSeatEntries: [] as string[],
    purchaseForbiddenEntries: [] as string[],
  };
  const blocked = new Set<string>();
  const activeKeys = new Map<string, number>();
  const repeatKeys = new Map<string, string[]>();
  const covered = new Set<string>();
  const byKind: Record<string, number> = {};
  const bySeverity: Record<string, number> = {};
  const byOwner: Record<string, number> = {};

  const flag = (list: string[], id: string, blocks = true): void => {
    if (!list.includes(id)) list.push(id);
    if (blocks) blocked.add(id);
  };

  for (const entry of entries) {
    if (!entry.breachId?.trim()) throw new Error('doors-license-breach-empty-id');
    if (seen.has(entry.breachId)) {
      throw new Error(`doors-license-breach-duplicate-id:${entry.breachId}`);
    }
    seen.add(entry.breachId);
    if (!entry.doorId?.trim()) {
      throw new Error(`doors-license-breach-empty-door:${entry.breachId}`);
    }
    for (const [field, value, allowed] of [
      ['kind', entry.kind, KINDS],
      ['severity', entry.severity, SEVERITIES],
      ['status', entry.status, STATUSES],
      ['obligor-type', entry.obligorType, OBLIGORS],
      ['detection-source', entry.detectionSource, DETECTION_SOURCES],
    ] as const) {
      if (!allowed.includes(value)) {
        throw new Error(
          `doors-license-breach-bad-${field}:${entry.breachId}:${String(value)}`,
        );
      }
    }
    for (const [field, value, allowed] of [
      ['root-cause', entry.rootCause, ROOT_CAUSES],
      ['dispute-grounds', entry.disputeGrounds, DISPUTE_GROUNDS],
      ['dismissal-reason', entry.dismissalReason, DISMISSAL_REASONS],
    ] as const) {
      if (value !== undefined && !allowed.includes(value)) {
        throw new Error(
          `doors-license-breach-bad-${field}:${entry.breachId}:${String(value)}`,
        );
      }
    }
    for (const [field, value] of [
      ['distribution-continued', entry.distributionContinued],
      ['sellable-claimed', entry.sellableClaimed],
      ['payment-executed', entry.paymentExecuted],
      ['purchase-executed', entry.purchaseExecuted],
    ] as const) {
      if (value !== undefined && typeof value !== 'boolean') {
        throw new Error(
          `doors-license-breach-bad-${field}:${entry.breachId}:${String(value)}`,
        );
      }
    }
    if (
      entry.amount !== undefined &&
      entry.amount !== null &&
      (typeof entry.amount !== 'number' || Number.isNaN(entry.amount))
    ) {
      throw new Error(
        `doors-license-breach-bad-amount:${entry.breachId}:${String(entry.amount)}`,
      );
    }
    if (entry.purchaseExecuted || entry.paymentExecuted) {
      flag(lists.purchaseForbiddenEntries, entry.breachId);
    }

    const detectedMs = parseRequired(entry.detectedAt, entry.breachId, 'detected-at');
    const occurrenceStartMs = parseRequired(
      entry.occurrenceStartedAt,
      entry.breachId,
      'occurrence-started-at',
    );
    const occurrenceEndMs = parseOptional(
      entry.occurrenceEndedAt,
      entry.breachId,
      'occurrence-ended-at',
    );
    const triagedMs = parseOptional(entry.triagedAt, entry.breachId, 'triaged-at');
    const confirmedMs = parseOptional(entry.confirmedAt, entry.breachId, 'confirmed-at');
    const containmentMs = parseOptional(
      entry.containmentAt,
      entry.breachId,
      'containment-at',
    );
    const noticeMs = parseOptional(entry.noticeSentAt, entry.breachId, 'notice-sent-at');
    const cureDueMs = parseOptional(entry.cureDueAt, entry.breachId, 'cure-due-at');
    const curedMs = parseOptional(entry.curedAt, entry.breachId, 'cured-at');
    const verifiedMs = parseOptional(entry.verifiedAt, entry.breachId, 'verified-at');
    const monitoringUntilMs = parseOptional(
      entry.monitoringUntilAt,
      entry.breachId,
      'monitoring-until-at',
    );
    const disputedMs = parseOptional(entry.disputedAt, entry.breachId, 'disputed-at');
    const disputeResolvedMs = parseOptional(
      entry.disputeResolvedAt,
      entry.breachId,
      'dispute-resolved-at',
    );
    const waivedMs = parseOptional(entry.waivedAt, entry.breachId, 'waived-at');
    const dismissedMs = parseOptional(entry.dismissedAt, entry.breachId, 'dismissed-at');

    byKind[entry.kind] = (byKind[entry.kind] ?? 0) + 1;
    bySeverity[entry.severity] = (bySeverity[entry.severity] ?? 0) + 1;
    const isOpen = OPEN_STATUSES.includes(entry.status);
    if (isOpen) {
      lists.openEntries.push(entry.breachId);
      blocked.add(entry.breachId);
      byOwner[entry.ownerSeat] = (byOwner[entry.ownerSeat] ?? 0) + 1;
      const activeKey = `${entry.obligationId}|${entry.occurrenceStartedAt}`;
      activeKeys.set(activeKey, (activeKeys.get(activeKey) ?? 0) + 1);
    }
    const repeatKey = `${entry.doorId}|${entry.kind}`;
    repeatKeys.set(repeatKey, [...(repeatKeys.get(repeatKey) ?? []), entry.breachId]);
    const statusList = {
      suspected: lists.suspectedEntries,
      confirmed: lists.confirmedEntries,
      curing: lists.curingEntries,
      cured: lists.curedEntries,
      disputed: lists.disputedEntries,
      waived: lists.waivedEntries,
      dismissed: lists.dismissedEntries,
    }[entry.status];
    statusList.push(entry.breachId);

    if (
      !entry.obligationId?.trim() ||
      !entry.licenseRef?.trim() ||
      !entry.clauseRef?.trim() ||
      !entry.detectionEvidenceRef?.trim() ||
      !entry.affectedScopeRef?.trim()
    ) {
      flag(lists.missingDetectionEntries, entry.breachId);
    }
    if (
      occurrenceStartMs > detectedMs ||
      detectedMs > nowMs ||
      (occurrenceEndMs !== null && occurrenceEndMs < occurrenceStartMs)
    ) {
      flag(lists.inconsistentEntries, entry.breachId);
    }
    if (!entry.obligeeRef?.trim()) flag(lists.missingPartyEntries, entry.breachId);
    if (entry.obligorType !== 'team' && !entry.disclosureRef?.trim()) {
      flag(lists.undisclosedEntries, entry.breachId);
    }

    const seats = [entry.ownerSeat, entry.verifierSeat];
    if (!entry.ownerSeat?.trim() || !entry.verifierSeat?.trim()) {
      flag(lists.missingInvestigationEntries, entry.breachId);
    }
    if (entry.ownerSeat && entry.ownerSeat === entry.verifierSeat) {
      flag(lists.inconsistentEntries, entry.breachId);
    }
    if (seats.includes('james')) flag(lists.jamesRoutineEntries, entry.breachId);
    if (seats.some((seat) => seat?.trim() && !SEATS.includes(seat))) {
      flag(lists.unknownSeatEntries, entry.breachId);
    }
    if (HIGH_SEVERITIES.includes(entry.severity) && entry.verifierSeat !== 'commander') {
      flag(lists.verifierSeatMismatchEntries, entry.breachId);
    }

    if (entry.status === 'suspected') {
      if (confirmedMs !== null || curedMs !== null) {
        flag(lists.inconsistentEntries, entry.breachId);
      }
      const triaged = triagedMs !== null && entry.triageEvidenceRef?.trim();
      if (!triaged && nowMs - detectedMs > triageWindowDays * DAY_MS) {
        flag(lists.triageOverdueEntries, entry.breachId);
      }
      if (triagedMs !== null && (triagedMs < detectedMs || triagedMs > nowMs)) {
        flag(lists.inconsistentEntries, entry.breachId);
      }
    }

    const needsConfirmation = ['confirmed', 'curing', 'cured'].includes(entry.status);
    if (needsConfirmation) {
      if (
        confirmedMs === null ||
        !entry.confirmationEvidenceRef?.trim() ||
        !entry.rootCause ||
        !entry.impactRef?.trim()
      ) {
        flag(lists.missingConfirmationEntries, entry.breachId);
      }
      if (entry.rootCause === 'unknown') flag(lists.inconsistentEntries, entry.breachId);
      if (confirmedMs !== null && (confirmedMs < detectedMs || confirmedMs > nowMs)) {
        flag(lists.inconsistentEntries, entry.breachId);
      }
      if (HIGH_SEVERITIES.includes(entry.severity)) {
        if (!entry.containmentRef?.trim() || containmentMs === null) {
          flag(lists.missingContainmentEntries, entry.breachId);
        }
        if (containmentMs !== null && confirmedMs !== null && containmentMs < confirmedMs) {
          flag(lists.inconsistentEntries, entry.breachId);
        }
        const notified = noticeMs !== null && entry.noticeEvidenceRef?.trim();
        if (
          confirmedMs !== null &&
          (!notified || (noticeMs as number) - confirmedMs > noticeWindowDays * DAY_MS)
        ) {
          flag(lists.noticeOverdueEntries, entry.breachId);
        }
        if (noticeMs !== null && confirmedMs !== null && noticeMs < confirmedMs) {
          flag(lists.inconsistentEntries, entry.breachId);
        }
      }
      if (entry.distributionContinued) {
        flag(lists.distributionContinuedEntries, entry.breachId);
      }
    }

    if (entry.status === 'confirmed' || entry.status === 'curing') {
      if (!entry.curePlanRef?.trim() || cureDueMs === null) {
        flag(lists.missingCureEntries, entry.breachId);
      } else if (nowMs > cureDueMs) {
        flag(lists.cureOverdueEntries, entry.breachId);
      } else if (cureDueMs - nowMs <= cureDueSoonDays * DAY_MS) {
        lists.cureDueSoonEntries.push(entry.breachId);
      }
    }

    if (entry.status === 'cured') {
      if (
        curedMs === null ||
        !entry.cureEvidenceRef?.trim() ||
        !entry.verifiedBySeat?.trim() ||
        verifiedMs === null ||
        !entry.verificationEvidenceRef?.trim() ||
        monitoringUntilMs === null
      ) {
        flag(lists.missingCureEntries, entry.breachId);
      }
      if (entry.verifiedBySeat && entry.verifiedBySeat !== entry.verifierSeat) {
        flag(lists.inconsistentEntries, entry.breachId);
      }
      if (
        curedMs !== null &&
        ((confirmedMs !== null && curedMs < confirmedMs) || curedMs > nowMs)
      ) {
        flag(lists.inconsistentEntries, entry.breachId);
      }
      if (verifiedMs !== null && curedMs !== null && verifiedMs < curedMs) {
        flag(lists.inconsistentEntries, entry.breachId);
      }
      if (monitoringUntilMs !== null && curedMs !== null && monitoringUntilMs < curedMs) {
        flag(lists.inconsistentEntries, entry.breachId);
      }
    }

    if (entry.status === 'disputed') {
      if (
        disputedMs === null ||
        !entry.disputeGrounds ||
        !entry.disputeEvidenceRef?.trim()
      ) {
        flag(lists.missingDisputeEntries, entry.breachId);
      }
      if (disputedMs !== null && (disputedMs < detectedMs || disputedMs > nowMs)) {
        flag(lists.inconsistentEntries, entry.breachId);
      }
      const resolved = disputeResolvedMs !== null;
      const resolutionEvidence = Boolean(entry.disputeResolutionEvidenceRef?.trim());
      if (resolved !== resolutionEvidence) flag(lists.inconsistentEntries, entry.breachId);
      if (resolved && resolutionEvidence) flag(lists.inconsistentEntries, entry.breachId);
    }

    if (entry.status === 'waived') {
      if (
        !entry.waiverRef?.trim() ||
        waivedMs === null ||
        entry.waiverApprovedBySeat !== 'commander' ||
        !entry.waiverEvidenceRef?.trim()
      ) {
        flag(lists.missingWaiverEntries, entry.breachId);
      }
      if (waivedMs !== null && (waivedMs < detectedMs || waivedMs > nowMs)) {
        flag(lists.inconsistentEntries, entry.breachId);
      }
    }

    if (entry.status === 'dismissed') {
      if (
        !entry.dismissalReason ||
        dismissedMs === null ||
        !entry.dismissalEvidenceRef?.trim()
      ) {
        flag(lists.missingDismissalEntries, entry.breachId);
      }
      if (confirmedMs !== null || curedMs !== null) {
        flag(lists.inconsistentEntries, entry.breachId);
      }
      if (dismissedMs !== null && (dismissedMs < detectedMs || dismissedMs > nowMs)) {
        flag(lists.inconsistentEntries, entry.breachId);
      }
    }

    if (entry.kind === 'fee') {
      if (entry.amount !== undefined && entry.amount !== null) {
        flag(lists.inconsistentEntries, entry.breachId);
      }
      if (entry.status !== 'cured' && entry.status !== 'waived') {
        flag(lists.feePendingEntries, entry.breachId);
      }
    }
    if (entry.sellableClaimed && isOpen) {
      flag(lists.sellableUnprovenEntries, entry.breachId);
    }
  }

  const chronicKeys: string[] = [];
  for (const [key, ids] of repeatKeys) {
    if (ids.length >= repeatThreshold) {
      chronicKeys.push(key);
      for (const id of ids) {
        const entry = entries.find((candidate) => candidate.breachId === id);
        if (!entry?.commanderReviewRef?.trim()) {
          flag(lists.missingCommanderReviewEntries, id);
        }
      }
    }
  }
  const duplicateActiveKeys = [...activeKeys.entries()]
    .filter(([, count]) => count > 1)
    .map(([key]) => key);
  if (duplicateActiveKeys.length > 0) {
    for (const entry of entries) {
      if (
        OPEN_STATUSES.includes(entry.status) &&
        duplicateActiveKeys.includes(`${entry.obligationId}|${entry.occurrenceStartedAt}`)
      ) {
        blocked.add(entry.breachId);
      }
    }
  }
  const overloadedOwners = Object.entries(byOwner)
    .filter(([, count]) => count > maxOpenPerOwner)
    .map(([owner]) => owner);
  if (overloadedOwners.length > 0) {
    for (const entry of entries) {
      if (OPEN_STATUSES.includes(entry.status) && overloadedOwners.includes(entry.ownerSeat)) {
        blocked.add(entry.breachId);
      }
    }
  }

  for (const entry of entries) {
    if (!OPEN_STATUSES.includes(entry.status) && !blocked.has(entry.breachId)) {
      covered.add(entry.doorId);
    }
  }
  const coveredDoors = covered.size;
  const passed =
    entries.length > 0 &&
    blocked.size === 0 &&
    coveredDoors >= expectedDoors &&
    duplicateActiveKeys.length === 0 &&
    overloadedOwners.length === 0;

  return {
    passed,
    entries: entries.length,
    coveredDoors,
    expectedDoors,
    doorDelta: coveredDoors - expectedDoors,
    now: options.now,
    triageWindowDays,
    noticeWindowDays,
    cureDueSoonDays,
    repeatThreshold,
    maxOpenPerOwner,
    ...lists,
    duplicateActiveKeys,
    chronicKeys,
    overloadedOwners,
    byKind,
    bySeverity,
    byOwner,
    sendingEnabled: false,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertLicenseBreachClean(
  breach: LicenseBreach,
  entries: readonly LicenseBreachEntry[],
  options: LicenseBreachOptions,
): LicenseBreachVerdict {
  const verdict = judgeLicenseBreach(breach, entries, options);
  if (!verdict.passed) {
    throw new Error(
      `doors-license-breach-not-clean:open=${verdict.openEntries.length}:covered=${verdict.coveredDoors}/${verdict.expectedDoors}`,
    );
  }
  return verdict;
}

export function assertLicenseBreachSendAllowed(
  breach: LicenseBreach,
  breachId: string,
): never {
  assertEnabled(breach);
  throw new Error(`doors-license-breach-send-disabled:${breachId}`);
}

export function assertLicenseBreachPurchaseAllowed(
  breach: LicenseBreach,
  breachId: string,
): never {
  assertEnabled(breach);
  throw new Error(`doors-license-breach-purchase-disabled:price=null:${breachId}`);
}
