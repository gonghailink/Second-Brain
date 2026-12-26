// 意义引擎许可告警口径 · 新功能片(liudi-new-s4w125-1225 · 2026-12-25)
//
// 背景:监控片管义务有没有在被持续盯着,提醒片管到期前喊不
// 喊,升级片管违约案往上送;本片管「告警本身」独立成账——
// 一条许可告警从触发、通知、确认、升级,到解决/抑制/过期/
// 重开的完整生命周期:触发有没有实证、通知有没有超时、确认
// 有没有人接、超时有没有升级指挥官、解决有没有根因与证据、
// 抑制有没有批准与期限、反复横跳有没有立问题案。只判读,
// 不真发、不购许可、不碰 D1、不推仓。告警解决≠义务已履行≠
// 许可已购≠可售卖≠已送达≠闭环≠验收;付费类告警只许停报
// 止损,本片永不清付费账,price=null。
//
// 口径:
// - 违约十类与义务/违约/治愈/整改/有效性/监控片同登记,类
//   外抛;严重度四级,级外抛。状态八态 raised/notified/
//   acknowledged/escalated/resolved/suppressed/expired/
//   reopened,状态外抛;只有 resolved 且无挡因算覆盖——刚
//   触发、已通知、已确认、已升级、被抑制、已过期、被重开,
//   全都不算「告警已清」,不拿确认冒充解决。
// - 触发分五类登记 threshold/terms-change/expiry-proximity/
//   audit-finding/manual,类外抛。threshold 触发须信号八类
//   (与监控片同登记、极性写死)+阈值+观测全齐且真破线,
//   没破线拉告警列 inconsistent(假告警),阈值未注入列
//   missingThresholdEntries 不垫判定,观测缺失列
//   missingObservationEntries;方向报反列 inconsistent;
//   比率类信号值域 0..1,越界抛。非 threshold 触发须
//   triggerEvidenceRef,缺列 missingTriggerEntries。
// - 来源与去重:sourceMonitoringRef 必填,缺列
//   missingSourceEntries——无来源的告警不采信。dedupKey
//   必填,同 dedupKey 未解决告警重复逐键点名
//   duplicateOpenKeys 不双计。occurrenceCount 须为正整数;
//   达可配横跳线(默认 5 次)须 problemRef 立问题案,缺列
//   flappingEntries——反复触发只确认不治根等于没处理。
// - 通知时限按严重度分档:raised 起须在可配通知时限内
//   notified(critical 默认 15 分钟/high 60/medium 240/
//   low 1440),notified 及以后状态须 notifiedAt+
//   notifiedSeats 非空+notificationEvidenceRef 全齐,缺列
//   missingNotificationEntries;通知迟到或 raised 超时未
//   通知列 lateNotificationEntries。high/critical 通知席
//   须含 commander,缺列 inconsistent。
// - 确认时限按严重度分档:raised 起须在可配确认时限内
//   acknowledged(critical 默认 30 分钟/high 120/medium
//   480/low 2880),acknowledged 及以后须 acknowledgedBySeat
//   +acknowledgedAt 全齐,缺列 missingAckEntries;确认迟到
//   或未确认超时列 lateAckEntries。确认人不得是 raisedBySeat
//   (自拉自确认);high/critical 确认只许 commander。
// - 升级有据:escalated 须 escalatedToSeat+escalatedAt+
//   escalationEvidenceRef+escalationReasonRef 全齐,缺列
//   missingEscalationEntries;high/critical 升级只许升到
//   commander。确认超时仍未升级(escalatedToSeat 非
//   commander 或缺证据)列 missingEscalationEntries——超时
//   无人接不许静默挂着。
// - 解决须根因实证:resolved 须 resolvedAt+resolutionRef+
//   resolutionEvidenceRef+rootCauseRef 全齐,缺列
//   missingResolutionEntries;解决时刻不早于触发/确认。
//   解决后又触发须走 reopened 并带 reopenEvidenceRef+
//   reopenedAt,缺列 missingReopenEntries;reopened 不算
//   覆盖,重开次数达可配线(默认 3)须 problemRef,缺列
//   flappingEntries。
// - 抑制有界:suppressed 须 suppressionReasonRef+
//   suppressionApprovedBySeat+suppressedUntilAt 全齐,缺列
//   missingSuppressionEntries;批准人不得是 ownerSeat(自批
//   自抑),high/critical 抑制只许 commander 批准;抑制时长
//   超可配上限(默认 7 天)列 suppressionTooLongEntries;
//   suppressedUntilAt 已过列 suppressionExpiredEntries——
//   抑制过期不自动解决,须重新批准或恢复处理。expired
//   状态列 expiredEntries,告警过期未解决恒挡,不许靠过期
//   清账。
// - 三席分开与独立核验:ownerSeat/responderSeat/verifierSeat
//   两两不得相同(自处理自核);resolved 须 verifiedBySeat
//   等于登记 verifierSeat+verifiedAt+verificationEvidenceRef,
//   代核验/自验列 inconsistent/missingVerificationEntries;
//   核验距今超可配上限(默认 90 天)列 staleEntries——去年
//   核过解决不冒充今年已清。high/critical 核验只许
//   commander。james 非日常席、未知席逐件点名。席位只认
//   commander/liudi/S1..S6,raisedBySeat 另许 system。
// - 当事人双明:obligorType 只认 team/user/downstream,
//   obligeeRef 必填;告警责任转嫁 user/downstream 须
//   disclosureRef,未披露列 undisclosedEntries。
// - 付费停报:fee 类 amount 恒须 null,paymentExecuted/
//   purchaseExecuted 逐件点名 purchaseForbiddenEntries;fee
//   自报 resolved 列 inconsistent+feePendingEntries——付费
//   账告警解决不了清账,只能止损停报等裁定/豁免。fee-meter
//   信号只许 fee 类、fee 类 threshold 触发只许 fee-meter
//   信号,错配列 inconsistent。sellableClaimed 而未覆盖列
//   sellableUnprovenEntries,price 仍 null。
// - 负荷:责任席未解决告警负荷封顶可配(默认 60),超限逐席
//   点名 overloadedOwners。byKind/bySeverity/byOwner/
//   byStatus/byTrigger 报数。
// - 覆盖对账:有 resolved 且无挡因的门算已覆盖,锚点 208 可
//   注入、差额如实报 doorDelta;空集恒不通过——没有告警账
//   登记不等于没有告警。
// - 私购恒禁、真发恒禁:purchasingEnabled=false、
//   sendingEnabled=false,断言恒抛。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseAlertingKind =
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
export type LicenseAlertingSeverity = 'low' | 'medium' | 'high' | 'critical';
export type LicenseAlertingStatus =
  | 'raised'
  | 'notified'
  | 'acknowledged'
  | 'escalated'
  | 'resolved'
  | 'suppressed'
  | 'expired'
  | 'reopened';
