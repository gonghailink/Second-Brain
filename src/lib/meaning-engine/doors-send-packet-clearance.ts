// 意义引擎释放包清障口径 · 真接线新功能片 (liudi-new-s3w116-1225, 2026-12-25)
//
// 建在释放包解除/裁定/冻结片之上:解除管多笔挡因逐笔清账,
// 裁定管最终释放决定,冻结管正式冻住,本片管清障本身——
// 包进发送窗之前,八个障碍面须逐项查清,查一面不冒充全清:
// - 清障绑死包:每案须 clearanceCaseId+packetRef+packetDigest
//   (64 位十六进制)+doorCount+备包人+申请人;摘要坏逐件
//   点名恒挡。清障后包摘要变了(currentDigest 与清障摘要不
//   全等)恒挡须重查,不拿旧清障罩新包。声称已发出/已送达
//   直接抛:清障只决定障碍清没清,不等于已真发出。
// - 八类必查逐项登记:digest-integrity/door-count/license/
//   budget/downstream-readiness/duplicate/schedule-window/
//   membership-gate,类外抛;声明检查数须与逐项数全等,缺类
//   逐类点名,同类重复逐件点名不双计。检查状态只认
//   pass/fail/pending/waived:fail 恒挡,pending 明标待查,
//   没查不冒充查过。
// - 豁免有界:waived 只许指挥官带理由+证据;digest-integrity/
//   license/membership-gate 三类不可豁免,豁免不采信仍挡——
//   摘要对不上、许可没清、会员门没开,不许一纸豁免放行。
//   检查人不得是备包人,自查不采信;检查须时刻+证据,不得
//   在未来。
// - 清障有时效:任一检查超有效期(可配)判 stale 恒挡须重查,
//   清障到期取最早检查+有效期,临近到期列 dueSoon;过期不
//   自动续,重查走新检查。独立核验先于批准:核验人不得是
//   申请人/备包人/任一检查人;批准只许指挥官带理由+证据、
//   不得早于核验;生效未到 awaiting-effective。
// - 异议未消解恒挡;包取代/召回 moot;空批恒不通过。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常出数,clearanceClear 恒空、passed 恒 false、断言抛。
//   清障就绪 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本清障模型内在册清障案 0 个,真数未翻。
// 本片只判读释放包清障案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketClearanceCategory =
  | 'digest-integrity'
  | 'door-count'
  | 'license'
  | 'budget'
  | 'downstream-readiness'
  | 'duplicate'
  | 'schedule-window'
  | 'membership-gate';
export type SendPacketClearanceCheckStatus = 'pass' | 'fail' | 'pending' | 'waived';

