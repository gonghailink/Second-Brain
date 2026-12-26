// 意义引擎许可豁免口径 · 新功能片(liudi-new-s4w112-1225 · 2026-12-25)
//
// 背景:许可义务偶有正当例外——归属标注形式、通知方式、登记
// 时限、复核节奏、续期期限,乃至许可方书面放宽商用/再分发
// 范围。但豁免最容易被滥用:自批自豁、口头豁免、无限期豁免、
// 过期还靠豁免、撤销后还靠豁免、拿豁免冒充已购许可。本片建
// 许可豁免口径:逐条登记申请/批准/许可方授权/有效窗/条件/
// 到期/撤销,只判读,不真发、不购许可、不碰 D1、不推仓。
// 豁免账清≠已真获豁免≠义务已免除≠已购许可≠可售卖≠已送达
// ≠闭环≠验收;付费只停报,购许可恒禁 price=null。
//
// 口径:
// - 豁免义务七类固定登记:attribution/notice/registration/
//   review/renewal-deadline/commercial-use/redistribution,
//   类外直接抛。其中 commercial-use/redistribution 是高风险
//   豁免:批准席只许 commander,非指挥官批准列
//   approvalSeatMismatchEntries 恒不通过——商用与再分发不许
//   低席位一纸豁免放行。状态五态:requested/granted/denied/
//   revoked/withdrawn,状态外抛。
// - 申请须理由+证据:requestedBySeat+requestedAt(不得在未来)+
//   requestReason+requestEvidenceRef 四齐,缺件列
//   missingRequestEntries 不采信。席位只认 commander/liudi/
//   S1..S6,james 是付费裁定人不是日常申请/批准席,列
//   jamesRoutineEntries 恒不通过;未知席逐件点名。
// - 待决有窗:requested 距申请超过裁决窗(可配默认 3 天)列
//   decisionOverdueEntries 恒不通过,窗内列
//   awaitingDecisionEntries 如实报;requested 自报批准/拒绝/
//   撤销字段列 inconsistentEntries 不采信。
// - 批准三方分开:批准席 approvedBySeat 不得是申请席(自批
//   自豁列 inconsistentEntries),approvedAt 不得早于申请、
//   不得在未来;许可方授权 grantorRef+grantEvidenceRef 双齐
//   ——没有许可方书面授权,内部批准不构成豁免;豁免条件
//   conditionsRef 必填,无条件豁免不采信。缺件列
//   missingGrantEntries。
// - 有效窗有界:validFrom 不得早于 approvedAt(倒签回溯列
//   backdatedEntries 恒不通过),validUntil 须晚于 validFrom,
//   窗长超过上限(可配默认 90 天)列 overlongEntries——豁免
//   不是永久免除,到期须重新申请。窗未开始列
//   upcomingEntries,窗内列 activeEntries,临近到期(可配
//   默认 7 天)列 expiringSoonEntries 如实报不垫续期。
// - 到期即失效:granted 已过 validUntil 列 expiredEntries
//   恒不通过(须新豁免或恢复履行义务,不许靠过期豁免);
//   reliedUponAt(最近一次依赖豁免时刻)晚于 validUntil 列
//   relianceAfterExpiryEntries,晚于撤销时刻列
//   relianceAfterRevokeEntries,逐件点名恒不通过。
// - 拒绝留痕:denied 须 deniedBySeat(不得是申请席)+
//   deniedAt(不早于申请、不在未来)+denyReason 三齐,缺件
//   列 missingDecisionEntries;被拒不算覆盖、不挡重新申请。
// - 撤销留痕:revoked 须先有完整批准账(同 granted 口径),
//   再加 revokedBySeat 只许 commander、revokedAt 不早于
//   validFrom 不在未来、revokeReason+revokeEvidenceRef 双齐,
//   缺件列 missingRevokeEntries;撤销后不算覆盖。
// - 撤回留痕:withdrawn 须 withdrawReason,无理由不采信仍
//   算活跃待决。
// - 重复活跃:同门同义务多条活跃(requested/granted 未到期)
//   逐键点名 duplicateActiveKeys 恒不通过,不双计覆盖——
//   一扇门一种义务只许一条活豁免。批准席活跃负荷封顶可配
//   (默认每席 60 只是口径起点),超限逐席点名
//   overloadedApprovers,byKind/byApprover 逐类逐席报数。
// - 覆盖对账:有可采信 granted(窗内或未开始)豁免的门算
//   已覆盖,锚点 208 可注入、差额如实报 doorDelta;空集
//   恒不通过。豁免覆盖≠义务消失,只是例外有账。
// - 私购恒禁:purchaseExecuted=true 逐件点名恒不通过;
//   purchasingEnabled=false、assertLicenseWaiverPurchaseAllowed
//   恒抛。真发同样不在本片:sendingEnabled=false、
//   assertLicenseWaiverSendAllowed 恒抛,账清≠已真获豁免。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseWaiverKind =
  | 'attribution'
  | 'notice'
  | 'registration'
  | 'review'
  | 'renewal-deadline'
  | 'commercial-use'
  | 'redistribution';