export type LicenseAlertingTrigger =
  | 'threshold'
  | 'terms-change'
  | 'expiry-proximity'
  | 'audit-finding'
  | 'manual';
export type LicenseAlertingSignal =
  | 'usage-volume'
  | 'attribution-presence-rate'
  | 'notice-integrity-rate'
  | 'distribution-scope'
  | 'expiry-proximity-days'
  | 'terms-change-count'
  | 'audit-event-coverage-rate'
  | 'fee-meter';
export type LicenseAlertingDirection = 'lower-is-better' | 'higher-is-better';
export type LicenseAlertingObligor = 'team' | 'user' | 'downstream';

const KINDS: ReadonlySet<string> = new Set([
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
]);
const SEVERITIES: ReadonlySet<string> = new Set(['low', 'medium', 'high', 'critical']);
const STATUSES: ReadonlySet<string> = new Set([
  'raised',
  'notified',
  'acknowledged',
  'escalated',
  'resolved',
  'suppressed',
  'expired',
  'reopened',
]);
const TRIGGERS: ReadonlySet<string> = new Set([
  'threshold',
  'terms-change',
  'expiry-proximity',
  'audit-finding',
  'manual',
]);
const SIGNAL_DIRECTION: Readonly<Record<string, LicenseAlertingDirection>> = {
  'usage-volume': 'lower-is-better',
  'attribution-presence-rate': 'higher-is-better',
  'notice-integrity-rate': 'higher-is-better',
  'distribution-scope': 'lower-is-better',
  'expiry-proximity-days': 'lower-is-better',
  'terms-change-count': 'lower-is-better',
  'audit-event-coverage-rate': 'higher-is-better',
  'fee-meter': 'lower-is-better',
};
const RATE_SIGNALS: ReadonlySet<string> = new Set([
  'attribution-presence-rate',
  'notice-integrity-rate',
  'audit-event-coverage-rate',
]);
const DIRECTIONS: ReadonlySet<string> = new Set(['lower-is-better', 'higher-is-better']);
const OBLIGORS: ReadonlySet<string> = new Set(['team', 'user', 'downstream']);
const SEATS: ReadonlySet<string> = new Set([
  'commander',
  'liudi',
  'S1',
  'S2',
  'S3',
  'S4',
  'S5',
  'S6',
]);

