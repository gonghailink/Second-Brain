// 意义引擎许可监控口径 · 新功能片(liudi-new-s4w124-1225 · 2026-12-25)
//
// 背景:有效性片管整改后一段观察窗测没测达标,审计片管一轮
// 审计查没查,提醒/日历片管到期前喊不喊;本片管「持续监控」
// 本身独立成账——每道门每类许可义务有没有在被持续盯着、检查
// 节奏够不够密、上次检查有没有逾期、心跳静默了没人知道、
// 阈值破了有没有告警、告警有没有人确认与升级、暂停监控有
// 没有批准与期限、退役有没有留痕。只判读,不真发、不购许可、
// 不碰 D1、不推仓。监控在跑≠义务已履行≠许可已购≠可售卖≠
// 已送达≠闭环≠验收;付费类监控只许停报止损,本片永不清付费
// 账,price=null。
//
// 口径:
// - 违约十类与义务/违约/治愈/整改/有效性片同登记,类外抛;
//   严重度四级,级外抛。状态七态 planned/active/degraded/
//   alerting/paused/silent/retired,状态外抛;只有 active 且
//   无挡因算覆盖——计划了、降级了、告警中、暂停了、静默了、
//   退役了,全都不算「在盯着」,不拿登记表冒充监控。
// - 信号八类固定登记且方向写死:usage-volume/
//   distribution-scope/expiry-proximity-days/terms-change-count/
//   fee-meter 越低越好,attribution-presence-rate/
//   notice-integrity-rate/audit-event-coverage-rate 越高越好;
//   direction 与信号极性不符列 inconsistent——不许把方向报反
//   把破线说成健康。比率类信号值域 0..1,越界抛。
// - 检查节奏按严重度封顶:cadenceMinutes 须为正数,超过可配
//   上限(默认 1440 分钟)列 cadenceTooSlowEntries;critical
//   另须不超可配上限(默认 60 分钟)、high 不超(默认 360
//   分钟)——高危义务一天查一次等于没盯。
// - 检查逾期与心跳静默分开判:active 须 lastCheckedAt+
//   checkEvidenceRef+dataSourceRef+ruleRef 全齐,缺件列
//   missingCheckEntries;距上次检查超过 cadence+可配宽限
//   (默认 60 分钟)或 nextDueAt 已过列 overdueCheckEntries;
//   lastHeartbeatAt 缺失或距今超可配静默上限(默认 1440
//   分钟)列 silentEntries——监控自己死了不许报健康。时序
//   只进不退:startedAt<=lastCheckedAt,nextDueAt 不早于
//   lastCheckedAt,任一未来时刻列 inconsistent。
// - 阈值事前登记、破线必告警:thresholdValue 未注入列
//   missingThresholdEntries 不垫判定;observedValue 缺失列
//   missingObservationEntries。按方向破线列
//   thresholdBreachEntries,破线却自报 active 列 inconsistent
//   ——破了线还报绿是假监控;alerting 却未破线同样
//   inconsistent(陈旧告警不许挂着充数)。
// - 告警确认与升级:alerting 须 alertRef+alertRaisedAt+
//   alertEvidenceRef 全齐,缺件列 missingAlertEntries;告警
//   超过可配确认时限(默认 240 分钟)无人确认列
//   unacknowledgedEntries,且须升级指挥官
//   (escalatedToSeat=commander+escalationEvidenceRef),未
//   升级列 missingEscalationEntries。确认人不得是 checkerSeat
//   (自拉自确认),确认时刻不早于告警时刻;high/critical
//   告警确认只许 commander。degraded 须 degradedReasonRef,
//   缺列 missingDegradedEntries。
// - 暂停有界:paused 须 pauseReasonRef+pauseApprovedBySeat+
//   pauseUntilAt 全齐,缺件列 missingPauseEntries;批准人不得
//   是 ownerSeat(自批自停),high/critical 暂停只许
//   commander 批准;pauseUntilAt 已过列 pauseExpiredEntries
//   ——暂停过期不自动复活,须重新批准或恢复 active 重查。
// - 退役留痕:retired 须 retiredAt+retirementEvidenceRef,
//   缺件列 missingRetirementEntries;退役不算覆盖,声称可
//   售卖列 sellableUnprovenEntries。
// - 三席分开与独立核验:ownerSeat/checkerSeat/verifierSeat
//   两两不得相同(自盯自核);active 须 verifiedBySeat 等于
//   登记 verifierSeat+verifiedAt+verificationEvidenceRef,
//   代核验/自验列 inconsistent/missingVerificationEntries;
//   核验距今超可配上限(默认 90 天)列 staleEntries——去年
//   核过监控在跑不冒充今年在跑。high/critical 核验只许
//   commander。james 非日常席、未知席逐件点名。席位只认
//   commander/liudi/S1..S6。
// - 当事人双明:obligorType 只认 team/user/downstream,
//   obligeeRef 必填;监控责任转嫁 user/downstream 须
//   disclosureRef,未披露列 undisclosedEntries。
// - 付费停报:fee 类 amount 恒须 null,paymentExecuted/
//   purchaseExecuted 逐件点名 purchaseForbiddenEntries;fee
//   自报 active 列 inconsistent+feePendingEntries——付费账
//   盯不出清账,只能止损停报等裁定/豁免。fee-meter 信号只
//   许 fee 类、fee 类只许 fee-meter 信号,错配列
//   inconsistent。sellableClaimed 而未覆盖列
//   sellableUnprovenEntries,price 仍 null。
// - 重复与负荷:同门同信号 active/degraded/alerting/paused/
//   silent 重复登记逐键点名 duplicateActiveKeys 不双计;
//   责任席在盯负荷封顶可配(默认 60),超限逐席点名
//   overloadedOwners。byKind/bySeverity/byOwner/byStatus/
//   bySignal 报数。
// - 覆盖对账:有 active 且无挡因的门算已覆盖,锚点 208 可
//   注入、差额如实报 doorDelta;空集恒不通过——没有监控账
//   登记不等于义务都在被盯着。
// - 私购恒禁、真发恒禁:purchasingEnabled=false、
//   sendingEnabled=false,断言恒抛。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseMonitoringKind =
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
export type LicenseMonitoringSeverity = 'low' | 'medium' | 'high' | 'critical';
export type LicenseMonitoringStatus =
  | 'planned'
  | 'active'
  | 'degraded'
  | 'alerting'
  | 'paused'
  | 'silent'
  | 'retired';
