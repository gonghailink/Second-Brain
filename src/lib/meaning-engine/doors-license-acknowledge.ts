// 意义引擎许可确认口径 · 新功能片(liudi-new-s4w111-1225 · 2026-12-25)
//
// 背景:提醒片(s4w109)判提醒触发/发送/暂缓,升级片(s4w110)
// 判升级级别/办结,两片都带一个 ack 字段。但确认义务本身
// ——哪扇门的哪类许可通知须谁确认、确认到什么深度才算数、
// 迟确认算不算洗白、拒确认怎么办、谁能豁免确认——没有一本
// 独立账。本片建许可确认口径:逐条登记确认义务,只判读义务
// 席位/通知证据/确认深度/时限/拒确认/豁免/重复/负荷,不真发
// 通知、不代确认、不购许可、不碰 D1、不推仓。确认账清≠已真
// 通知≠已真确认≠已办结≠许可已续≠可售卖≠已送达≠闭环≠验收;
// 付费只停报,购许可恒禁 price=null。
//
// 口径:
// - 五类与提醒片同登记:expiry/review/renewal/attribution/
//   paid-stop-report,种类外直接抛。状态四态:pending/
//   acknowledged/declined/waived,状态外抛。
// - 确认深度三级:receipt(收到)<understanding(读懂)<
//   action-commitment(承诺行动),深度外抛。每类有最低深度:
//   review 须 understanding,attribution 须 understanding,
//   expiry/renewal/paid-stop-report 须 action-commitment——
//   只回「收到」不算确认了到期/续费/付费停报。深度不足列
//   insufficientScopeEntries 恒不通过,仍算未确认活跃义务。
//   action-commitment 须行动承诺引用 actionCommitmentRef +
//   行动到期 actionDueAt(不得早于确认时刻),缺件列
//   missingCommitmentEntries;承诺到期已过列
//   commitmentOverdueEntries 恒不通过——承诺了不动,确认
//   不许变成口头支票。
// - 义务席+升级席双齐且不得同席;席位只认 commander/liudi/
//   S1..S6,james 是付费停报裁定人不是日常确认义务席,列
//   jamesRoutineSeats 恒不通过;未知席逐件点名。通知须登记
//   证据 noticeEvidenceRef,缺件不采信不算覆盖;通知时刻
//   noticeIssuedAt 必填、不得在未来。
// - 确认时限:自通知起确认窗可配(默认 3 天只是口径起点),
//   显式 ackDueAt 不得早于通知、不得超过通知+确认窗上限
//   (可配默认 7 天),越界列 inconsistentEntries。pending
//   超时未确认列 ackOverdueEntries 并同步 escalationDueEntries
//   恒不通过;窗内列 awaitingAckEntries,临近到期窗可配
//   (默认 1 天)列 dueSoonEntries 如实报。pending 自报确认/
//   拒绝/豁免字段列 inconsistentEntries 不采信。
// - 确认须 ackAt+ackEvidenceRef+ackBySeat 三齐,确认人须义务
//   席本人(代确认不采信,指挥官代确认同样不采信——确认是
//   义务席亲口认下),ackAt 不得早于通知、不得在未来;缺件
//   列 missingAckEntries。迟确认(ackAt 晚于到期)列
//   lateAcknowledgedEntries 恒不通过——迟到确认照记,但不
//   洗白逾期,逾期史留账。
// - 拒确认:declined 须 declineReason+declineEvidenceRef+
//   declinedBySeat 三齐且须义务席本人,缺件/代拒列
//   inconsistentEntries;拒确认不消义务,列 declinedEntries
//   并同步 escalationDueEntries 恒不通过,仍算活跃。
// - 豁免:waived 只许 commander 豁免,须 waiverReason+
//   waiverEvidenceRef+waivedBySeat=commander 三齐;非指挥官
//   豁免/缺件列 inconsistentEntries 不采信仍算活跃;
//   paid-stop-report 恒不许豁免(付费停报必须有人亲口认下),
//   列 waiverForbiddenEntries 恒不通过。可采信豁免列
//   waivedEntries、算覆盖但不冒充已确认。
// - 重复活跃:同门同种类同义务席多条活跃(pending/declined/
//   深度不足/缺件确认)逐键点名 duplicateActiveKeys 恒不
//   通过,不双计覆盖;已确认/已豁免不挡新一轮义务。
// - 义务负荷封顶可配(默认每席活跃上限 60 只是口径起点),
//   超限逐席点名 overloadedSeats,bySeat 逐席报活跃数,
//   byScope 逐深度报可采信确认数。
// - 覆盖对账:有可采信已确认或已豁免义务的门算已覆盖,锚点
//   208 可注入、差额如实报 doorDelta;空集恒不通过。
// - 私购恒禁:purchaseExecuted=true 逐件点名恒不通过;
//   purchasingEnabled=false、assertLicenseAcknowledgePurchaseAllowed
//   恒抛。真发/代确认同样不在本片:sendingEnabled=false、
//   assertLicenseAcknowledgeSendAllowed 与
//   assertLicenseAcknowledgeProxyAllowed 恒抛,账清≠已真确认。
// - 默认关 fail-closed:enabled 默认 false,关着判读/断言直接抛。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

