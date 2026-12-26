// 意义引擎释放包解除口径 · 真接线新功能片 (liudi-new-s3w115-1225, 2026-12-25)
//
// 建在释放包暂扣/冻结/申诉/裁定片之上:暂扣管短时运营扣住,
// 冻结管正式冻住,申诉管复核期自动冻结,裁定管最终释放决定,
// 本片管解除本身——一个包身上可能同时压着多笔挡因(暂扣+
// 冻结+申诉冻结+裁定暂缓+条件未满),解除必须逐笔清账,
// 只解一笔不许冒充整包可发:
// - 解除绑死包:每案须 releaseCaseId+packetRef+packetDigest
//   (64 位十六进制)+doorCount+备包人+申请人;摘要坏逐件
//   点名恒挡,不拿解 A 包的案子解 B 包。声称已发出/已送达
//   直接抛:解除只决定能不能发,不等于已真发出。
// - 挡因逐笔清账:挡因种类只认登记五类 hold/freeze/
//   appeal-stay/ruling-hold/conditional,种类外抛;声明挡因
//   数须与逐笔列出的挡因数全等,少报挡因逐件点名——藏一笔
//   挡因不报,整包解除不成立。挡因到期不自动解除:到期未清
//   明标 blocker-expired-not-auto-cleared 恒挡,须逐笔清。
// - 清账权限分开:hold 只许原暂扣人或指挥官清;freeze/
//   appeal-stay/ruling-hold 只许指挥官清,freeze 且成因为
//   legal-hold 另须 legalReleaseRef;conditional 须条件满足
//   证据。清账须时刻+理由+证据三齐,不得早于挡因发生、
//   不得在未来;无权清账/缺件不采信,该挡因仍压着。
// - 独立核验先于批准:核验人不得是申请人/备包人/任一清账
//   人,须时刻+证据;无核验 awaiting-verification。批准只许
//   指挥官带理由+证据、不得早于核验;无批准
//   awaiting-approval。批准有有效期(可配),过期
//   approval-expired 须重新核验批准;生效未到
//   awaiting-effective;临近批准到期列 dueSoon。
// - 范围分账:scope 只认 full/partial;full 解除门数须等于
//   doorCount,partial 须小于,剩余未解门数如实报但整批
//   恒不通过。附条件逐条满足须时刻+证据且不早于批准,
//   未满 conditional-pending;异议未消解恒挡;批准后新增
//   挡因(re-blocked)恒挡走新案;包取代/召回 moot。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常出数,releaseClear 恒空、passed 恒 false、断言抛。
//   解除就绪 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本解除模型内在册解除案 0 个,真数未翻。
// 本片只判读释放包解除案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketReleaseBlockerKind =
  | 'hold'
  | 'freeze'
  | 'appeal-stay'
  | 'ruling-hold'
  | 'conditional';
export type SendPacketReleaseScope = 'full' | 'partial';

export interface SendPacketReleaseConfig {
  /** 释放包解除开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 批准有效期天数,可配;过期须重新核验批准。 */
  approvalValidityDays: number;
  /** 临近批准到期提醒小时数,可配。 */
  dueSoonHours: number;
}

export const DEFAULT_SEND_PACKET_RELEASE_CONFIG: SendPacketReleaseConfig = {
  enabled: false,
  approvalValidityDays: 3,
  dueSoonHours: 12,
};

/** 释放包解除快照(2026-12-25 17:53 CST):208 门 ready,在册解除案 0 个,真数未翻。 */
export const SEND_PACKET_RELEASE_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:53:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  releaseReady: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketReleaseBlocker {
  /** 挡因案号;必填,案内不得重复。 */
  blockerId: string;
  /** 挡因种类;只认登记五类。 */
  kind: SendPacketReleaseBlockerKind;
  /** 挡因成因;freeze 的 legal-hold 解除另须法律解除引用。 */
  ground?: string | null;
  /** 原暂扣人;hold 清账只许此人或指挥官。 */
  holder?: string | null;
  /** 挡因发生时刻 ISO;不得在未来。 */
  heldAt: string;
  /** 挡因已到期;到期不自动解除,未清仍恒挡。 */
  expired?: boolean;
  /** 清账人;未清为 null。 */
  clearedBy?: string | null;
  /** 清账人角色;freeze/appeal-stay/ruling-hold 只许 commander。 */
  clearedRole?: string | null;
  /** 清账时刻 ISO;不得早于挡因、不得在未来。 */
  clearedAt?: string | null;
  /** 清账理由;必填。 */
  clearReason?: string | null;
  /** 清账证据指针;必填。 */
  clearEvidenceRef?: string | null;
  /** 法律解除引用;freeze+legal-hold 必填。 */
  legalReleaseRef?: string | null;
}