export type LicenseMonitoringSignal =
  | 'usage-volume'
  | 'attribution-presence-rate'
  | 'notice-integrity-rate'
  | 'distribution-scope'
  | 'expiry-proximity-days'
  | 'terms-change-count'
  | 'audit-event-coverage-rate'
  | 'fee-meter';
export type LicenseMonitoringDirection = 'lower-is-better' | 'higher-is-better';
export type LicenseMonitoringObligor = 'team' | 'user' | 'downstream';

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
  'planned',
  'active',
  'degraded',
  'alerting',
  'paused',
  'silent',
  'retired',
]);
const SIGNAL_DIRECTION: Readonly<Record<string, LicenseMonitoringDirection>> = {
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

export interface LicenseMonitoringEntry {
  monitoringId: string;
  doorId: string;
  obligationId: string;
  kind: LicenseMonitoringKind;
  severity: LicenseMonitoringSeverity;
  status: LicenseMonitoringStatus;
  licenseRef: string;
  clauseRef: string;
  obligorType: LicenseMonitoringObligor;
  obligeeRef: string;
  disclosureRef?: string;
  signalKind: LicenseMonitoringSignal;
  direction: LicenseMonitoringDirection;
  ruleRef?: string;
  dataSourceRef?: string;
  thresholdValue?: number | null;
  observedValue?: number;
  cadenceMinutes: number;
  startedAt: string;
  lastCheckedAt?: string;
  nextDueAt?: string;
  lastHeartbeatAt?: string;
  checkEvidenceRef?: string;
  alertRef?: string;
  alertRaisedAt?: string;
  alertEvidenceRef?: string;
  acknowledgedBySeat?: string;
  acknowledgedAt?: string;
  escalatedToSeat?: string;
  escalationEvidenceRef?: string;
  degradedReasonRef?: string;
  pauseReasonRef?: string;
  pauseApprovedBySeat?: string;
  pauseUntilAt?: string;
  retiredAt?: string;
  retirementEvidenceRef?: string;
  ownerSeat: string;
  checkerSeat: string;
  verifierSeat: string;
  verifiedBySeat?: string;
  verifiedAt?: string;
  verificationEvidenceRef?: string;
  sellableClaimed?: boolean;
  amount?: number | null;
  paymentExecuted?: boolean;
  purchaseExecuted?: boolean;
}

export interface LicenseMonitoringOptions {
  now: string;
  maxCadenceMinutes?: number;
  criticalMaxCadenceMinutes?: number;
  highMaxCadenceMinutes?: number;
  checkGraceMinutes?: number;
  maxSilenceMinutes?: number;
  alertAckSlaMinutes?: number;
  maxVerificationAgeDays?: number;
  maxOpenPerOwner?: number;
  expectedDoors?: number;
}

export interface LicenseMonitoringVerdict {
  passed: boolean;
  entries: number;
  coveredDoors: number;
  expectedDoors: number;
  doorDelta: number;
  now: string;
  maxCadenceMinutes: number;
  criticalMaxCadenceMinutes: number;
  highMaxCadenceMinutes: number;
  checkGraceMinutes: number;
  maxSilenceMinutes: number;
  alertAckSlaMinutes: number;
  maxVerificationAgeDays: number;
  maxOpenPerOwner: number;
  plannedEntries: string[];
  activeEntries: string[];
  degradedEntries: string[];
  alertingEntries: string[];
  pausedEntries: string[];
  silentStatusEntries: string[];
  retiredEntries: string[];
  openEntries: string[];
  cadenceTooSlowEntries: string[];
  overdueCheckEntries: string[];
  silentEntries: string[];
  thresholdBreachEntries: string[];
  unacknowledgedEntries: string[];
  missingEscalationEntries: string[];
  pauseExpiredEntries: string[];
  staleEntries: string[];
  feePendingEntries: string[];
  sellableUnprovenEntries: string[];
  inconsistentEntries: string[];
  missingCheckEntries: string[];
  missingThresholdEntries: string[];
  missingObservationEntries: string[];
  missingAlertEntries: string[];
  missingDegradedEntries: string[];
  missingPauseEntries: string[];
  missingRetirementEntries: string[];
  missingVerificationEntries: string[];
  missingPartyEntries: string[];
  undisclosedEntries: string[];
  jamesRoutineEntries: string[];
  unknownSeatEntries: string[];
  duplicateActiveKeys: string[];
  overloadedOwners: string[];
  byKind: Record<string, number>;
  bySeverity: Record<string, number>;
  byOwner: Record<string, number>;
  byStatus: Record<string, number>;
  bySignal: Record<string, number>;
  purchaseForbiddenEntries: string[];
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseMonitoring {
  enabled: boolean;
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const LICENSE_MONITORING_SNAPSHOT = {
  at: '2026-12-25T17:56:54+08:00',
  overviewDoors: 208,
  defaultMaxCadenceMinutes: 1440,
  defaultCriticalMaxCadenceMinutes: 60,
  defaultHighMaxCadenceMinutes: 360,
  defaultCheckGraceMinutes: 60,
  defaultMaxSilenceMinutes: 1440,
  defaultAlertAckSlaMinutes: 240,
  defaultMaxVerificationAgeDays: 90,
  defaultMaxOpenPerOwner: 60,
  sendingEnabled: false,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseMonitoring(enabled = false): LicenseMonitoring {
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

function assertEnabled(monitoring: LicenseMonitoring): void {
  if (!monitoring.enabled) throw new Error('doors-license-monitoring-disabled');
}

function parseRequired(value: string, id: string, field: string): number {
  const ms = Date.parse(value ?? '');
  if (!value?.trim() || Number.isNaN(ms)) {
    throw new Error(`doors-license-monitoring-bad-${field}:${id}:${String(value)}`);
  }
  return ms;
}

function parseOptional(value: string | undefined, id: string, field: string): number | null {
  if (!value?.trim()) return null;
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) throw new Error(`doors-license-monitoring-bad-${field}:${id}:${value}`);
  return ms;
}

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

export function judgeLicenseMonitoring(
  monitoring: LicenseMonitoring,
  entries: readonly LicenseMonitoringEntry[],
  options: LicenseMonitoringOptions,
): LicenseMonitoringVerdict {
  assertEnabled(monitoring);
  const nowMs = Date.parse(options.now ?? '');
  if (!options.now?.trim() || Number.isNaN(nowMs)) {
    throw new Error(`doors-license-monitoring-bad-now:${String(options.now)}`);
  }
  const snap = LICENSE_MONITORING_SNAPSHOT;
  const maxCadenceMinutes = options.maxCadenceMinutes ?? snap.defaultMaxCadenceMinutes;
  const criticalMaxCadenceMinutes =
    options.criticalMaxCadenceMinutes ?? snap.defaultCriticalMaxCadenceMinutes;
  const highMaxCadenceMinutes = options.highMaxCadenceMinutes ?? snap.defaultHighMaxCadenceMinutes;
  const checkGraceMinutes = options.checkGraceMinutes ?? snap.defaultCheckGraceMinutes;
  const maxSilenceMinutes = options.maxSilenceMinutes ?? snap.defaultMaxSilenceMinutes;
  const alertAckSlaMinutes = options.alertAckSlaMinutes ?? snap.defaultAlertAckSlaMinutes;
  const maxVerificationAgeDays =
    options.maxVerificationAgeDays ?? snap.defaultMaxVerificationAgeDays;
  const maxOpenPerOwner = options.maxOpenPerOwner ?? snap.defaultMaxOpenPerOwner;
  const expectedDoors = options.expectedDoors ?? snap.overviewDoors;
  for (const [name, value] of [
    ['maxCadenceMinutes', maxCadenceMinutes],
    ['criticalMaxCadenceMinutes', criticalMaxCadenceMinutes],
    ['highMaxCadenceMinutes', highMaxCadenceMinutes],
    ['checkGraceMinutes', checkGraceMinutes],
    ['maxSilenceMinutes', maxSilenceMinutes],
    ['alertAckSlaMinutes', alertAckSlaMinutes],
    ['maxVerificationAgeDays', maxVerificationAgeDays],
    ['maxOpenPerOwner', maxOpenPerOwner],
    ['expectedDoors', expectedDoors],
  ] as const) {
    if (!Number.isFinite(value) || value < 0) {
      throw new Error(`doors-license-monitoring-bad-option:${name}:${String(value)}`);
    }
  }

  const verdict: LicenseMonitoringVerdict = {
    passed: false,
    entries: entries.length,
    coveredDoors: 0,
    expectedDoors,
    doorDelta: 0,
    now: options.now,
    maxCadenceMinutes,
    criticalMaxCadenceMinutes,
    highMaxCadenceMinutes,
    checkGraceMinutes,
    maxSilenceMinutes,
    alertAckSlaMinutes,
    maxVerificationAgeDays,
    maxOpenPerOwner,
    plannedEntries: [],
    activeEntries: [],
    degradedEntries: [],
    alertingEntries: [],
    pausedEntries: [],
    silentStatusEntries: [],
    retiredEntries: [],
    openEntries: [],
    cadenceTooSlowEntries: [],
    overdueCheckEntries: [],
    silentEntries: [],
    thresholdBreachEntries: [],
    unacknowledgedEntries: [],
    missingEscalationEntries: [],
    pauseExpiredEntries: [],
    staleEntries: [],
    feePendingEntries: [],
    sellableUnprovenEntries: [],
    inconsistentEntries: [],
    missingCheckEntries: [],
    missingThresholdEntries: [],
    missingObservationEntries: [],
    missingAlertEntries: [],
    missingDegradedEntries: [],
    missingPauseEntries: [],
    missingRetirementEntries: [],
    missingVerificationEntries: [],
    missingPartyEntries: [],
    undisclosedEntries: [],
    jamesRoutineEntries: [],
    unknownSeatEntries: [],
    duplicateActiveKeys: [],
    overloadedOwners: [],
    byKind: {},
    bySeverity: {},
    byOwner: {},
    byStatus: {},
    bySignal: {},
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
  const activeKeys = new Map<string, number>();
  const openByOwner = new Map<string, number>();
  const covered = new Set<string>();

  for (const entry of entries) {
    const id = entry.monitoringId;
    if (!id?.trim()) throw new Error('doors-license-monitoring-bad-monitoringId');
    if (seenIds.has(id)) throw new Error(`doors-license-monitoring-duplicate-id:${id}`);
    seenIds.add(id);
    if (!KINDS.has(entry.kind)) throw new Error(`doors-license-monitoring-bad-kind:${id}:${entry.kind}`);
    if (!SEVERITIES.has(entry.severity))
      throw new Error(`doors-license-monitoring-bad-severity:${id}:${entry.severity}`);
    if (!STATUSES.has(entry.status))
      throw new Error(`doors-license-monitoring-bad-status:${id}:${entry.status}`);
    if (!(entry.signalKind in SIGNAL_DIRECTION))
      throw new Error(`doors-license-monitoring-bad-signal:${id}:${entry.signalKind}`);
    if (!DIRECTIONS.has(entry.direction))
      throw new Error(`doors-license-monitoring-bad-direction:${id}:${entry.direction}`);
    if (!OBLIGORS.has(entry.obligorType))
      throw new Error(`doors-license-monitoring-bad-obligor:${id}:${entry.obligorType}`);
    if (!Number.isFinite(entry.cadenceMinutes) || entry.cadenceMinutes <= 0)
      throw new Error(`doors-license-monitoring-bad-cadenceMinutes:${id}`);
    for (const [field, value] of [
      ['thresholdValue', entry.thresholdValue],
      ['observedValue', entry.observedValue],
    ] as const) {
      if (value !== undefined && value !== null && !Number.isFinite(value))
        throw new Error(`doors-license-monitoring-bad-${field}:${id}`);
    }
    if (RATE_SIGNALS.has(entry.signalKind)) {
      for (const value of [entry.thresholdValue, entry.observedValue]) {
        if (value !== undefined && value !== null && (value < 0 || value > 1))
          throw new Error(`doors-license-monitoring-rate-out-of-range:${id}:${value}`);
      }
    }

    bump(verdict.byKind, entry.kind);
    bump(verdict.bySeverity, entry.severity);
    bump(verdict.byOwner, entry.ownerSeat);
    bump(verdict.byStatus, entry.status);
    bump(verdict.bySignal, entry.signalKind);

    const startedMs = parseRequired(entry.startedAt, id, 'startedAt');
    const lastCheckedMs = parseOptional(entry.lastCheckedAt, id, 'lastCheckedAt');
    const nextDueMs = parseOptional(entry.nextDueAt, id, 'nextDueAt');
    const heartbeatMs = parseOptional(entry.lastHeartbeatAt, id, 'lastHeartbeatAt');
    const alertRaisedMs = parseOptional(entry.alertRaisedAt, id, 'alertRaisedAt');
    const acknowledgedMs = parseOptional(entry.acknowledgedAt, id, 'acknowledgedAt');
    const pauseUntilMs = parseOptional(entry.pauseUntilAt, id, 'pauseUntilAt');
    const retiredMs = parseOptional(entry.retiredAt, id, 'retiredAt');
    const verifiedMs = parseOptional(entry.verifiedAt, id, 'verifiedAt');

    let blocked = false;
    const block = (list: string[]) => {
      push(list, id);
      blocked = true;
    };

    if (entry.status === 'planned') push(verdict.plannedEntries, id);
    if (entry.status === 'active') push(verdict.activeEntries, id);
    if (entry.status === 'degraded') push(verdict.degradedEntries, id);
    if (entry.status === 'alerting') push(verdict.alertingEntries, id);
    if (entry.status === 'paused') push(verdict.pausedEntries, id);
    if (entry.status === 'silent') push(verdict.silentStatusEntries, id);
    if (entry.status === 'retired') push(verdict.retiredEntries, id);
    if (entry.status !== 'active') blocked = true;
    const open =
      entry.status === 'active' ||
      entry.status === 'degraded' ||
      entry.status === 'alerting' ||
      entry.status === 'paused' ||
      entry.status === 'silent';
    if (open) {
      push(verdict.openEntries, id);
      openByOwner.set(entry.ownerSeat, (openByOwner.get(entry.ownerSeat) ?? 0) + 1);
      const key = `${entry.doorId}:${entry.signalKind}`;
      activeKeys.set(key, (activeKeys.get(key) ?? 0) + 1);
    }

    // 席位账:三席分开
    for (const seat of [
      entry.ownerSeat,
      entry.checkerSeat,
      entry.verifierSeat,
      entry.acknowledgedBySeat,
      entry.escalatedToSeat,
      entry.pauseApprovedBySeat,
      entry.verifiedBySeat,
    ]) {
      if (!seat) continue;
      if (seat === 'james') block(verdict.jamesRoutineEntries);
      else if (!SEATS.has(seat)) block(verdict.unknownSeatEntries);
    }
    if (
      entry.ownerSeat === entry.checkerSeat ||
      entry.ownerSeat === entry.verifierSeat ||
      entry.checkerSeat === entry.verifierSeat
    )
      block(verdict.inconsistentEntries);

    // 当事人双明
    if (!entry.obligeeRef?.trim() || !entry.licenseRef?.trim() || !entry.clauseRef?.trim())
      block(verdict.missingPartyEntries);
    if (entry.obligorType !== 'team' && !entry.disclosureRef?.trim())
      block(verdict.undisclosedEntries);

    // 信号极性写死
    if (SIGNAL_DIRECTION[entry.signalKind] !== entry.direction)
      block(verdict.inconsistentEntries);
    if ((entry.signalKind === 'fee-meter') !== (entry.kind === 'fee'))
      block(verdict.inconsistentEntries);

    // 检查节奏按严重度封顶
    if (entry.cadenceMinutes > maxCadenceMinutes) block(verdict.cadenceTooSlowEntries);
    if (entry.severity === 'critical' && entry.cadenceMinutes > criticalMaxCadenceMinutes)
      block(verdict.cadenceTooSlowEntries);
    if (entry.severity === 'high' && entry.cadenceMinutes > highMaxCadenceMinutes)
      block(verdict.cadenceTooSlowEntries);

    // 时序
    if (lastCheckedMs !== null && lastCheckedMs < startedMs) block(verdict.inconsistentEntries);
    if (nextDueMs !== null && lastCheckedMs !== null && nextDueMs < lastCheckedMs)
      block(verdict.inconsistentEntries);
    if (acknowledgedMs !== null && alertRaisedMs !== null && acknowledgedMs < alertRaisedMs)
      block(verdict.inconsistentEntries);
    for (const ms of [startedMs, lastCheckedMs, heartbeatMs, alertRaisedMs, acknowledgedMs, retiredMs, verifiedMs]) {
      if (ms !== null && ms > nowMs) block(verdict.inconsistentEntries);
    }

    // 检查实证/逾期/静默(active/degraded/alerting 都须在盯)
    const watching =
      entry.status === 'active' || entry.status === 'degraded' || entry.status === 'alerting';
    if (watching) {
      if (
        lastCheckedMs === null ||
        !entry.checkEvidenceRef?.trim() ||
        !entry.dataSourceRef?.trim() ||
        !entry.ruleRef?.trim()
      )
        block(verdict.missingCheckEntries);
      if (
        lastCheckedMs !== null &&
        nowMs - lastCheckedMs > (entry.cadenceMinutes + checkGraceMinutes) * MINUTE_MS
      )
        block(verdict.overdueCheckEntries);
      if (nextDueMs !== null && nextDueMs < nowMs) block(verdict.overdueCheckEntries);
      if (heartbeatMs === null || nowMs - heartbeatMs > maxSilenceMinutes * MINUTE_MS)
        block(verdict.silentEntries);
    }
    if (entry.status === 'silent') block(verdict.silentEntries);

    // 阈值与观测
    let breached: boolean | null = null;
    if (watching) {
      if (entry.thresholdValue === undefined || entry.thresholdValue === null)
        block(verdict.missingThresholdEntries);
      if (entry.observedValue === undefined) block(verdict.missingObservationEntries);
      if (
        entry.thresholdValue !== undefined &&
        entry.thresholdValue !== null &&
        entry.observedValue !== undefined
      ) {
        breached =
          entry.direction === 'lower-is-better'
            ? entry.observedValue > entry.thresholdValue
            : entry.observedValue < entry.thresholdValue;
        if (breached) block(verdict.thresholdBreachEntries);
        if (breached && entry.status === 'active') block(verdict.inconsistentEntries);
        if (!breached && entry.status === 'alerting') block(verdict.inconsistentEntries);
      }
    }

    // 告警确认与升级
    if (entry.status === 'alerting') {
      if (!entry.alertRef?.trim() || alertRaisedMs === null || !entry.alertEvidenceRef?.trim())
        block(verdict.missingAlertEntries);
      if (alertRaisedMs !== null && acknowledgedMs === null) {
        if (nowMs - alertRaisedMs > alertAckSlaMinutes * MINUTE_MS) {
          block(verdict.unacknowledgedEntries);
          if (entry.escalatedToSeat !== 'commander' || !entry.escalationEvidenceRef?.trim())
            block(verdict.missingEscalationEntries);
        }
      }
      if (entry.acknowledgedBySeat && entry.acknowledgedBySeat === entry.checkerSeat)
        block(verdict.inconsistentEntries);
      if (
        (entry.severity === 'high' || entry.severity === 'critical') &&
        entry.acknowledgedBySeat &&
        entry.acknowledgedBySeat !== 'commander'
      )
        block(verdict.inconsistentEntries);
    }
    if (entry.status === 'degraded' && !entry.degradedReasonRef?.trim())
      block(verdict.missingDegradedEntries);

    // 暂停有界
    if (entry.status === 'paused') {
      if (!entry.pauseReasonRef?.trim() || !entry.pauseApprovedBySeat?.trim() || pauseUntilMs === null)
        block(verdict.missingPauseEntries);
      if (entry.pauseApprovedBySeat && entry.pauseApprovedBySeat === entry.ownerSeat)
        block(verdict.inconsistentEntries);
      if (
        (entry.severity === 'high' || entry.severity === 'critical') &&
        entry.pauseApprovedBySeat &&
        entry.pauseApprovedBySeat !== 'commander'
      )
        block(verdict.inconsistentEntries);
      if (pauseUntilMs !== null && pauseUntilMs <= nowMs) block(verdict.pauseExpiredEntries);
    }

    // 退役留痕
    if (entry.status === 'retired') {
      if (retiredMs === null || !entry.retirementEvidenceRef?.trim())
        block(verdict.missingRetirementEntries);
    }

    // 独立核验
    if (entry.status === 'active') {
      if (!entry.verifiedBySeat?.trim() || verifiedMs === null || !entry.verificationEvidenceRef?.trim())
        block(verdict.missingVerificationEntries);
      if (entry.verifiedBySeat && entry.verifiedBySeat !== entry.verifierSeat)
        block(verdict.inconsistentEntries);
      if (
        entry.verifiedBySeat &&
        (entry.verifiedBySeat === entry.ownerSeat || entry.verifiedBySeat === entry.checkerSeat)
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
      if (entry.status === 'active') block(verdict.inconsistentEntries);
    }
    if (entry.sellableClaimed && entry.status !== 'active') block(verdict.sellableUnprovenEntries);
    if (entry.sellableClaimed && blocked) block(verdict.sellableUnprovenEntries);

    if (entry.status === 'active' && !blocked) covered.add(entry.doorId);
  }

  for (const [key, count] of activeKeys) {
    if (count > 1) verdict.duplicateActiveKeys.push(key);
  }
  for (const [owner, count] of openByOwner) {
    if (count > maxOpenPerOwner) verdict.overloadedOwners.push(owner);
  }

  verdict.coveredDoors = covered.size;
  verdict.doorDelta = expectedDoors - covered.size;

  const blockingLists = [
    verdict.plannedEntries,
    verdict.degradedEntries,
    verdict.alertingEntries,
    verdict.pausedEntries,
    verdict.silentStatusEntries,
    verdict.retiredEntries,
    verdict.cadenceTooSlowEntries,
    verdict.overdueCheckEntries,
    verdict.silentEntries,
    verdict.thresholdBreachEntries,
    verdict.unacknowledgedEntries,
    verdict.missingEscalationEntries,
    verdict.pauseExpiredEntries,
    verdict.staleEntries,
    verdict.feePendingEntries,
    verdict.sellableUnprovenEntries,
    verdict.inconsistentEntries,
    verdict.missingCheckEntries,
    verdict.missingThresholdEntries,
    verdict.missingObservationEntries,
    verdict.missingAlertEntries,
    verdict.missingDegradedEntries,
    verdict.missingPauseEntries,
    verdict.missingRetirementEntries,
    verdict.missingVerificationEntries,
    verdict.missingPartyEntries,
    verdict.undisclosedEntries,
    verdict.jamesRoutineEntries,
    verdict.unknownSeatEntries,
    verdict.purchaseForbiddenEntries,
  ];
  verdict.passed =
    entries.length > 0 &&
    verdict.activeEntries.length === entries.length &&
    blockingLists.every((list) => list.length === 0) &&
    verdict.duplicateActiveKeys.length === 0 &&
    verdict.overloadedOwners.length === 0;
  return verdict;
}

export function assertLicenseMonitoringClean(
  monitoring: LicenseMonitoring,
  entries: readonly LicenseMonitoringEntry[],
  options: LicenseMonitoringOptions,
): LicenseMonitoringVerdict {
  const verdict = judgeLicenseMonitoring(monitoring, entries, options);
  if (!verdict.passed) {
    throw new Error(
      `doors-license-monitoring-not-clean:active=${verdict.activeEntries.length}/${verdict.entries}` +
        `:breach=${verdict.thresholdBreachEntries.length}` +
        `:silent=${verdict.silentEntries.length}` +
        `:inconsistent=${verdict.inconsistentEntries.length}` +
        `:covered=${verdict.coveredDoors}/${verdict.expectedDoors}`,
    );
  }
  return verdict;
}

export function assertLicenseMonitoringSendAllowed(
  _monitoring: LicenseMonitoring,
  id: string,
): never {
  throw new Error(`doors-license-monitoring-send-disabled:${id}`);
}

export function assertLicenseMonitoringPurchaseAllowed(
  _monitoring: LicenseMonitoring,
  id: string,
): never {
  throw new Error(`doors-license-monitoring-purchase-disabled:price=null:${id}`);
}