export type LicenseAcknowledgeKind =
  | 'expiry'
  | 'review'
  | 'renewal'
  | 'attribution'
  | 'paid-stop-report';
export type LicenseAcknowledgeStatus =
  | 'pending'
  | 'acknowledged'
  | 'declined'
  | 'waived';
export type LicenseAckScope =
  | 'receipt'
  | 'understanding'
  | 'action-commitment';

const KINDS: readonly string[] = [
  'expiry',
  'review',
  'renewal',
  'attribution',
  'paid-stop-report',
];
const STATUSES: readonly string[] = [
  'pending',
  'acknowledged',
  'declined',
  'waived',
];
const SCOPES: readonly string[] = [
  'receipt',
  'understanding',
  'action-commitment',
];
const SCOPE_RANK: Record<string, number> = {
  receipt: 1,
  understanding: 2,
  'action-commitment': 3,
};
const MIN_SCOPE: Record<string, string> = {
  expiry: 'action-commitment',
  review: 'understanding',
  renewal: 'action-commitment',
  attribution: 'understanding',
  'paid-stop-report': 'action-commitment',
};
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

export interface LicenseAcknowledgeEntry {
  ackId: string;
  doorId: string;
  kind: LicenseAcknowledgeKind;
  /** 须亲口确认的义务席。 */
  obligatedSeat: string;
  escalationSeat: string;
  /** 许可通知发出时刻 ISO,必填。 */
  noticeIssuedAt: string;
  /** 通知登记证据指针;必填,缺件不采信。 */
  noticeEvidenceRef: string;
  status: LicenseAcknowledgeStatus;
  /** 显式确认到期 ISO;缺省按通知+确认窗。 */
  ackDueAt?: string;
  ackAt?: string;
  ackEvidenceRef?: string;
  ackBySeat?: string;
  ackScope?: LicenseAckScope;
  actionCommitmentRef?: string;
  actionDueAt?: string;
  declineReason?: string;
  declineEvidenceRef?: string;
  declinedBySeat?: string;
  waiverReason?: string;
  waiverEvidenceRef?: string;
  waivedBySeat?: string;
  purchaseExecuted?: boolean;
}

export interface LicenseAcknowledgeOptions {
  /** 判读时刻 ISO,必填注入可复现。 */
  now: string;
  /** 通知后确认窗天数,可配;默认 3 只是口径起点。 */
  ackWindowDays?: number;
  /** 显式到期距通知上限天数,可配;默认 7。 */
  maxAckDueDays?: number;
  /** 临近到期窗天数,可配;默认 1。 */
  dueSoonDays?: number;
  /** 每席活跃义务上限,可配;默认 60。 */
  maxActivePerSeat?: number;
  expectedDoors?: number;
}