export interface SendPacketReleaseCondition {
  /** 条件引用;必填。 */
  conditionRef: string;
  /** 满足时刻 ISO;须不早于批准、不得在未来。 */
  satisfiedAt?: string | null;
  /** 满足证据指针;必填。 */
  evidenceRef?: string | null;
}

export interface SendPacketReleaseCase {
  /** 解除案号;必填,批内不得重复。 */
  releaseCaseId: string;
  /** 释放包引用;必填,同包只许一笔未终态解除案。 */
  packetRef: string;
  /** 包摘要 sha256(64 位十六进制);解除绑死此摘要。 */
  packetDigest?: string | null;
  /** 包内门数;必填正整数。 */
  doorCount: number;
  /** 解除范围;只认 full/partial。 */
  scope: SendPacketReleaseScope;
  /** 解除门数;full 须等于 doorCount,partial 须小于。 */
  releasedDoorCount: number;
  /** 备包人;必填。 */
  preparedBy: string;
  /** 申请人;必填。 */
  requestedBy: string;
  /** 声明挡因总数;须与逐笔挡因数全等,少报恒挡。 */
  declaredBlockerCount: number;
  /** 逐笔挡因;逐笔清账才算清。 */
  blockers: SendPacketReleaseBlocker[];
  /** 核验人;不得是申请人/备包人/任一清账人。 */
  verifiedBy?: string | null;
  /** 核验时刻 ISO;不得在未来。 */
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
  /** 附条件;逐条满足须时刻+证据且不早于批准。 */
  conditions?: SendPacketReleaseCondition[];
  /** 异议未消解;true 恒挡。 */
  objectionOpen?: boolean;
  /** 批准后新增挡因;true 恒挡走新案。 */
  reBlocked?: boolean;
  /** 包已被新包取代;true 明标 moot。 */
  packetSuperseded?: boolean;
  /** 包已被召回;true 明标 moot。 */
  packetRecalled?: boolean;
  /** 声称已发出时刻;有值直接抛,本片永不真发出。 */
  sentAt?: string | null;
  /** 声称已送达时刻;有值直接抛。 */
  deliveredAt?: string | null;
}

export type SendPacketReleaseState =
  | 'blocked'
  | 'awaiting-verification'
  | 'awaiting-approval'
  | 'conditional-pending'
  | 'awaiting-effective'
  | 'approval-expired'
  | 'release-ready'
  | 'moot';

export interface SendPacketReleaseItem {
  releaseCaseId: string;
  packetRef: string;
  state: SendPacketReleaseState;
  scope: SendPacketReleaseScope;
  doorCount: number;
  releasedDoorCount: number;
  /** 剩余未解门数;partial 如实报,不冒充整包可发。 */
  remainingDoorCount: number;
  blockerCount: number;
  /** 已采信清账的挡因数。 */
  clearedBlockerCount: number;
  /** 未清挡因逐笔点名(kind:blockerId)。 */
  unclearedBlockers: string[];
  /** 批准到期时刻;无批准为 null 不垫。 */
  approvalExpiresAt: string | null;
  dueSoon: boolean;
  blockReasons: string[];
}

export interface SendPacketReleaseVerdict {
  kind: 'meaning-engine-doors-send-packet-release';
  passed: boolean;
  items: SendPacketReleaseItem[];
  counts: {
    total: number;
    blocked: number;
    awaitingVerification: number;
    awaitingApproval: number;
    conditionalPending: number;
    awaitingEffective: number;
    approvalExpired: number;
    releaseReady: number;
    moot: number;
  };
  unclearedBlockers: string[];
  dueSoon: string[];
  moot: string[];
  /** 解除就绪的包(开关关恒空);就绪 ≠ 已真发出。 */
  releaseClear: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const KINDS: SendPacketReleaseBlockerKind[] = [
  'hold',
  'freeze',
  'appeal-stay',
  'ruling-hold',
  'conditional',
];
const SCOPES: SendPacketReleaseScope[] = ['full', 'partial'];
const COMMANDER_ONLY: SendPacketReleaseBlockerKind[] = ['freeze', 'appeal-stay', 'ruling-hold'];

function parseTime(value: string, field: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`invalid time ${field}: ${value}`);
  return t;
}