export interface LicenseAlertingEntry {
  alertId: string;
  doorId: string;
  obligationId: string;
  kind: LicenseAlertingKind;
  severity: LicenseAlertingSeverity;
  status: LicenseAlertingStatus;
  triggerKind: LicenseAlertingTrigger;
  licenseRef: string;
  clauseRef: string;
  obligorType: LicenseAlertingObligor;
  obligeeRef: string;
  disclosureRef?: string;
  sourceMonitoringRef?: string;
  dedupKey?: string;
  occurrenceCount: number;
  reopenCount?: number;
  problemRef?: string;
  signalKind?: LicenseAlertingSignal;
  direction?: LicenseAlertingDirection;
  thresholdValue?: number | null;
  observedValue?: number;
  triggerEvidenceRef?: string;
  raisedBySeat: string;
  raisedAt: string;
  firstSeenAt?: string;
  lastSeenAt?: string;
  notifiedAt?: string;
  notifiedSeats?: string[];
  notificationEvidenceRef?: string;
  acknowledgedBySeat?: string;
  acknowledgedAt?: string;
  escalatedToSeat?: string;
  escalatedAt?: string;
  escalationEvidenceRef?: string;
  escalationReasonRef?: string;
  resolvedAt?: string;
  resolutionRef?: string;
  resolutionEvidenceRef?: string;
  rootCauseRef?: string;
  reopenedAt?: string;
  reopenEvidenceRef?: string;
  suppressionReasonRef?: string;
  suppressionApprovedBySeat?: string;
  suppressedUntilAt?: string;
  ownerSeat: string;
  responderSeat: string;
  verifierSeat: string;
  verifiedBySeat?: string;
  verifiedAt?: string;
  verificationEvidenceRef?: string;
  sellableClaimed?: boolean;
  amount?: number | null;
  paymentExecuted?: boolean;
  purchaseExecuted?: boolean;
}

export interface LicenseAlertingOptions {
  now: string;
  notifySlaMinutes?: Partial<Record<LicenseAlertingSeverity, number>>;
  ackSlaMinutes?: Partial<Record<LicenseAlertingSeverity, number>>;
  flapOccurrenceThreshold?: number;
  flapReopenThreshold?: number;
  maxSuppressionDays?: number;
  maxVerificationAgeDays?: number;
  maxOpenPerOwner?: number;
  expectedDoors?: number;
}