export type LicenseWaiverStatus =
  | 'requested'
  | 'granted'
  | 'denied'
  | 'revoked'
  | 'withdrawn';

const KINDS: readonly string[] = [
  'attribution',
  'notice',
  'registration',
  'review',
  'renewal-deadline',
  'commercial-use',
  'redistribution',
];
const HIGH_RISK_KINDS: readonly string[] = ['commercial-use', 'redistribution'];
const STATUSES: readonly string[] = [
  'requested',
  'granted',
  'denied',
  'revoked',
  'withdrawn',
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

export interface LicenseWaiverEntry {
  waiverId: string;
  doorId: string;
  kind: LicenseWaiverKind;
  requestedBySeat: string;
  /** 申请时刻 ISO;必填,不得在未来。 */
  requestedAt: string;
  requestReason: string;
  requestEvidenceRef: string;
  status: LicenseWaiverStatus;
  /** 许可方标识;granted/revoked 必填。 */
  grantorRef?: string;
  /** 许可方书面授权证据指针;granted/revoked 必填。 */
  grantEvidenceRef?: string;
  approvedBySeat?: string;
  approvedAt?: string;
  validFrom?: string;
  validUntil?: string;
  /** 豁免条件指针;granted/revoked 必填,无条件豁免不采信。 */
  conditionsRef?: string;
  deniedBySeat?: string;
  deniedAt?: string;
  denyReason?: string;
  revokedBySeat?: string;
  revokedAt?: string;
  revokeReason?: string;
  revokeEvidenceRef?: string;
  withdrawReason?: string;
  /** 最近一次依赖本豁免的时刻 ISO;过期/撤销后依赖逐件点名。 */
  reliedUponAt?: string;
  purchaseExecuted?: boolean;
}

export interface LicenseWaiverOptions {
  /** 判读时刻 ISO,必填注入可复现。 */
  now: string;
  /** 申请裁决窗天数,可配;默认 3 只是口径起点。 */
  decisionWindowDays?: number;
  /** 豁免有效窗上限天数,可配;默认 90。 */
  maxWaiverDays?: number;
  /** 临近到期提醒窗天数,可配;默认 7。 */
  expiringSoonDays?: number;
  /** 每批准席活跃豁免上限,可配;默认 60。 */
  maxActivePerApprover?: number;
  expectedDoors?: number;
}

export interface LicenseWaiverVerdict {
  passed: boolean;
  entries: number;
  coveredDoors: number;
  expectedDoors: number;
  doorDelta: number;
  now: string;
  decisionWindowDays: number;
  maxWaiverDays: number;
  expiringSoonDays: number;
  maxActivePerApprover: number;
  awaitingDecisionEntries: string[];
  decisionOverdueEntries: string[];
  activeEntries: string[];
  upcomingEntries: string[];
  expiringSoonEntries: string[];
  expiredEntries: string[];
  deniedEntries: string[];
  revokedEntries: string[];
  withdrawnEntries: string[];
  inconsistentEntries: string[];
  missingRequestEntries: string[];
  missingGrantEntries: string[];
  missingDecisionEntries: string[];
  missingRevokeEntries: string[];
  backdatedEntries: string[];
  overlongEntries: string[];
  approvalSeatMismatchEntries: string[];
  relianceAfterExpiryEntries: string[];
  relianceAfterRevokeEntries: string[];
  jamesRoutineEntries: string[];
  unknownSeatEntries: string[];
  duplicateActiveKeys: string[];
  overloadedApprovers: string[];
  byKind: Record<string, number>;
  byApprover: Record<string, number>;
  purchaseForbiddenEntries: string[];
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseWaiver {
  enabled: boolean;
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const LICENSE_WAIVER_SNAPSHOT = {
  at: '2026-12-25T17:32:19+08:00',
  overviewDoors: 208,
  defaultDecisionWindowDays: 3,
  defaultMaxWaiverDays: 90,
  defaultExpiringSoonDays: 7,
  defaultMaxActivePerApprover: 60,
  sendingEnabled: false,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseWaiver(enabled = false): LicenseWaiver {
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

function assertEnabled(waiver: LicenseWaiver): void {
  if (!waiver.enabled) throw new Error('doors-license-waiver-disabled');
}

function parseRequired(value: string, id: string, field: string): number {
  const ms = Date.parse(value ?? '');
  if (!value?.trim() || Number.isNaN(ms)) {
    throw new Error(`doors-license-waiver-bad-${field}:${id}:${String(value)}`);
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
    throw new Error(`doors-license-waiver-bad-${field}:${id}:${value}`);
  }
  return ms;
}

export function judgeLicenseWaiver(
  waiver: LicenseWaiver,
  entries: readonly LicenseWaiverEntry[],
  options: LicenseWaiverOptions,
): LicenseWaiverVerdict {
  assertEnabled(waiver);
  const nowMs = Date.parse(options.now ?? '');
  if (!options.now?.trim() || Number.isNaN(nowMs)) {
    throw new Error(`doors-license-waiver-bad-now:${String(options.now)}`);
  }
  const decisionWindowDays =
    options.decisionWindowDays ?? LICENSE_WAIVER_SNAPSHOT.defaultDecisionWindowDays;
  const maxWaiverDays =
    options.maxWaiverDays ?? LICENSE_WAIVER_SNAPSHOT.defaultMaxWaiverDays;
  const expiringSoonDays =
    options.expiringSoonDays ?? LICENSE_WAIVER_SNAPSHOT.defaultExpiringSoonDays;
  const maxActivePerApprover =
    options.maxActivePerApprover ??
    LICENSE_WAIVER_SNAPSHOT.defaultMaxActivePerApprover;
  for (const [name, value] of [
    ['decision-window-days', decisionWindowDays],
    ['max-waiver-days', maxWaiverDays],
    ['expiring-soon-days', expiringSoonDays],
    ['max-active-per-approver', maxActivePerApprover],
  ] as const) {
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`doors-license-waiver-bad-${name}:${value}`);
    }
  }
  const expectedDoors =
    options.expectedDoors ?? LICENSE_WAIVER_SNAPSHOT.overviewDoors;
  if (!Number.isInteger(expectedDoors) || expectedDoors < 0) {
    throw new Error(`doors-license-waiver-bad-expected:doors:${expectedDoors}`);
  }

  const seen = new Set<string>();
  const lists = {
    awaitingDecisionEntries: [] as string[],
    decisionOverdueEntries: [] as string[],
    activeEntries: [] as string[],
    upcomingEntries: [] as string[],
    expiringSoonEntries: [] as string[],
    expiredEntries: [] as string[],
    deniedEntries: [] as string[],
    revokedEntries: [] as string[],
    withdrawnEntries: [] as string[],
    inconsistentEntries: [] as string[],
    missingRequestEntries: [] as string[],
    missingGrantEntries: [] as string[],
    missingDecisionEntries: [] as string[],
    missingRevokeEntries: [] as string[],
    backdatedEntries: [] as string[],
    overlongEntries: [] as string[],
    approvalSeatMismatchEntries: [] as string[],
    relianceAfterExpiryEntries: [] as string[],
    relianceAfterRevokeEntries: [] as string[],
    jamesRoutineEntries: [] as string[],
    unknownSeatEntries: [] as string[],
    purchaseForbiddenEntries: [] as string[],
  };
  const activeKeys = new Map<string, number>();
  const covered = new Set<string>();
  const byKind: Record<string, number> = {};
  const byApprover: Record<string, number> = {};

  for (const entry of entries) {
    if (!entry.waiverId?.trim()) {
      throw new Error('doors-license-waiver-empty-id');
    }
    if (seen.has(entry.waiverId)) {
      throw new Error(`doors-license-waiver-duplicate-id:${entry.waiverId}`);
    }
    seen.add(entry.waiverId);
    if (!entry.doorId?.trim()) {
      throw new Error(`doors-license-waiver-empty-door:${entry.waiverId}`);
    }
    if (!KINDS.includes(entry.kind)) {
      throw new Error(
        `doors-license-waiver-bad-kind:${entry.waiverId}:${String(entry.kind)}`,
      );
    }
    if (!STATUSES.includes(entry.status)) {
      throw new Error(
        `doors-license-waiver-bad-status:${entry.waiverId}:${String(entry.status)}`,
      );
    }
    if (
      entry.purchaseExecuted !== undefined &&
      typeof entry.purchaseExecuted !== 'boolean'
    ) {
      throw new Error(
        `doors-license-waiver-bad-purchase-executed:${entry.waiverId}:${String(entry.purchaseExecuted)}`,
      );
    }
    if (entry.purchaseExecuted) {
      lists.purchaseForbiddenEntries.push(entry.waiverId);
    }

    const requestedMs = parseRequired(
      entry.requestedAt,
      entry.waiverId,
      'requested-at',
    );
    const approvedMs = parseOptional(entry.approvedAt, entry.waiverId, 'approved-at');
    const validFromMs = parseOptional(entry.validFrom, entry.waiverId, 'valid-from');
    const validUntilMs = parseOptional(entry.validUntil, entry.waiverId, 'valid-until');
    const deniedMs = parseOptional(entry.deniedAt, entry.waiverId, 'denied-at');
    const revokedMs = parseOptional(entry.revokedAt, entry.waiverId, 'revoked-at');
    const reliedMs = parseOptional(entry.reliedUponAt, entry.waiverId, 'relied-upon-at');

    // 申请账:席位+理由+证据四齐,james 非日常席。
    let seatBad = false;
    const seatsToCheck = [
      entry.requestedBySeat,
      entry.approvedBySeat,
      entry.deniedBySeat,
      entry.revokedBySeat,
    ].filter((seat): seat is string => Boolean(seat?.trim()));
    for (const seat of seatsToCheck) {
      if (!SEATS.includes(seat)) {
        lists.unknownSeatEntries.push(entry.waiverId);
        seatBad = true;
        break;
      }
    }
    if (!entry.requestedBySeat?.trim()) seatBad = true;
    if (seatsToCheck.includes('james')) {
      lists.jamesRoutineEntries.push(entry.waiverId);
    }
    const requestCredible =
      !seatBad &&
      entry.requestedBySeat !== 'james' &&
      Boolean(entry.requestReason?.trim()) &&
      Boolean(entry.requestEvidenceRef?.trim()) &&
      requestedMs <= nowMs;
    if (
      !entry.requestReason?.trim() ||
      !entry.requestEvidenceRef?.trim() ||
      requestedMs > nowMs
    ) {
      lists.missingRequestEntries.push(entry.waiverId);
    }

    const hasGrantFields =
      approvedMs !== null ||
      Boolean(entry.approvedBySeat?.trim()) ||
      Boolean(entry.grantorRef?.trim()) ||
      Boolean(entry.grantEvidenceRef?.trim()) ||
      validFromMs !== null ||
      validUntilMs !== null;
    const hasDecisionFields =
      deniedMs !== null ||
      Boolean(entry.deniedBySeat?.trim()) ||
      Boolean(entry.denyReason?.trim());
    const hasRevokeFields =
      revokedMs !== null ||
      Boolean(entry.revokedBySeat?.trim()) ||
      Boolean(entry.revokeReason?.trim());

    // 批准账(granted/revoked 共用):三方分开+许可方授权+条件+有效窗。
    const judgeGrant = (): boolean => {
      let credible = requestCredible;
      if (
        !entry.grantorRef?.trim() ||
        !entry.grantEvidenceRef?.trim() ||
        !entry.conditionsRef?.trim() ||
        !entry.approvedBySeat?.trim() ||
        approvedMs === null ||
        validFromMs === null ||
        validUntilMs === null
      ) {
        lists.missingGrantEntries.push(entry.waiverId);
        credible = false;
      }
      if (entry.approvedBySeat?.trim()) {
        if (entry.approvedBySeat === entry.requestedBySeat) {
          lists.inconsistentEntries.push(entry.waiverId);
          credible = false;
        }
        if (
          HIGH_RISK_KINDS.includes(entry.kind) &&
          entry.approvedBySeat !== 'commander'
        ) {
          lists.approvalSeatMismatchEntries.push(entry.waiverId);
          credible = false;
        }
      }
      if (approvedMs !== null && (approvedMs < requestedMs || approvedMs > nowMs)) {
        lists.inconsistentEntries.push(entry.waiverId);
        credible = false;
      }
      if (validFromMs !== null && approvedMs !== null && validFromMs < approvedMs) {
        lists.backdatedEntries.push(entry.waiverId);
        credible = false;
      }
      if (validFromMs !== null && validUntilMs !== null) {
        if (validUntilMs <= validFromMs) {
          lists.inconsistentEntries.push(entry.waiverId);
          credible = false;
        } else if (validUntilMs - validFromMs > maxWaiverDays * DAY_MS) {
          lists.overlongEntries.push(entry.waiverId);
          credible = false;
        }
      }
      return credible;
    };

    let active = false;
    let covers = false;

    if (entry.status === 'requested') {
      active = true;
      if (hasGrantFields || hasDecisionFields || hasRevokeFields) {
        lists.inconsistentEntries.push(entry.waiverId);
      }
      if (requestedMs <= nowMs) {
        if (nowMs - requestedMs > decisionWindowDays * DAY_MS) {
          lists.decisionOverdueEntries.push(entry.waiverId);
        } else {
          lists.awaitingDecisionEntries.push(entry.waiverId);
        }
      }
    } else if (entry.status === 'granted') {
      const credible = judgeGrant();
      if (hasDecisionFields || hasRevokeFields) {
        lists.inconsistentEntries.push(entry.waiverId);
      }
      if (validFromMs !== null && validUntilMs !== null && validUntilMs > validFromMs) {
        if (nowMs >= validUntilMs) {
          lists.expiredEntries.push(entry.waiverId);
        } else {
          active = true;
          covers = credible;
          if (nowMs < validFromMs) {
            lists.upcomingEntries.push(entry.waiverId);
          } else {
            lists.activeEntries.push(entry.waiverId);
            if (validUntilMs - nowMs <= expiringSoonDays * DAY_MS) {
              lists.expiringSoonEntries.push(entry.waiverId);
            }
          }
        }
      } else {
        active = true;
      }
      if (reliedMs !== null && validUntilMs !== null && reliedMs >= validUntilMs) {
        lists.relianceAfterExpiryEntries.push(entry.waiverId);
      }
      if (reliedMs !== null && reliedMs > nowMs) {
        lists.inconsistentEntries.push(entry.waiverId);
      }
    } else if (entry.status === 'denied') {
      const decisionCredible =
        requestCredible &&
        Boolean(entry.deniedBySeat?.trim()) &&
        entry.deniedBySeat !== entry.requestedBySeat &&
        deniedMs !== null &&
        deniedMs >= requestedMs &&
        deniedMs <= nowMs &&
        Boolean(entry.denyReason?.trim());
      if (decisionCredible) {
        lists.deniedEntries.push(entry.waiverId);
      } else {
        lists.missingDecisionEntries.push(entry.waiverId);
        active = true;
      }
      if (hasGrantFields || hasRevokeFields) {
        lists.inconsistentEntries.push(entry.waiverId);
      }
    } else if (entry.status === 'revoked') {
      const grantCredible = judgeGrant();
      const revokeCredible =
        grantCredible &&
        entry.revokedBySeat === 'commander' &&
        revokedMs !== null &&
        (validFromMs === null || revokedMs >= validFromMs) &&
        revokedMs <= nowMs &&
        Boolean(entry.revokeReason?.trim()) &&
        Boolean(entry.revokeEvidenceRef?.trim());
      if (revokeCredible) {
        lists.revokedEntries.push(entry.waiverId);
      } else {
        lists.missingRevokeEntries.push(entry.waiverId);
        active = true;
      }
      if (reliedMs !== null && revokedMs !== null && reliedMs >= revokedMs) {
        lists.relianceAfterRevokeEntries.push(entry.waiverId);
      }
      if (hasDecisionFields) {
        lists.inconsistentEntries.push(entry.waiverId);
      }
    } else {
      // withdrawn
      if (entry.withdrawReason?.trim() && requestCredible) {
        lists.withdrawnEntries.push(entry.waiverId);
      } else {
        lists.inconsistentEntries.push(entry.waiverId);
        active = true;
      }
      if (hasGrantFields || hasDecisionFields || hasRevokeFields) {
        lists.inconsistentEntries.push(entry.waiverId);
      }
    }

    if (active) {
      const key = `${entry.doorId}:${entry.kind}`;
      activeKeys.set(key, (activeKeys.get(key) ?? 0) + 1);
      byKind[entry.kind] = (byKind[entry.kind] ?? 0) + 1;
      const approver = entry.approvedBySeat?.trim();
      if (approver && SEATS.includes(approver) && approver !== 'james') {
        byApprover[approver] = (byApprover[approver] ?? 0) + 1;
      }
    }
    if (covers) covered.add(entry.doorId);
  }

  const duplicateActiveKeys = [...activeKeys.entries()]
    .filter(([, count]) => count > 1)
    .map(([key]) => key)
    .sort();
  const overloadedApprovers = Object.entries(byApprover)
    .filter(([, count]) => count > maxActivePerApprover)
    .map(([seat]) => seat)
    .sort();
  for (const list of Object.values(lists)) list.sort();

  const passed =
    entries.length > 0 &&
    covered.size === expectedDoors &&
    lists.decisionOverdueEntries.length === 0 &&
    lists.expiredEntries.length === 0 &&
    lists.inconsistentEntries.length === 0 &&
    lists.missingRequestEntries.length === 0 &&
    lists.missingGrantEntries.length === 0 &&
    lists.missingDecisionEntries.length === 0 &&
    lists.missingRevokeEntries.length === 0 &&
    lists.backdatedEntries.length === 0 &&
    lists.overlongEntries.length === 0 &&
    lists.approvalSeatMismatchEntries.length === 0 &&
    lists.relianceAfterExpiryEntries.length === 0 &&
    lists.relianceAfterRevokeEntries.length === 0 &&
    lists.jamesRoutineEntries.length === 0 &&
    lists.unknownSeatEntries.length === 0 &&
    duplicateActiveKeys.length === 0 &&
    overloadedApprovers.length === 0 &&
    lists.purchaseForbiddenEntries.length === 0;

  return {
    passed,
    entries: entries.length,
    coveredDoors: covered.size,
    expectedDoors,
    doorDelta: covered.size - expectedDoors,
    now: options.now,
    decisionWindowDays,
    maxWaiverDays,
    expiringSoonDays,
    maxActivePerApprover,
    ...lists,
    duplicateActiveKeys,
    overloadedApprovers,
    byKind,
    byApprover,
    sendingEnabled: false,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 豁免断言:不过抛并点名首件问题与待决逾期/到期/过期依赖数。 */
export function assertLicenseWaiverClean(
  waiver: LicenseWaiver,
  entries: readonly LicenseWaiverEntry[],
  options: LicenseWaiverOptions,
): LicenseWaiverVerdict {
  const verdict = judgeLicenseWaiver(waiver, entries, options);
  if (!verdict.passed) {
    const first =
      verdict.decisionOverdueEntries[0] ??
      verdict.expiredEntries[0] ??
      verdict.relianceAfterExpiryEntries[0] ??
      verdict.relianceAfterRevokeEntries[0] ??
      verdict.approvalSeatMismatchEntries[0] ??
      verdict.backdatedEntries[0] ??
      verdict.overlongEntries[0] ??
      verdict.missingGrantEntries[0] ??
      verdict.purchaseForbiddenEntries[0] ??
      verdict.inconsistentEntries[0] ??
      verdict.duplicateActiveKeys[0] ??
      'count';
    throw new Error(
      `doors-license-waiver-not-clean:${first}` +
        `:covered=${verdict.coveredDoors}/${verdict.expectedDoors}` +
        `:decisionOverdue=${verdict.decisionOverdueEntries.length}` +
        `:expired=${verdict.expiredEntries.length}` +
        `:relianceAfterExpiry=${verdict.relianceAfterExpiryEntries.length}` +
        `:relianceAfterRevoke=${verdict.relianceAfterRevokeEntries.length}` +
        `:purchaseForbidden=${verdict.purchaseForbiddenEntries.length}`,
    );
  }
  return verdict;
}

/**
 * 真发豁免申请断言恒抛:本片只判读点名,不代发。申请通道另账
 * 施工,账清≠已真获豁免。
 */
export function assertLicenseWaiverSendAllowed(
  waiver: LicenseWaiver,
  waiverId: string,
): never {
  assertEnabled(waiver);
  throw new Error(`doors-license-waiver-send-disabled:${waiverId}`);
}

/**
 * 购许可断言恒抛:豁免≠已购。钱保留域 price=null,购许可
 * 续费须掌舵人另账裁定,本片永不执行。
 */
export function assertLicenseWaiverPurchaseAllowed(
  waiver: LicenseWaiver,
  waiverId: string,
): never {
  assertEnabled(waiver);
  throw new Error(`doors-license-waiver-purchase-disabled:price=null:${waiverId}`);
}