function requireText(value: string | null | undefined, field: string): string {
  if (!value || !value.trim()) throw new Error(`missing ${field}`);
  return value;
}

function validateConfig(config: SendPacketReleaseConfig): void {
  if (!Number.isFinite(config.approvalValidityDays) || config.approvalValidityDays <= 0) {
    throw new Error(`invalid config approvalValidityDays: ${config.approvalValidityDays}`);
  }
  if (!Number.isFinite(config.dueSoonHours) || config.dueSoonHours <= 0) {
    throw new Error(`invalid config dueSoonHours: ${config.dueSoonHours}`);
  }
  if (config.dueSoonHours * HOUR_MS >= config.approvalValidityDays * DAY_MS) {
    throw new Error('invalid config dueSoonHours must be < approvalValidityDays');
  }
}

export function evaluateSendPacketRelease(
  cases: SendPacketReleaseCase[],
  nowIso: string,
  config: SendPacketReleaseConfig = DEFAULT_SEND_PACKET_RELEASE_CONFIG,
): SendPacketReleaseVerdict {
  validateConfig(config);
  const now = parseTime(nowIso, 'now');
  const seenCases = new Set<string>();
  const seenPackets = new Set<string>();
  const items: SendPacketReleaseItem[] = [];

  for (const c of cases) {
    const releaseCaseId = requireText(c.releaseCaseId, 'releaseCaseId');
    if (seenCases.has(releaseCaseId)) throw new Error(`duplicate releaseCaseId: ${releaseCaseId}`);
    seenCases.add(releaseCaseId);
    const packetRef = requireText(c.packetRef, 'packetRef');
    if (seenPackets.has(packetRef)) throw new Error(`duplicate release case for packet: ${packetRef}`);
    seenPackets.add(packetRef);
    if (!SCOPES.includes(c.scope)) throw new Error(`unknown release scope: ${c.scope}`);
    const preparedBy = requireText(c.preparedBy, 'preparedBy');
    const requestedBy = requireText(c.requestedBy, 'requestedBy');
    if (!Number.isInteger(c.doorCount) || c.doorCount <= 0) {
      throw new Error(`invalid doorCount: ${releaseCaseId}`);
    }
    if (!Number.isInteger(c.releasedDoorCount) || c.releasedDoorCount <= 0) {
      throw new Error(`invalid releasedDoorCount: ${releaseCaseId}`);
    }
    if (!Number.isInteger(c.declaredBlockerCount) || c.declaredBlockerCount < 0) {
      throw new Error(`invalid declaredBlockerCount: ${releaseCaseId}`);
    }
    if (!Array.isArray(c.blockers)) throw new Error(`blockers must be array: ${releaseCaseId}`);
    if (c.sentAt) throw new Error(`sent claim not accepted, release never sends here: ${releaseCaseId}`);
    if (c.deliveredAt) throw new Error(`delivered claim not accepted here: ${releaseCaseId}`);

    const blockReasons: string[] = [];
    if (!c.packetDigest || !/^[0-9a-f]{64}$/i.test(c.packetDigest)) {
      blockReasons.push('packet-digest-missing-or-invalid');
    }
    if (c.scope === 'full' && c.releasedDoorCount !== c.doorCount) {
      blockReasons.push('full-release-door-count-mismatch');
    }
    if (c.scope === 'partial' && c.releasedDoorCount >= c.doorCount) {
      blockReasons.push('partial-release-covers-all-doors');
    }
    if (c.scope === 'partial' && c.releasedDoorCount < c.doorCount) {
      blockReasons.push('partial-release-remaining-doors');
    }
    if (c.declaredBlockerCount !== c.blockers.length) {
      blockReasons.push('declared-blocker-count-mismatch');
    }
    const moot = Boolean(c.packetSuperseded || c.packetRecalled);
    if (c.packetSuperseded) blockReasons.push('packet-superseded-release-moot');
    if (c.packetRecalled) blockReasons.push('packet-recalled-release-moot');
    if (c.objectionOpen) blockReasons.push('objection-open');
    if (c.reBlocked) blockReasons.push('re-blocked-after-approval-new-case-required');

    // 挡因逐笔清账:权限分开,无权/缺件不采信,到期不自动清。
    const seenBlockers = new Set<string>();
    const unclearedBlockers: string[] = [];
    const clearers = new Set<string>();
    let clearedBlockerCount = 0;
    let lastClearedAt: number | null = null;
    for (const b of c.blockers) {
      const blockerId = requireText(b.blockerId, 'blockerId');
      if (seenBlockers.has(blockerId)) throw new Error(`duplicate blockerId: ${blockerId}`);
      seenBlockers.add(blockerId);
      if (!KINDS.includes(b.kind)) throw new Error(`unknown blocker kind: ${b.kind}`);
      const heldAt = parseTime(requireText(b.heldAt, 'heldAt'), 'heldAt');
      if (heldAt > now) throw new Error(`blocker heldAt in future: ${blockerId}`);
      const tag = `${b.kind}:${blockerId}`;
      if (!b.clearedBy?.trim() || !b.clearedAt) {
        unclearedBlockers.push(tag);
        blockReasons.push(
          b.expired ? `blocker-expired-not-auto-cleared:${tag}` : `blocker-uncleared:${tag}`,
        );
        continue;
      }
      clearers.add(b.clearedBy);
      const clearedAt = parseTime(b.clearedAt, 'clearedAt');
      if (clearedAt < heldAt) throw new Error(`cleared before blocker held: ${blockerId}`);
      if (clearedAt > now) throw new Error(`clearedAt in future: ${blockerId}`);
      let accepted = true;
      if (COMMANDER_ONLY.includes(b.kind) && b.clearedRole !== 'commander') {
        blockReasons.push(`blocker-clear-not-commander-not-accepted:${tag}`);
        accepted = false;
      } else if (
        b.kind === 'hold' &&
        b.clearedRole !== 'commander' &&
        b.clearedBy !== b.holder
      ) {
        blockReasons.push(`hold-clear-not-holder-or-commander-not-accepted:${tag}`);
        accepted = false;
      } else if (!b.clearReason?.trim() || !b.clearEvidenceRef?.trim()) {
        blockReasons.push(`blocker-clear-reason-or-evidence-missing:${tag}`);
        accepted = false;
      } else if (b.kind === 'freeze' && b.ground === 'legal-hold' && !b.legalReleaseRef?.trim()) {
        blockReasons.push(`legal-hold-clear-without-legal-release:${tag}`);
        accepted = false;
      }
      if (accepted) {
        clearedBlockerCount += 1;
        lastClearedAt = lastClearedAt == null ? clearedAt : Math.max(lastClearedAt, clearedAt);
      } else {
        unclearedBlockers.push(tag);
      }
    }

    // 独立核验:不得是申请人/备包人/任一清账人,不得早于清账。
    let verifiedAt: number | null = null;
    if (!c.verifiedBy?.trim() || !c.verifiedAt || !c.verifyEvidenceRef?.trim()) {
      blockReasons.push('awaiting-verification');
    } else {
      verifiedAt = parseTime(c.verifiedAt, 'verifiedAt');
      if (verifiedAt > now) throw new Error(`verifiedAt in future: ${releaseCaseId}`);
      if (c.verifiedBy === requestedBy || c.verifiedBy === preparedBy || clearers.has(c.verifiedBy)) {
        blockReasons.push('verification-not-independent');
        verifiedAt = null;
      } else if (lastClearedAt != null && verifiedAt < lastClearedAt) {
        blockReasons.push('verification-before-clearance-complete');
        verifiedAt = null;
      }
    }

    // 批准:只许指挥官,不得早于核验,有有效期。
    let approvedAt: number | null = null;
    let approvalExpiresAt: number | null = null;
    if (!c.approvedBy?.trim() || !c.approvedAt) {
      blockReasons.push('awaiting-approval');
    } else {
      const t = parseTime(c.approvedAt, 'approvedAt');
      if (t > now) throw new Error(`approvedAt in future: ${releaseCaseId}`);
      if (c.approvedBy !== 'commander') {
        blockReasons.push('approval-not-commander-not-accepted');
      } else if (!c.approveReason?.trim() || !c.approveEvidenceRef?.trim()) {
        blockReasons.push('approval-reason-or-evidence-missing');
      } else if (verifiedAt == null) {
        blockReasons.push('approval-before-verification-not-accepted');
      } else if (t < verifiedAt) {
        blockReasons.push('approval-before-verification-not-accepted');
      } else {
        approvedAt = t;
        approvalExpiresAt = t + config.approvalValidityDays * DAY_MS;
      }
    }
    const approvalExpired = approvedAt != null && approvalExpiresAt != null && now >= approvalExpiresAt;
    if (approvalExpired) blockReasons.push('approval-expired-needs-reverification');
    const dueSoon =
      !moot && !approvalExpired && approvalExpiresAt != null &&
      approvalExpiresAt - now <= config.dueSoonHours * HOUR_MS;

    // 附条件:逐条满足须时刻+证据且不早于批准。
    let conditionalPending = false;
    for (const cond of c.conditions ?? []) {
      const ref = requireText(cond.conditionRef, 'conditionRef');
      if (!cond.satisfiedAt || !cond.evidenceRef?.trim()) {
        conditionalPending = true;
        blockReasons.push(`condition-unmet:${ref}`);
        continue;
      }
      const t = parseTime(cond.satisfiedAt, 'satisfiedAt');
      if (t > now) throw new Error(`condition satisfiedAt in future: ${ref}`);
      if (approvedAt == null || t < approvedAt) {
        conditionalPending = true;
        blockReasons.push(`condition-satisfied-before-approval:${ref}`);
      }
    }

    let awaitingEffective = false;
    if (c.effectiveAt) {
      const t = parseTime(c.effectiveAt, 'effectiveAt');
      if (approvedAt != null && t < approvedAt) {
        throw new Error(`effectiveAt before approval: ${releaseCaseId}`);
      }
      if (now < t) {
        awaitingEffective = true;
        blockReasons.push('awaiting-effective');
      }
    }

    let state: SendPacketReleaseState;
    if (moot) state = 'moot';
    else if (blockReasons.length === 0) state = 'release-ready';
    else if (approvalExpired && blockReasons.every((r) => r === 'approval-expired-needs-reverification')) {
      state = 'approval-expired';
    } else if (conditionalPending && blockReasons.every((r) => r.startsWith('condition-'))) {
      state = 'conditional-pending';
    } else if (awaitingEffective && blockReasons.every((r) => r === 'awaiting-effective')) {
      state = 'awaiting-effective';
    } else if (blockReasons.every((r) => r === 'awaiting-verification' || r === 'awaiting-approval')) {
      state = blockReasons.includes('awaiting-verification')
        ? 'awaiting-verification'
        : 'awaiting-approval';
    } else state = 'blocked';

    items.push({
      releaseCaseId,
      packetRef,
      state,
      scope: c.scope,
      doorCount: c.doorCount,
      releasedDoorCount: c.releasedDoorCount,
      remainingDoorCount: Math.max(0, c.doorCount - c.releasedDoorCount),
      blockerCount: c.blockers.length,
      clearedBlockerCount,
      unclearedBlockers,
      approvalExpiresAt: approvalExpiresAt != null ? new Date(approvalExpiresAt).toISOString() : null,
      dueSoon,
      blockReasons,
    });
  }

  const byState = (s: SendPacketReleaseState) => items.filter((i) => i.state === s);
  const counts = {
    total: items.length,
    blocked: byState('blocked').length,
    awaitingVerification: byState('awaiting-verification').length,
    awaitingApproval: byState('awaiting-approval').length,
    conditionalPending: byState('conditional-pending').length,
    awaitingEffective: byState('awaiting-effective').length,
    approvalExpired: byState('approval-expired').length,
    releaseReady: byState('release-ready').length,
    moot: byState('moot').length,
  };
  const passed = config.enabled && items.length > 0 && items.every((i) => i.blockReasons.length === 0);

  return {
    kind: 'meaning-engine-doors-send-packet-release',
    passed,
    items,
    counts,
    unclearedBlockers: items.flatMap((i) => i.unclearedBlockers),
    dueSoon: items.filter((i) => i.dueSoon).map((i) => i.releaseCaseId),
    moot: byState('moot').map((i) => i.releaseCaseId),
    releaseClear: config.enabled
      ? [...new Set(items.filter((i) => i.state === 'release-ready').map((i) => i.packetRef))]
      : [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketReleaseClear(
  cases: SendPacketReleaseCase[],
  nowIso: string,
  config: SendPacketReleaseConfig = DEFAULT_SEND_PACKET_RELEASE_CONFIG,
): SendPacketReleaseVerdict {
  const verdict = evaluateSendPacketRelease(cases, nowIso, config);
  if (!verdict.passed) {
    const reasons = verdict.items.flatMap((i) => i.blockReasons.map((r) => `${i.releaseCaseId}:${r}`));
    throw new Error(
      `send packet release not clear: ${reasons.length ? reasons.join(', ') : 'empty-or-disabled'}`,
    );
  }
  return verdict;
}