export interface LicenseAlertingVerdict {
  passed: boolean;
  entries: number;
  coveredDoors: number;
  expectedDoors: number;
  doorDelta: number;
  now: string;
  notifySlaMinutes: Record<LicenseAlertingSeverity, number>;
  ackSlaMinutes: Record<LicenseAlertingSeverity, number>;
  flapOccurrenceThreshold: number;
  flapReopenThreshold: number;
  maxSuppressionDays: number;
  maxVerificationAgeDays: number;
  maxOpenPerOwner: number;
  raisedEntries: string[];
  notifiedEntries: string[];
  acknowledgedEntries: string[];
  escalatedEntries: string[];
  resolvedEntries: string[];
  suppressedEntries: string[];
  expiredEntries: string[];
  reopenedEntries: string[];
  openEntries: string[];
  lateNotificationEntries: string[];
  lateAckEntries: string[];
  flappingEntries: string[];
  suppressionTooLongEntries: string[];
  suppressionExpiredEntries: string[];
  staleEntries: string[];
  feePendingEntries: string[];
  sellableUnprovenEntries: string[];
  inconsistentEntries: string[];
  missingSourceEntries: string[];
  missingTriggerEntries: string[];
  missingThresholdEntries: string[];
  missingObservationEntries: string[];
  missingNotificationEntries: string[];
  missingAckEntries: string[];
  missingEscalationEntries: string[];
  missingResolutionEntries: string[];
  missingReopenEntries: string[];
  missingSuppressionEntries: string[];
  missingVerificationEntries: string[];
  missingPartyEntries: string[];
  undisclosedEntries: string[];
  jamesRoutineEntries: string[];
  unknownSeatEntries: string[];
  duplicateOpenKeys: string[];
  overloadedOwners: string[];
  byKind: Record<string, number>;
  bySeverity: Record<string, number>;
  byOwner: Record<string, number>;
  byStatus: Record<string, number>;
  byTrigger: Record<string, number>;
  purchaseForbiddenEntries: string[];
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseAlerting {
  enabled: boolean;
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const LICENSE_ALERTING_SNAPSHOT = {
  at: '2026-12-25T17:59:30+08:00',
  overviewDoors: 208,
  defaultNotifySlaMinutes: { critical: 15, high: 60, medium: 240, low: 1440 },
  defaultAckSlaMinutes: { critical: 30, high: 120, medium: 480, low: 2880 },
  defaultFlapOccurrenceThreshold: 5,
  defaultFlapReopenThreshold: 3,
  defaultMaxSuppressionDays: 7,
  defaultMaxVerificationAgeDays: 90,
  defaultMaxOpenPerOwner: 60,
  sendingEnabled: false,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseAlerting(enabled = false): LicenseAlerting {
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

function assertEnabled(alerting: LicenseAlerting): void {
  if (!alerting.enabled) throw new Error('doors-license-alerting-disabled');
}

function parseRequired(value: string, id: string, field: string): number {
  const ms = Date.parse(value ?? '');
  if (!value?.trim() || Number.isNaN(ms)) {
    throw new Error(`doors-license-alerting-bad-${field}:${id}:${String(value)}`);
  }
  return ms;
}

function parseOptional(value: string | undefined, id: string, field: string): number | null {
  if (!value?.trim()) return null;
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) throw new Error(`doors-license-alerting-bad-${field}:${id}:${value}`);
  return ms;
}

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

export function judgeLicenseAlerting(
  alerting: LicenseAlerting,
  entries: readonly LicenseAlertingEntry[],
  options: LicenseAlertingOptions,
): LicenseAlertingVerdict {
  assertEnabled(alerting);
  const nowMs = Date.parse(options.now ?? '');
  if (!options.now?.trim() || Number.isNaN(nowMs)) {
    throw new Error(`doors-license-alerting-bad-now:${String(options.now)}`);
  }
  const snap = LICENSE_ALERTING_SNAPSHOT;
  const notifySlaMinutes: Record<LicenseAlertingSeverity, number> = {
    ...snap.defaultNotifySlaMinutes,
    ...(options.notifySlaMinutes ?? {}),
  };
  const ackSlaMinutes: Record<LicenseAlertingSeverity, number> = {
    ...snap.defaultAckSlaMinutes,
    ...(options.ackSlaMinutes ?? {}),
  };
  const flapOccurrenceThreshold =
    options.flapOccurrenceThreshold ?? snap.defaultFlapOccurrenceThreshold;
  const flapReopenThreshold = options.flapReopenThreshold ?? snap.defaultFlapReopenThreshold;
  const maxSuppressionDays = options.maxSuppressionDays ?? snap.defaultMaxSuppressionDays;
  const maxVerificationAgeDays =
    options.maxVerificationAgeDays ?? snap.defaultMaxVerificationAgeDays;
  const maxOpenPerOwner = options.maxOpenPerOwner ?? snap.defaultMaxOpenPerOwner;
  const expectedDoors = options.expectedDoors ?? snap.overviewDoors;
  for (const [name, value] of [
    ['flapOccurrenceThreshold', flapOccurrenceThreshold],
    ['flapReopenThreshold', flapReopenThreshold],
    ['maxSuppressionDays', maxSuppressionDays],
    ['maxVerificationAgeDays', maxVerificationAgeDays],
    ['maxOpenPerOwner', maxOpenPerOwner],
    ['expectedDoors', expectedDoors],
    ...Object.entries(notifySlaMinutes).map(([k, v]) => [`notifySlaMinutes.${k}`, v] as const),
    ...Object.entries(ackSlaMinutes).map(([k, v]) => [`ackSlaMinutes.${k}`, v] as const),
  ] as const) {
    if (!Number.isFinite(value) || value < 0) {
      throw new Error(`doors-license-alerting-bad-option:${name}:${String(value)}`);
    }
  }

  const verdict: LicenseAlertingVerdict = {
    passed: false,
    entries: entries.length,
    coveredDoors: 0,
    expectedDoors,
    doorDelta: 0,
    now: options.now,
    notifySlaMinutes,
    ackSlaMinutes,
    flapOccurrenceThreshold,
    flapReopenThreshold,
    maxSuppressionDays,
    maxVerificationAgeDays,
    maxOpenPerOwner,
    raisedEntries: [],
    notifiedEntries: [],
    acknowledgedEntries: [],
    escalatedEntries: [],
    resolvedEntries: [],
    suppressedEntries: [],
    expiredEntries: [],
    reopenedEntries: [],
    openEntries: [],
    lateNotificationEntries: [],
    lateAckEntries: [],
    flappingEntries: [],
    suppressionTooLongEntries: [],
    suppressionExpiredEntries: [],
    staleEntries: [],
    feePendingEntries: [],
    sellableUnprovenEntries: [],
    inconsistentEntries: [],
    missingSourceEntries: [],
    missingTriggerEntries: [],
    missingThresholdEntries: [],
    missingObservationEntries: [],
    missingNotificationEntries: [],
    missingAckEntries: [],
    missingEscalationEntries: [],
    missingResolutionEntries: [],
    missingReopenEntries: [],
    missingSuppressionEntries: [],
    missingVerificationEntries: [],
    missingPartyEntries: [],
    undisclosedEntries: [],
    jamesRoutineEntries: [],
    unknownSeatEntries: [],
    duplicateOpenKeys: [],
    overloadedOwners: [],
    byKind: {},
    bySeverity: {},
    byOwner: {},
    byStatus: {},
    byTrigger: {},
    purchaseForbiddenEntries: [],
    sendingEnabled: false,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
  const push = (list: string[], id: string) => {
    if (!list.includes(id)) list.push(id);
  };
  const bump = (record: Record<string, number>, key: string) => {
    record[key] = (record[key] ?? 0) + 1;
  };

  const seenIds = new Set<string>();
  const openKeys = new Map<string, number>();
  const openByOwner = new Map<string, number>();
  const covered = new Set<string>();

  for (const entry of entries) {
    const id = entry.alertId;
    if (!id?.trim()) throw new Error('doors-license-alerting-bad-alertId');
    if (seenIds.has(id)) throw new Error(`doors-license-alerting-duplicate-id:${id}`);
    seenIds.add(id);
    if (!KINDS.has(entry.kind)) throw new Error(`doors-license-alerting-bad-kind:${id}:${entry.kind}`);
    if (!SEVERITIES.has(entry.severity))
      throw new Error(`doors-license-alerting-bad-severity:${id}:${entry.severity}`);
    if (!STATUSES.has(entry.status))
      throw new Error(`doors-license-alerting-bad-status:${id}:${entry.status}`);
    if (!TRIGGERS.has(entry.triggerKind))
      throw new Error(`doors-license-alerting-bad-trigger:${id}:${entry.triggerKind}`);
    if (entry.signalKind !== undefined && !(entry.signalKind in SIGNAL_DIRECTION))
      throw new Error(`doors-license-alerting-bad-signal:${id}:${entry.signalKind}`);
    if (entry.direction !== undefined && !DIRECTIONS.has(entry.direction))
      throw new Error(`doors-license-alerting-bad-direction:${id}:${entry.direction}`);
    if (!OBLIGORS.has(entry.obligorType))
      throw new Error(`doors-license-alerting-bad-obligor:${id}:${entry.obligorType}`);
    if (!Number.isInteger(entry.occurrenceCount) || entry.occurrenceCount < 1)
      throw new Error(`doors-license-alerting-bad-occurrenceCount:${id}`);
    if (
      entry.reopenCount !== undefined &&
      (!Number.isInteger(entry.reopenCount) || entry.reopenCount < 0)
    )
      throw new Error(`doors-license-alerting-bad-reopenCount:${id}`);
    for (const [field, value] of [
      ['thresholdValue', entry.thresholdValue],
      ['observedValue', entry.observedValue],
    ] as const) {
      if (value !== undefined && value !== null && !Number.isFinite(value))
        throw new Error(`doors-license-alerting-bad-${field}:${id}`);
    }
    if (entry.signalKind && RATE_SIGNALS.has(entry.signalKind)) {
      for (const value of [entry.thresholdValue, entry.observedValue]) {
        if (value !== undefined && value !== null && (value < 0 || value > 1))
          throw new Error(`doors-license-alerting-rate-out-of-range:${id}:${value}`);
      }
    }

    bump(verdict.byKind, entry.kind);
    bump(verdict.bySeverity, entry.severity);
    bump(verdict.byOwner, entry.ownerSeat);
    bump(verdict.byStatus, entry.status);
    bump(verdict.byTrigger, entry.triggerKind);

    const raisedMs = parseRequired(entry.raisedAt, id, 'raisedAt');
    const firstSeenMs = parseOptional(entry.firstSeenAt, id, 'firstSeenAt');
    const lastSeenMs = parseOptional(entry.lastSeenAt, id, 'lastSeenAt');
    const notifiedMs = parseOptional(entry.notifiedAt, id, 'notifiedAt');
    const acknowledgedMs = parseOptional(entry.acknowledgedAt, id, 'acknowledgedAt');
    const escalatedMs = parseOptional(entry.escalatedAt, id, 'escalatedAt');
    const resolvedMs = parseOptional(entry.resolvedAt, id, 'resolvedAt');
    const reopenedMs = parseOptional(entry.reopenedAt, id, 'reopenedAt');
    const suppressedUntilMs = parseOptional(entry.suppressedUntilAt, id, 'suppressedUntilAt');
    const verifiedMs = parseOptional(entry.verifiedAt, id, 'verifiedAt');

    let blocked = false;
    const block = (list: string[]) => {
      push(list, id);
      blocked = true;
    };

    if (entry.status === 'raised') push(verdict.raisedEntries, id);
    if (entry.status === 'notified') push(verdict.notifiedEntries, id);
    if (entry.status === 'acknowledged') push(verdict.acknowledgedEntries, id);
    if (entry.status === 'escalated') push(verdict.escalatedEntries, id);
    if (entry.status === 'resolved') push(verdict.resolvedEntries, id);
    if (entry.status === 'suppressed') push(verdict.suppressedEntries, id);
    if (entry.status === 'expired') push(verdict.expiredEntries, id);
    if (entry.status === 'reopened') push(verdict.reopenedEntries, id);
    if (entry.status !== 'resolved') blocked = true;
    const open = entry.status !== 'resolved';
    if (open) {
      push(verdict.openEntries, id);
      openByOwner.set(entry.ownerSeat, (openByOwner.get(entry.ownerSeat) ?? 0) + 1);
      if (entry.dedupKey?.trim())
        openKeys.set(entry.dedupKey, (openKeys.get(entry.dedupKey) ?? 0) + 1);
    }

    // 席位账:三席分开,raisedBySeat 另许 system
    for (const seat of [
      entry.ownerSeat,
      entry.responderSeat,
      entry.verifierSeat,
      entry.acknowledgedBySeat,
      entry.escalatedToSeat,
      entry.suppressionApprovedBySeat,
      entry.verifiedBySeat,
      ...(entry.notifiedSeats ?? []),
    ]) {
      if (!seat) continue;
      if (seat === 'james') block(verdict.jamesRoutineEntries);
      else if (!SEATS.has(seat)) block(verdict.unknownSeatEntries);
    }
    if (entry.raisedBySeat === 'james') block(verdict.jamesRoutineEntries);
    else if (entry.raisedBySeat !== 'system' && !SEATS.has(entry.raisedBySeat))
      block(verdict.unknownSeatEntries);
    if (
      entry.ownerSeat === entry.responderSeat ||
      entry.ownerSeat === entry.verifierSeat ||
      entry.responderSeat === entry.verifierSeat
    )
      block(verdict.inconsistentEntries);

    // 当事人双明
    if (!entry.obligeeRef?.trim() || !entry.licenseRef?.trim() || !entry.clauseRef?.trim())
      block(verdict.missingPartyEntries);
    if (entry.obligorType !== 'team' && !entry.disclosureRef?.trim())
      block(verdict.undisclosedEntries);

    // 来源与去重
    if (!entry.sourceMonitoringRef?.trim() || !entry.dedupKey?.trim())
      block(verdict.missingSourceEntries);

    // 触发实证
    if (entry.triggerKind === 'threshold') {
      if (!entry.signalKind || !entry.direction) block(verdict.missingTriggerEntries);
      if (entry.thresholdValue === undefined || entry.thresholdValue === null)
        block(verdict.missingThresholdEntries);
      if (entry.observedValue === undefined) block(verdict.missingObservationEntries);
      if (entry.signalKind && entry.direction) {
        if (SIGNAL_DIRECTION[entry.signalKind] !== entry.direction)
          block(verdict.inconsistentEntries);
        if ((entry.signalKind === 'fee-meter') !== (entry.kind === 'fee'))
          block(verdict.inconsistentEntries);
      }
      if (
        entry.direction &&
        entry.thresholdValue !== undefined &&
        entry.thresholdValue !== null &&
        entry.observedValue !== undefined
      ) {
        const breached =
          entry.direction === 'lower-is-better'
            ? entry.observedValue > entry.thresholdValue
            : entry.observedValue < entry.thresholdValue;
        if (!breached) block(verdict.inconsistentEntries);
      }
    } else if (!entry.triggerEvidenceRef?.trim()) {
      block(verdict.missingTriggerEntries);
    }

    // 横跳立问题案
    if (entry.occurrenceCount >= flapOccurrenceThreshold && !entry.problemRef?.trim())
      block(verdict.flappingEntries);
    if ((entry.reopenCount ?? 0) >= flapReopenThreshold && !entry.problemRef?.trim())
      block(verdict.flappingEntries);

    // 时序只进不退
    if (firstSeenMs !== null && firstSeenMs > raisedMs) block(verdict.inconsistentEntries);
    if (lastSeenMs !== null && lastSeenMs < raisedMs) block(verdict.inconsistentEntries);
    if (notifiedMs !== null && notifiedMs < raisedMs) block(verdict.inconsistentEntries);
    if (acknowledgedMs !== null && acknowledgedMs < raisedMs) block(verdict.inconsistentEntries);
    if (escalatedMs !== null && escalatedMs < raisedMs) block(verdict.inconsistentEntries);
    if (resolvedMs !== null && resolvedMs < raisedMs) block(verdict.inconsistentEntries);
    if (resolvedMs !== null && acknowledgedMs !== null && resolvedMs < acknowledgedMs)
      block(verdict.inconsistentEntries);
    if (reopenedMs !== null && resolvedMs !== null && reopenedMs < resolvedMs)
      block(verdict.inconsistentEntries);
    for (const ms of [
      raisedMs,
      firstSeenMs,
      lastSeenMs,
      notifiedMs,
      acknowledgedMs,
      escalatedMs,
      resolvedMs,
      reopenedMs,
      verifiedMs,
    ]) {
      if (ms !== null && ms > nowMs) block(verdict.inconsistentEntries);
    }

    // 通知:时限分档
    const notifySla = notifySlaMinutes[entry.severity];
    const beyondRaised = entry.status !== 'raised';
    if (beyondRaised) {
      if (
        notifiedMs === null ||
        !entry.notifiedSeats?.length ||
        !entry.notificationEvidenceRef?.trim()
      )
        block(verdict.missingNotificationEntries);
    }
    if (notifiedMs !== null && notifiedMs - raisedMs > notifySla * MINUTE_MS)
      block(verdict.lateNotificationEntries);
    if (entry.status === 'raised' && nowMs - raisedMs > notifySla * MINUTE_MS)
      block(verdict.lateNotificationEntries);
    if (
      (entry.severity === 'high' || entry.severity === 'critical') &&
      entry.notifiedSeats?.length &&
      !entry.notifiedSeats.includes('commander')
    )
      block(verdict.inconsistentEntries);

    // 确认:时限分档
    const ackSla = ackSlaMinutes[entry.severity];
    const beyondNotified =
      entry.status === 'acknowledged' ||
      entry.status === 'escalated' ||
      entry.status === 'resolved' ||
      entry.status === 'reopened';
    if (beyondNotified) {
      if (!entry.acknowledgedBySeat?.trim() || acknowledgedMs === null)
        block(verdict.missingAckEntries);
    }
    if (acknowledgedMs !== null && acknowledgedMs - raisedMs > ackSla * MINUTE_MS)
      block(verdict.lateAckEntries);
    const ackOverdue =
      acknowledgedMs === null &&
      entry.status !== 'resolved' &&
      entry.status !== 'suppressed' &&
      nowMs - raisedMs > ackSla * MINUTE_MS;
    if (ackOverdue) block(verdict.lateAckEntries);
    if (entry.acknowledgedBySeat && entry.acknowledgedBySeat === entry.raisedBySeat)
      block(verdict.inconsistentEntries);
    if (
      (entry.severity === 'high' || entry.severity === 'critical') &&
      entry.acknowledgedBySeat &&
      entry.acknowledgedBySeat !== 'commander'
    )
      block(verdict.inconsistentEntries);

    // 升级:超时未升级恒挡
    if (entry.status === 'escalated') {
      if (
        !entry.escalatedToSeat?.trim() ||
        escalatedMs === null ||
        !entry.escalationEvidenceRef?.trim() ||
        !entry.escalationReasonRef?.trim()
      )
        block(verdict.missingEscalationEntries);
    }
    if (
      (entry.severity === 'high' || entry.severity === 'critical') &&
      entry.escalatedToSeat &&
      entry.escalatedToSeat !== 'commander'
    )
      block(verdict.inconsistentEntries);
    if (
      ackOverdue &&
      (entry.escalatedToSeat !== 'commander' || !entry.escalationEvidenceRef?.trim())
    )
      block(verdict.missingEscalationEntries);

    // 解决须根因实证
    if (entry.status === 'resolved' || entry.status === 'reopened') {
      if (
        resolvedMs === null ||
        !entry.resolutionRef?.trim() ||
        !entry.resolutionEvidenceRef?.trim() ||
        !entry.rootCauseRef?.trim()
      )
        block(verdict.missingResolutionEntries);
    }
    if (entry.status === 'reopened') {
      if (reopenedMs === null || !entry.reopenEvidenceRef?.trim())
        block(verdict.missingReopenEntries);
    }

    // 抑制有界/过期不自动解决
    if (entry.status === 'suppressed') {
      if (
        !entry.suppressionReasonRef?.trim() ||
        !entry.suppressionApprovedBySeat?.trim() ||
        suppressedUntilMs === null
      )
        block(verdict.missingSuppressionEntries);
      if (entry.suppressionApprovedBySeat && entry.suppressionApprovedBySeat === entry.ownerSeat)
        block(verdict.inconsistentEntries);
      if (
        (entry.severity === 'high' || entry.severity === 'critical') &&
        entry.suppressionApprovedBySeat &&
        entry.suppressionApprovedBySeat !== 'commander'
      )
        block(verdict.inconsistentEntries);
      if (
        suppressedUntilMs !== null &&
        suppressedUntilMs - raisedMs > maxSuppressionDays * DAY_MS
      )
        block(verdict.suppressionTooLongEntries);
      if (suppressedUntilMs !== null && suppressedUntilMs <= nowMs)
        block(verdict.suppressionExpiredEntries);
    }
    if (entry.status === 'expired') block(verdict.expiredEntries);

    // 独立核验
    if (entry.status === 'resolved') {
      if (!entry.verifiedBySeat?.trim() || verifiedMs === null || !entry.verificationEvidenceRef?.trim())
        block(verdict.missingVerificationEntries);
      if (entry.verifiedBySeat && entry.verifiedBySeat !== entry.verifierSeat)
        block(verdict.inconsistentEntries);
      if (
        entry.verifiedBySeat &&
        (entry.verifiedBySeat === entry.ownerSeat || entry.verifiedBySeat === entry.responderSeat)
      )
        block(verdict.inconsistentEntries);
      if (
        (entry.severity === 'high' || entry.severity === 'critical') &&
        entry.verifiedBySeat &&
        entry.verifiedBySeat !== 'commander'
      )
        block(verdict.inconsistentEntries);
    }
    if (verifiedMs !== null && nowMs - verifiedMs > maxVerificationAgeDays * DAY_MS)
      block(verdict.staleEntries);

    // 付费停报
    if (entry.paymentExecuted || entry.purchaseExecuted) block(verdict.purchaseForbiddenEntries);
    if (entry.kind === 'fee') {
      block(verdict.feePendingEntries);
      if (entry.amount !== null && entry.amount !== undefined)
        block(verdict.inconsistentEntries);
      if (entry.status === 'resolved') block(verdict.inconsistentEntries);
    }
    if (entry.sellableClaimed && entry.status !== 'resolved')
      block(verdict.sellableUnprovenEntries);
    if (entry.sellableClaimed && blocked) block(verdict.sellableUnprovenEntries);

    if (entry.status === 'resolved' && !blocked) covered.add(entry.doorId);
  }

  for (const [key, count] of openKeys) {
    if (count > 1) verdict.duplicateOpenKeys.push(key);
  }
  for (const [owner, count] of openByOwner) {
    if (count > maxOpenPerOwner) verdict.overloadedOwners.push(owner);
  }

  verdict.coveredDoors = covered.size;
  verdict.doorDelta = expectedDoors - covered.size;

  const blockingLists = [
    verdict.raisedEntries,
    verdict.notifiedEntries,
    verdict.acknowledgedEntries,
    verdict.escalatedEntries,
    verdict.suppressedEntries,
    verdict.expiredEntries,
    verdict.reopenedEntries,
    verdict.lateNotificationEntries,
    verdict.lateAckEntries,
    verdict.flappingEntries,
    verdict.suppressionTooLongEntries,
    verdict.suppressionExpiredEntries,
    verdict.staleEntries,
    verdict.feePendingEntries,
    verdict.sellableUnprovenEntries,
    verdict.inconsistentEntries,
    verdict.missingSourceEntries,
    verdict.missingTriggerEntries,
    verdict.missingThresholdEntries,
    verdict.missingObservationEntries,
    verdict.missingNotificationEntries,
    verdict.missingAckEntries,
    verdict.missingEscalationEntries,
    verdict.missingResolutionEntries,
    verdict.missingReopenEntries,
    verdict.missingSuppressionEntries,
    verdict.missingVerificationEntries,
    verdict.missingPartyEntries,
    verdict.undisclosedEntries,
    verdict.jamesRoutineEntries,
    verdict.unknownSeatEntries,
    verdict.purchaseForbiddenEntries,
  ];
  verdict.passed =
    entries.length > 0 &&
    verdict.resolvedEntries.length === entries.length &&
    blockingLists.every((list) => list.length === 0) &&
    verdict.duplicateOpenKeys.length === 0 &&
    verdict.overloadedOwners.length === 0;
  return verdict;
}

export function assertLicenseAlertingClean(
  alerting: LicenseAlerting,
  entries: readonly LicenseAlertingEntry[],
  options: LicenseAlertingOptions,
): LicenseAlertingVerdict {
  const verdict = judgeLicenseAlerting(alerting, entries, options);
  if (!verdict.passed) {
    throw new Error(
      `doors-license-alerting-not-clean:resolved=${verdict.resolvedEntries.length}/${verdict.entries}` +
        `:open=${verdict.openEntries.length}` +
        `:lateAck=${verdict.lateAckEntries.length}` +
        `:inconsistent=${verdict.inconsistentEntries.length}` +
        `:covered=${verdict.coveredDoors}/${verdict.expectedDoors}`,
    );
  }
  return verdict;
}

export function assertLicenseAlertingSendAllowed(_alerting: LicenseAlerting, id: string): never {
  throw new Error(`doors-license-alerting-send-disabled:${id}`);
}

export function assertLicenseAlertingPurchaseAllowed(
  _alerting: LicenseAlerting,
  id: string,
): never {
  throw new Error(`doors-license-alerting-purchase-disabled:price=null:${id}`);
}