export interface LicenseAcknowledgeVerdict {
  passed: boolean;
  entries: number;
  coveredDoors: number;
  expectedDoors: number;
  doorDelta: number;
  now: string;
  ackWindowDays: number;
  maxAckDueDays: number;
  dueSoonDays: number;
  maxActivePerSeat: number;
  awaitingAckEntries: string[];
  dueSoonEntries: string[];
  ackOverdueEntries: string[];
  escalationDueEntries: string[];
  acknowledgedEntries: string[];
  lateAcknowledgedEntries: string[];
  insufficientScopeEntries: string[];
  missingCommitmentEntries: string[];
  commitmentOverdueEntries: string[];
  declinedEntries: string[];
  waivedEntries: string[];
  waiverForbiddenEntries: string[];
  inconsistentEntries: string[];
  missingEvidenceEntries: string[];
  missingAckEntries: string[];
  jamesRoutineSeats: string[];
  unknownSeatEntries: string[];
  duplicateActiveKeys: string[];
  overloadedSeats: string[];
  bySeat: Record<string, number>;
  byScope: Record<string, number>;
  purchaseForbiddenEntries: string[];
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface LicenseAcknowledge {
  enabled: boolean;
  sendingEnabled: false;
  purchasingEnabled: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const LICENSE_ACKNOWLEDGE_SNAPSHOT = {
  at: '2026-12-25T17:30:00+08:00',
  overviewDoors: 208,
  defaultAckWindowDays: 3,
  defaultMaxAckDueDays: 7,
  defaultDueSoonDays: 1,
  defaultMaxActivePerSeat: 60,
  sendingEnabled: false,
  purchasingEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export function createLicenseAcknowledge(enabled = false): LicenseAcknowledge {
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

function assertEnabled(ack: LicenseAcknowledge): void {
  if (!ack.enabled) throw new Error('doors-license-acknowledge-disabled');
}

function parseRequired(value: string, id: string, field: string): number {
  const ms = Date.parse(value ?? '');
  if (!value?.trim() || Number.isNaN(ms)) {
    throw new Error(`doors-license-acknowledge-bad-${field}:${id}:${String(value)}`);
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
    throw new Error(`doors-license-acknowledge-bad-${field}:${id}:${value}`);
  }
  return ms;
}

export function judgeLicenseAcknowledge(
  ack: LicenseAcknowledge,
  entries: readonly LicenseAcknowledgeEntry[],
  options: LicenseAcknowledgeOptions,
): LicenseAcknowledgeVerdict {
  assertEnabled(ack);
  const nowMs = Date.parse(options.now ?? '');
  if (!options.now?.trim() || Number.isNaN(nowMs)) {
    throw new Error(`doors-license-acknowledge-bad-now:${String(options.now)}`);
  }
  const ackWindowDays =
    options.ackWindowDays ?? LICENSE_ACKNOWLEDGE_SNAPSHOT.defaultAckWindowDays;
  const maxAckDueDays =
    options.maxAckDueDays ?? LICENSE_ACKNOWLEDGE_SNAPSHOT.defaultMaxAckDueDays;
  const dueSoonDays =
    options.dueSoonDays ?? LICENSE_ACKNOWLEDGE_SNAPSHOT.defaultDueSoonDays;
  const maxActivePerSeat =
    options.maxActivePerSeat ?? LICENSE_ACKNOWLEDGE_SNAPSHOT.defaultMaxActivePerSeat;
  for (const [name, value] of [
    ['ack-window-days', ackWindowDays],
    ['max-ack-due-days', maxAckDueDays],
    ['due-soon-days', dueSoonDays],
    ['max-active-per-seat', maxActivePerSeat],
  ] as const) {
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`doors-license-acknowledge-bad-${name}:${value}`);
    }
  }
  const expectedDoors =
    options.expectedDoors ?? LICENSE_ACKNOWLEDGE_SNAPSHOT.overviewDoors;
  if (!Number.isInteger(expectedDoors) || expectedDoors < 0) {
    throw new Error(`doors-license-acknowledge-bad-expected:doors:${expectedDoors}`);
  }

  const seen = new Set<string>();
  const lists = {
    awaitingAckEntries: [] as string[],
    dueSoonEntries: [] as string[],
    ackOverdueEntries: [] as string[],
    escalationDueEntries: [] as string[],
    acknowledgedEntries: [] as string[],
    lateAcknowledgedEntries: [] as string[],
    insufficientScopeEntries: [] as string[],
    missingCommitmentEntries: [] as string[],
    commitmentOverdueEntries: [] as string[],
    declinedEntries: [] as string[],
    waivedEntries: [] as string[],
    waiverForbiddenEntries: [] as string[],
    inconsistentEntries: [] as string[],
    missingEvidenceEntries: [] as string[],
    missingAckEntries: [] as string[],
    jamesRoutineSeats: [] as string[],
    unknownSeatEntries: [] as string[],
    purchaseForbiddenEntries: [] as string[],
  };
  const activeKeys = new Map<string, number>();
  const covered = new Set<string>();
  const bySeat: Record<string, number> = {};
  const byScope: Record<string, number> = {};

  for (const entry of entries) {
    if (!entry.ackId?.trim()) throw new Error('doors-license-acknowledge-empty-id');
    if (seen.has(entry.ackId)) {
      throw new Error(`doors-license-acknowledge-duplicate-id:${entry.ackId}`);
    }
    seen.add(entry.ackId);
    if (!entry.doorId?.trim()) {
      throw new Error(`doors-license-acknowledge-empty-door:${entry.ackId}`);
    }
    if (!KINDS.includes(entry.kind)) {
      throw new Error(
        `doors-license-acknowledge-bad-kind:${entry.ackId}:${String(entry.kind)}`,
      );
    }
    if (!STATUSES.includes(entry.status)) {
      throw new Error(
        `doors-license-acknowledge-bad-status:${entry.ackId}:${String(entry.status)}`,
      );
    }
    if (entry.ackScope !== undefined && !SCOPES.includes(entry.ackScope)) {
      throw new Error(
        `doors-license-acknowledge-bad-scope:${entry.ackId}:${String(entry.ackScope)}`,
      );
    }
    if (
      entry.purchaseExecuted !== undefined &&
      typeof entry.purchaseExecuted !== 'boolean'
    ) {
      throw new Error(
        `doors-license-acknowledge-bad-purchase-executed:${entry.ackId}:${String(entry.purchaseExecuted)}`,
      );
    }
    if (entry.purchaseExecuted) lists.purchaseForbiddenEntries.push(entry.ackId);

    const issuedMs = parseRequired(entry.noticeIssuedAt, entry.ackId, 'notice-issued-at');
    const dueMs = parseOptional(entry.ackDueAt, entry.ackId, 'ack-due-at');
    const ackMs = parseOptional(entry.ackAt, entry.ackId, 'ack-at');
    const actionDueMs = parseOptional(entry.actionDueAt, entry.ackId, 'action-due-at');

    // 席位账:义务+升级双齐不同席,james 非日常确认义务席。
    let seatBad = false;
    for (const seat of [entry.obligatedSeat, entry.escalationSeat]) {
      if (!seat?.trim() || !SEATS.includes(seat)) {
        lists.unknownSeatEntries.push(entry.ackId);
        seatBad = true;
        break;
      }
    }
    if (!seatBad && entry.obligatedSeat.trim() === entry.escalationSeat.trim()) {
      lists.inconsistentEntries.push(entry.ackId);
      seatBad = true;
    }
    if (entry.obligatedSeat === 'james' || entry.escalationSeat === 'james') {
      lists.jamesRoutineSeats.push(entry.ackId);
    }
    if (!entry.noticeEvidenceRef?.trim()) {
      lists.missingEvidenceEntries.push(entry.ackId);
    }
    if (issuedMs > nowMs) lists.inconsistentEntries.push(entry.ackId);
    const credibleBase =
      !seatBad &&
      entry.obligatedSeat !== 'james' &&
      entry.escalationSeat !== 'james' &&
      Boolean(entry.noticeEvidenceRef?.trim()) &&
      issuedMs <= nowMs;

    // 确认到期:显式到期不得早于通知、不得超上限;缺省通知+确认窗。
    let effectiveDueMs = issuedMs + ackWindowDays * DAY_MS;
    if (dueMs !== null) {
      if (dueMs < issuedMs || dueMs - issuedMs > maxAckDueDays * DAY_MS) {
        lists.inconsistentEntries.push(entry.ackId);
      } else {
        effectiveDueMs = dueMs;
      }
    }

    const hasAckFields =
      ackMs !== null ||
      Boolean(entry.ackEvidenceRef?.trim()) ||
      Boolean(entry.ackBySeat?.trim()) ||
      entry.ackScope !== undefined;
    const hasDeclineFields =
      Boolean(entry.declineReason?.trim()) ||
      Boolean(entry.declineEvidenceRef?.trim()) ||
      Boolean(entry.declinedBySeat?.trim());
    const hasWaiverFields =
      Boolean(entry.waiverReason?.trim()) ||
      Boolean(entry.waiverEvidenceRef?.trim()) ||
      Boolean(entry.waivedBySeat?.trim());

    let active = false;
    let covers = false;

    if (entry.status === 'pending') {
      active = true;
      if (hasAckFields || hasDeclineFields || hasWaiverFields) {
        lists.inconsistentEntries.push(entry.ackId);
      }
      if (nowMs > effectiveDueMs) {
        lists.ackOverdueEntries.push(entry.ackId);
        lists.escalationDueEntries.push(entry.ackId);
      } else {
        lists.awaitingAckEntries.push(entry.ackId);
        if (effectiveDueMs - nowMs <= dueSoonDays * DAY_MS) {
          lists.dueSoonEntries.push(entry.ackId);
        }
      }
    } else if (entry.status === 'acknowledged') {
      const ackCredible =
        ackMs !== null &&
        Boolean(entry.ackEvidenceRef?.trim()) &&
        entry.ackBySeat === entry.obligatedSeat &&
        entry.ackScope !== undefined;
      if (!ackCredible) {
        lists.missingAckEntries.push(entry.ackId);
        active = true;
      } else if (ackMs < issuedMs || ackMs > nowMs) {
        lists.inconsistentEntries.push(entry.ackId);
        active = true;
      } else {
        const scope = entry.ackScope as string;
        const scopeOk = SCOPE_RANK[scope] >= SCOPE_RANK[MIN_SCOPE[entry.kind]];
        if (!scopeOk) {
          lists.insufficientScopeEntries.push(entry.ackId);
          active = true;
        } else if (scope === 'action-commitment') {
          const commitmentOk =
            Boolean(entry.actionCommitmentRef?.trim()) &&
            actionDueMs !== null &&
            actionDueMs >= ackMs;
          if (!commitmentOk) {
            lists.missingCommitmentEntries.push(entry.ackId);
            active = true;
          } else {
            lists.acknowledgedEntries.push(entry.ackId);
            byScope[scope] = (byScope[scope] ?? 0) + 1;
            covers = credibleBase;
            if (ackMs > effectiveDueMs) {
              lists.lateAcknowledgedEntries.push(entry.ackId);
            }
            if ((actionDueMs as number) < nowMs) {
              lists.commitmentOverdueEntries.push(entry.ackId);
            }
          }
        } else {
          lists.acknowledgedEntries.push(entry.ackId);
          byScope[scope] = (byScope[scope] ?? 0) + 1;
          covers = credibleBase;
          if (ackMs > effectiveDueMs) {
            lists.lateAcknowledgedEntries.push(entry.ackId);
          }
        }
      }
      if (hasDeclineFields || hasWaiverFields) {
        lists.inconsistentEntries.push(entry.ackId);
      }
    } else if (entry.status === 'declined') {
      active = true;
      const declineCredible =
        Boolean(entry.declineReason?.trim()) &&
        Boolean(entry.declineEvidenceRef?.trim()) &&
        entry.declinedBySeat === entry.obligatedSeat;
      if (!declineCredible) {
        lists.inconsistentEntries.push(entry.ackId);
      } else {
        lists.declinedEntries.push(entry.ackId);
        lists.escalationDueEntries.push(entry.ackId);
      }
      if (hasAckFields || hasWaiverFields) {
        lists.inconsistentEntries.push(entry.ackId);
      }
    } else {
      // waived:只许 commander,paid-stop-report 恒不许豁免。
      if (entry.kind === 'paid-stop-report') {
        lists.waiverForbiddenEntries.push(entry.ackId);
        active = true;
      } else {
        const waiverCredible =
          Boolean(entry.waiverReason?.trim()) &&
          Boolean(entry.waiverEvidenceRef?.trim()) &&
          entry.waivedBySeat === 'commander';
        if (!waiverCredible) {
          lists.inconsistentEntries.push(entry.ackId);
          active = true;
        } else {
          lists.waivedEntries.push(entry.ackId);
          covers = credibleBase;
        }
      }
      if (hasAckFields || hasDeclineFields) {
        lists.inconsistentEntries.push(entry.ackId);
      }
    }

    if (active) {
      const key = `${entry.doorId}:${entry.kind}:${entry.obligatedSeat}`;
      activeKeys.set(key, (activeKeys.get(key) ?? 0) + 1);
      const seat = entry.obligatedSeat?.trim();
      if (seat && SEATS.includes(seat) && seat !== 'james') {
        bySeat[seat] = (bySeat[seat] ?? 0) + 1;
      }
    }
    if (covers) covered.add(entry.doorId);
  }

  const duplicateActiveKeys = [...activeKeys.entries()]
    .filter(([, count]) => count > 1)
    .map(([key]) => key)
    .sort();
  const overloadedSeats = Object.entries(bySeat)
    .filter(([, count]) => count > maxActivePerSeat)
    .map(([seat]) => seat)
    .sort();
  for (const list of Object.values(lists)) list.sort();

  const passed =
    entries.length > 0 &&
    covered.size === expectedDoors &&
    lists.ackOverdueEntries.length === 0 &&
    lists.lateAcknowledgedEntries.length === 0 &&
    lists.insufficientScopeEntries.length === 0 &&
    lists.missingCommitmentEntries.length === 0 &&
    lists.commitmentOverdueEntries.length === 0 &&
    lists.declinedEntries.length === 0 &&
    lists.waiverForbiddenEntries.length === 0 &&
    lists.inconsistentEntries.length === 0 &&
    lists.missingEvidenceEntries.length === 0 &&
    lists.missingAckEntries.length === 0 &&
    lists.jamesRoutineSeats.length === 0 &&
    lists.unknownSeatEntries.length === 0 &&
    duplicateActiveKeys.length === 0 &&
    overloadedSeats.length === 0 &&
    lists.purchaseForbiddenEntries.length === 0;

  return {
    passed,
    entries: entries.length,
    coveredDoors: covered.size,
    expectedDoors,
    doorDelta: covered.size - expectedDoors,
    now: options.now,
    ackWindowDays,
    maxAckDueDays,
    dueSoonDays,
    maxActivePerSeat,
    ...lists,
    duplicateActiveKeys,
    overloadedSeats,
    bySeat,
    byScope,
    sendingEnabled: false,
    purchasingEnabled: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 确认断言:不过抛并点名首件问题与逾期/迟确认/深度不足数。 */
export function assertLicenseAcknowledgeClean(
  ack: LicenseAcknowledge,
  entries: readonly LicenseAcknowledgeEntry[],
  options: LicenseAcknowledgeOptions,
): LicenseAcknowledgeVerdict {
  const verdict = judgeLicenseAcknowledge(ack, entries, options);
  if (!verdict.passed) {
    const first =
      verdict.ackOverdueEntries[0] ??
      verdict.lateAcknowledgedEntries[0] ??
      verdict.insufficientScopeEntries[0] ??
      verdict.declinedEntries[0] ??
      verdict.waiverForbiddenEntries[0] ??
      verdict.missingAckEntries[0] ??
      verdict.purchaseForbiddenEntries[0] ??
      verdict.inconsistentEntries[0] ??
      verdict.duplicateActiveKeys[0] ??
      'count';
    throw new Error(
      `doors-license-acknowledge-not-clean:${first}` +
        `:covered=${verdict.coveredDoors}/${verdict.expectedDoors}` +
        `:ackOverdue=${verdict.ackOverdueEntries.length}` +
        `:late=${verdict.lateAcknowledgedEntries.length}` +
        `:insufficientScope=${verdict.insufficientScopeEntries.length}` +
        `:purchaseForbidden=${verdict.purchaseForbiddenEntries.length}`,
    );
  }
  return verdict;
}

/**
 * 真发通知断言恒抛:本片只判读点名,不代发。通知通道另账施工,
 * 账清≠已真通知。
 */
export function assertLicenseAcknowledgeSendAllowed(
  ack: LicenseAcknowledge,
  ackId: string,
): never {
  assertEnabled(ack);
  throw new Error(`doors-license-acknowledge-send-disabled:${ackId}`);
}

/**
 * 代确认断言恒抛:确认须义务席亲口认下,任何席不得代确认,
 * 指挥官代确认同样不采信。
 */
export function assertLicenseAcknowledgeProxyAllowed(
  ack: LicenseAcknowledge,
  ackId: string,
): never {
  assertEnabled(ack);
  throw new Error(`doors-license-acknowledge-proxy-disabled:${ackId}`);
}

/**
 * 购许可断言恒抛:确认义务≠可购。钱保留域 price=null,
 * 购许可续费须掌舵人另账裁定,本片永不执行。
 */
export function assertLicenseAcknowledgePurchaseAllowed(
  ack: LicenseAcknowledge,
  ackId: string,
): never {
  assertEnabled(ack);
  throw new Error(`doors-license-acknowledge-purchase-disabled:price=null:${ackId}`);
}