export interface SendPacketClearanceConfig {
  /** 释放包清障开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 检查有效期小时数,可配;超期 stale 须重查。 */
  checkValidityHours: number;
  /** 临近清障到期提醒小时数,可配。 */
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_CLEARANCE_CONFIG: SendPacketClearanceConfig = {
  enabled: false,
  checkValidityHours: 24,
  dueSoonHours: 4,
};

/** 释放包清障快照(2026-12-25 17:54 CST):208 门 ready,在册清障案 0 个,真数未翻。 */
export const SEND_PACKET_CLEARANCE_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:54:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  clearanceReady: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketClearanceCheck {
  /** 检查类别;只认登记八类,案内不得重复。 */
  category: SendPacketClearanceCategory;
  /** 检查状态;只认 pass/fail/pending/waived。 */
  status: SendPacketClearanceCheckStatus;
  /** 检查人;不得是备包人,自查不采信。 */
  checkedBy?: string | null;
  /** 检查时刻 ISO;不得在未来,超有效期 stale。 */
  checkedAt?: string | null;
  /** 检查证据指针;pass/fail 必填。 */
  evidenceRef?: string | null;
  /** 豁免人;waived 只许 commander。 */
  waivedBy?: string | null;
  /** 豁免理由;waived 必填。 */
  waiveReason?: string | null;
  /** 豁免证据指针;waived 必填。 */
  waiveEvidenceRef?: string | null;
}

export interface SendPacketClearanceCase {
  /** 清障案号;必填,批内不得重复。 */
  clearanceCaseId: string;
  /** 释放包引用;必填,同包只许一笔未终态清障案。 */
  packetRef: string;
  /** 清障时包摘要 sha256(64 位十六进制);清障绑死此摘要。 */
  packetDigest?: string | null;
  /** 当前包摘要;与清障摘要不全等恒挡须重查。 */
  currentDigest?: string | null;
  /** 包内门数;必填正整数。 */
  doorCount: number;
  /** 备包人;必填,不得自查。 */
  preparedBy: string;
  /** 申请人;必填。 */
  requestedBy: string;
  /** 声明检查总数;须与逐项检查数全等,少报恒挡。 */
  declaredCheckCount: number;
  /** 逐项检查;八类必查逐项登记。 */
  checks: SendPacketClearanceCheck[];
  /** 核验人;不得是申请人/备包人/任一检查人。 */
  verifiedBy?: string | null;
  /** 核验时刻 ISO;不得早于最后检查、不得在未来。 */
  verifiedAt?: string | null;
  /** 核验证据指针;必填。 */
  verifyEvidenceRef?: string | null;
  /** 批准人;只许 commander。 */
  approvedBy?: string | null;
  /** 批准时刻 ISO;不得早于核验、不得在未来。 */
  approvedAt?: string | null;
  /** 批准理由;必填。 */
  approveReason?: string | null;
  /** 批准证据指针;必填。 */
  approveEvidenceRef?: string | null;
  /** 生效时刻 ISO;未到 awaiting-effective。 */
  effectiveAt?: string | null;
  /** 异议未消解;true 恒挡。 */
  objectionOpen?: boolean;
  /** 包已被新包取代;true 明标 moot。 */
  packetSuperseded?: boolean;
  /** 包已被召回;true 明标 moot。 */
  packetRecalled?: boolean;
  /** 声称已发出时刻;有值直接抛,本片永不真发出。 */
  sentAt?: string | null;
  /** 声称已送达时刻;有值直接抛。 */
  deliveredAt?: string | null;
}

export type SendPacketClearanceState =
  | 'blocked'
  | 'awaiting-checks'
  | 'awaiting-verification'
  | 'awaiting-approval'
  | 'awaiting-effective'
  | 'clearance-expired'
  | 'clearance-ready'
  | 'moot';

export interface SendPacketClearanceItem {
  clearanceCaseId: string;
  packetRef: string;
  state: SendPacketClearanceState;
  doorCount: number;
  checkCount: number;
  /** 已采信通过(含合格豁免)的检查数。 */
  passedCheckCount: number;
  /** 未清检查逐项点名(category:status)。 */
  unclearedChecks: string[];
  /** 缺失的必查类别逐类点名。 */
  missingCategories: string[];
  /** 清障到期时刻(最早检查+有效期);无检查为 null 不垫。 */
  clearanceExpiresAt: string | null;
  dueSoon: boolean;
  blockReasons: string[];
}

export interface SendPacketClearanceVerdict {
  kind: 'meaning-engine-doors-send-packet-clearance';
  passed: boolean;
  items: SendPacketClearanceItem[];
  counts: {
    total: number;
    blocked: number;
    awaitingChecks: number;
    awaitingVerification: number;
    awaitingApproval: number;
    awaitingEffective: number;
    clearanceExpired: number;
    clearanceReady: number;
    moot: number;
  };
  unclearedChecks: string[];
  dueSoon: string[];
  moot: string[];
  /** 清障就绪的包(开关关恒空);就绪 ≠ 已真发出。 */
  clearanceClear: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const HOUR_MS = 3_600_000;
const CATEGORIES: SendPacketClearanceCategory[] = [
  'digest-integrity',
  'door-count',
  'license',
  'budget',
  'downstream-readiness',
  'duplicate',
  'schedule-window',
  'membership-gate',
];
const STATUSES: SendPacketClearanceCheckStatus[] = ['pass', 'fail', 'pending', 'waived'];
const NON_WAIVABLE: SendPacketClearanceCategory[] = [
  'digest-integrity',
  'license',
  'membership-gate',
];

function parseTime(value: string, field: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`invalid time ${field}: ${value}`);
  return t;
}

function requireText(value: string | null | undefined, field: string): string {
  if (!value || !value.trim()) throw new Error(`missing ${field}`);
  return value;
}

function validateConfig(config: SendPacketClearanceConfig): void {
  if (!Number.isFinite(config.checkValidityHours) || config.checkValidityHours <= 0) {
    throw new Error(`invalid config checkValidityHours: ${config.checkValidityHours}`);
  }
  if (!Number.isFinite(config.dueSoonHours) || config.dueSoonHours <= 0) {
    throw new Error(`invalid config dueSoonHours: ${config.dueSoonHours}`);
  }
  if (config.dueSoonHours >= config.checkValidityHours) {
    throw new Error('invalid config dueSoonHours must be < checkValidityHours');
  }
}

export function evaluateSendPacketClearance(
  cases: SendPacketClearanceCase[],
  nowIso: string,
  config: SendPacketClearanceConfig = DEFAULT_SEND_PACKET_CLEARANCE_CONFIG,
): SendPacketClearanceVerdict {
  validateConfig(config);
  const now = parseTime(nowIso, 'now');
  const seenCases = new Set<string>();
  const seenPackets = new Set<string>();
  const items: SendPacketClearanceItem[] = [];

  for (const c of cases) {
    const clearanceCaseId = requireText(c.clearanceCaseId, 'clearanceCaseId');
    if (seenCases.has(clearanceCaseId)) {
      throw new Error(`duplicate clearanceCaseId: ${clearanceCaseId}`);
    }
    seenCases.add(clearanceCaseId);
    const packetRef = requireText(c.packetRef, 'packetRef');
    if (seenPackets.has(packetRef)) {
      throw new Error(`duplicate clearance case for packet: ${packetRef}`);
    }
    seenPackets.add(packetRef);
    const preparedBy = requireText(c.preparedBy, 'preparedBy');
    const requestedBy = requireText(c.requestedBy, 'requestedBy');
    if (!Number.isInteger(c.doorCount) || c.doorCount <= 0) {
      throw new Error(`invalid doorCount: ${clearanceCaseId}`);
    }
    if (!Number.isInteger(c.declaredCheckCount) || c.declaredCheckCount < 0) {
      throw new Error(`invalid declaredCheckCount: ${clearanceCaseId}`);
    }
    if (!Array.isArray(c.checks)) throw new Error(`checks must be array: ${clearanceCaseId}`);
    if (c.sentAt) throw new Error(`sent claim not accepted, clearance never sends here: ${clearanceCaseId}`);
    if (c.deliveredAt) throw new Error(`delivered claim not accepted here: ${clearanceCaseId}`);

    const blockReasons: string[] = [];
    if (!c.packetDigest || !/^[0-9a-f]{64}$/i.test(c.packetDigest)) {
      blockReasons.push('packet-digest-missing-or-invalid');
    } else if (!c.currentDigest || c.currentDigest.toLowerCase() !== c.packetDigest.toLowerCase()) {
      blockReasons.push('packet-digest-changed-after-clearance-recheck-required');
    }
    if (c.declaredCheckCount !== c.checks.length) {
      blockReasons.push('declared-check-count-mismatch');
    }
    const moot = Boolean(c.packetSuperseded || c.packetRecalled);
    if (c.packetSuperseded) blockReasons.push('packet-superseded-clearance-moot');
    if (c.packetRecalled) blockReasons.push('packet-recalled-clearance-moot');
    if (c.objectionOpen) blockReasons.push('objection-open');

    // 八类必查逐项清障:缺类点名,重复不双计,fail/pending 恒挡。
    const seenCategories = new Set<string>();
    const unclearedChecks: string[] = [];
    const checkers = new Set<string>();
    let passedCheckCount = 0;
    let earliestCheckedAt: number | null = null;
    let lastCheckedAt: number | null = null;
    let anyPending = false;
    let anyStale = false;
    for (const check of c.checks) {
      if (!CATEGORIES.includes(check.category)) {
        throw new Error(`unknown clearance category: ${check.category}`);
      }
      if (!STATUSES.includes(check.status)) {
        throw new Error(`unknown clearance check status: ${check.status}`);
      }
      if (seenCategories.has(check.category)) {
        blockReasons.push(`duplicate-check-category:${check.category}`);
        unclearedChecks.push(`${check.category}:duplicate`);
        continue;
      }
      seenCategories.add(check.category);
      const tag = `${check.category}:${check.status}`;
      if (check.status === 'pending') {
        anyPending = true;
        unclearedChecks.push(tag);
        blockReasons.push(`check-pending:${check.category}`);
        continue;
      }
      if (check.status === 'waived') {
        if (NON_WAIVABLE.includes(check.category)) {
          unclearedChecks.push(tag);
          blockReasons.push(`check-non-waivable-waiver-not-accepted:${check.category}`);
        } else if (
          check.waivedBy !== 'commander' ||
          !check.waiveReason?.trim() ||
          !check.waiveEvidenceRef?.trim()
        ) {
          unclearedChecks.push(tag);
          blockReasons.push(`check-waiver-not-commander-or-incomplete:${check.category}`);
        } else {
          passedCheckCount += 1;
        }
        continue;
      }
      // pass / fail 须检查人(非备包人)+时刻+证据。
      if (!check.checkedBy?.trim() || !check.checkedAt || !check.evidenceRef?.trim()) {
        unclearedChecks.push(tag);
        blockReasons.push(`check-incomplete:${check.category}`);
        continue;
      }
      checkers.add(check.checkedBy);
      const checkedAt = parseTime(check.checkedAt, 'checkedAt');
      if (checkedAt > now) throw new Error(`checkedAt in future: ${check.category}`);
      earliestCheckedAt =
        earliestCheckedAt == null ? checkedAt : Math.min(earliestCheckedAt, checkedAt);
      lastCheckedAt = lastCheckedAt == null ? checkedAt : Math.max(lastCheckedAt, checkedAt);
      if (check.checkedBy === preparedBy) {
        unclearedChecks.push(tag);
        blockReasons.push(`check-self-check-not-accepted:${check.category}`);
        continue;
      }
      if (check.status === 'fail') {
        unclearedChecks.push(tag);
        blockReasons.push(`check-failed:${check.category}`);
        continue;
      }
      if (now - checkedAt > config.checkValidityHours * HOUR_MS) {
        anyStale = true;
        unclearedChecks.push(`${check.category}:stale`);
        blockReasons.push(`check-stale-recheck-required:${check.category}`);
        continue;
      }
      passedCheckCount += 1;
    }
    const missingCategories = CATEGORIES.filter((cat) => !seenCategories.has(cat));
    for (const cat of missingCategories) {
      unclearedChecks.push(`${cat}:missing`);
      blockReasons.push(`check-category-missing:${cat}`);
    }
    const clearanceExpiresAt =
      earliestCheckedAt != null
        ? earliestCheckedAt + config.checkValidityHours * HOUR_MS
        : null;
    const clearanceExpired =
      !moot && clearanceExpiresAt != null && now > clearanceExpiresAt;
    const dueSoon =
      !moot && !anyStale && clearanceExpiresAt != null &&
      clearanceExpiresAt - now > 0 &&
      clearanceExpiresAt - now <= config.dueSoonHours * HOUR_MS;

    // 独立核验:不得是申请人/备包人/任一检查人,不得早于最后检查。
    let verifiedAt: number | null = null;
    if (!c.verifiedBy?.trim() || !c.verifiedAt || !c.verifyEvidenceRef?.trim()) {
      blockReasons.push('awaiting-verification');
    } else {
      verifiedAt = parseTime(c.verifiedAt, 'verifiedAt');
      if (verifiedAt > now) throw new Error(`verifiedAt in future: ${clearanceCaseId}`);
      if (c.verifiedBy === requestedBy || c.verifiedBy === preparedBy || checkers.has(c.verifiedBy)) {
        blockReasons.push('verification-not-independent');
        verifiedAt = null;
      } else if (lastCheckedAt != null && verifiedAt < lastCheckedAt) {
        blockReasons.push('verification-before-checks-complete');
        verifiedAt = null;
      }
    }

    // 批准:只许指挥官,不得早于核验。
    let approvedAt: number | null = null;
    if (!c.approvedBy?.trim() || !c.approvedAt) {
      blockReasons.push('awaiting-approval');
    } else {
      const t = parseTime(c.approvedAt, 'approvedAt');
      if (t > now) throw new Error(`approvedAt in future: ${clearanceCaseId}`);
      if (c.approvedBy !== 'commander') {
        blockReasons.push('approval-not-commander-not-accepted');
      } else if (!c.approveReason?.trim() || !c.approveEvidenceRef?.trim()) {
        blockReasons.push('approval-reason-or-evidence-missing');
      } else if (verifiedAt == null || t < verifiedAt) {
        blockReasons.push('approval-before-verification-not-accepted');
      } else {
        approvedAt = t;
      }
    }

    let awaitingEffective = false;
    if (c.effectiveAt) {
      const t = parseTime(c.effectiveAt, 'effectiveAt');
      if (approvedAt != null && t < approvedAt) {
        throw new Error(`effectiveAt before approval: ${clearanceCaseId}`);
      }
      if (now < t) {
        awaitingEffective = true;
        blockReasons.push('awaiting-effective');
      }
    }

    let state: SendPacketClearanceState;
    if (moot) state = 'moot';
    else if (blockReasons.length === 0) state = 'clearance-ready';
    else if (
      clearanceExpired &&
      blockReasons.every((r) => r.startsWith('check-stale-recheck-required:'))
    ) {
      state = 'clearance-expired';
    } else if (
      (anyPending || missingCategories.length > 0) &&
      blockReasons.every(
        (r) => r.startsWith('check-pending:') || r.startsWith('check-category-missing:'),
      )
    ) {
      state = 'awaiting-checks';
    } else if (awaitingEffective && blockReasons.every((r) => r === 'awaiting-effective')) {
      state = 'awaiting-effective';
    } else if (
      blockReasons.every((r) => r === 'awaiting-verification' || r === 'awaiting-approval')
    ) {
      state = blockReasons.includes('awaiting-verification')
        ? 'awaiting-verification'
        : 'awaiting-approval';
    } else state = 'blocked';

    items.push({
      clearanceCaseId,
      packetRef,
      state,
      doorCount: c.doorCount,
      checkCount: c.checks.length,
      passedCheckCount,
      unclearedChecks,
      missingCategories,
      clearanceExpiresAt:
        clearanceExpiresAt != null ? new Date(clearanceExpiresAt).toISOString() : null,
      dueSoon,
      blockReasons,
    });
  }

  const byState = (s: SendPacketClearanceState) => items.filter((i) => i.state === s);
  const counts = {
    total: items.length,
    blocked: byState('blocked').length,
    awaitingChecks: byState('awaiting-checks').length,
    awaitingVerification: byState('awaiting-verification').length,
    awaitingApproval: byState('awaiting-approval').length,
    awaitingEffective: byState('awaiting-effective').length,
    clearanceExpired: byState('clearance-expired').length,
    clearanceReady: byState('clearance-ready').length,
    moot: byState('moot').length,
  };
  const passed =
    config.enabled && items.length > 0 && items.every((i) => i.blockReasons.length === 0);

  return {
    kind: 'meaning-engine-doors-send-packet-clearance',
    passed,
    items,
    counts,
    unclearedChecks: items.flatMap((i) => i.unclearedChecks),
    dueSoon: items.filter((i) => i.dueSoon).map((i) => i.clearanceCaseId),
    moot: byState('moot').map((i) => i.clearanceCaseId),
    clearanceClear: config.enabled
      ? [...new Set(items.filter((i) => i.state === 'clearance-ready').map((i) => i.packetRef))]
      : [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketClearanceClear(
  cases: SendPacketClearanceCase[],
  nowIso: string,
  config: SendPacketClearanceConfig = DEFAULT_SEND_PACKET_CLEARANCE_CONFIG,
): SendPacketClearanceVerdict {
  const verdict = evaluateSendPacketClearance(cases, nowIso, config);
  if (!verdict.passed) {
    const reasons = verdict.items.flatMap((i) =>
      i.blockReasons.map((r) => `${i.clearanceCaseId}:${r}`),
    );
    throw new Error(
      `send packet clearance not clear: ${reasons.length ? reasons.join(', ') : 'empty-or-disabled'}`,
    );
  }
  return verdict;
}
