// 意义引擎释放包暂扣口径 · 真接线新功能片 (liudi-new-s3w114-1225, 2026-12-25)
//
// 建在释放包冻结/裁定片之上:冻结管许可争议/安全事件/法律保留
// 等正式冻住(长时、须指挥官确认),裁定管最终释放决定,本片管
// 暂扣本身——包已备好甚至已裁定放行,因下游未就绪/预算等待/
// 窗口未到/依赖未齐/容量不足/运营暂停被短时扣住不许发出:
// - 暂扣绑死包:每案须 holdCaseId+packetRef+packetDigest
//   (64 位十六进制)+doorCount+备包人+申请人;摘要坏逐件点名
//   恒挡,不拿扣 A 包的案子扣 B 包。声称已发出/已送达直接抛:
//   暂扣只决定能不能发,不等于已真发出。
// - 成因与角色登记:成因只认登记六类 downstream-not-ready/
//   budget-wait/window-wait/dependency-wait/capacity-wait/
//   operator-pause,成因外抛;budget-wait 须 budgetRef,
//   window-wait 须 windowRef,dependency-wait 须 dependencyRef,
//   capacity-wait 须 capacityRef。暂扣人角色只认 commander/
//   liudi/operator/system-scheduler,角色外抛;system-scheduler
//   须 schedulerRef。暂扣是日常运营动作,不必逐笔指挥官确认;
//   但单次暂扣时长超确认线(可配)须指挥官确认+确认证据,
//   未确认明标 hold-unconfirmed 恒挡,但 fail-closed 照样扣住
//   不放行——宁可误扣不可误发。长时争议走冻结片,不拿暂扣
//   冒充冻结绕过确认。
// - 范围分账:scope 只认 full/partial;full 暂扣门数须等于
//   doorCount,partial 须 0<暂扣门数<doorCount,对不上逐件
//   点名;partial 的未扣门数如实报 releasableDoorCount,
//   但只要有暂扣在身整批 passed 恒 false,不拿部分未扣冒充
//   整包可发。同一包多笔不同成因暂扣可叠加,须逐笔解除才
//   算清;同包同成因重复暂扣直接抛不双计。
// - 时限与续扣:暂扣必须有 expiresAt,无期限暂扣恒挡(无期限
//   是冻结不是暂扣);单次暂扣时长超上限(可配,小时计)恒挡
//   须走续扣或转冻结。续扣只许原暂扣人或指挥官带理由+证据,
//   须在到期前续(到期后不许续扣复活,须新立案),新到期须晚
//   于旧到期、单次续扣不超上限(可配)、续扣次数有封顶(可配),
//   不合格续扣不采信、到期不变。到期未解不自动放行:明标
//   hold-expired 恒挡须复核处置,held 照旧。暂扣龄超升级线
//   (可配)明标 escalated 逐件点名,临近到期列 dueSoon。
// - 解除独立:解除只许原暂扣人或指挥官带理由+证据,他人代解
//   不采信;不得早于暂扣、不得在未来。包已被取代/已召回的
//   暂扣明标 moot 恒挡走新案,不拿旧包暂扣套新包。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常出数,releaseClear 恒空、passed 恒 false、断言抛。
//   暂扣解除 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本暂扣模型内在册暂扣案 0 个,真数未翻。
// 本片只判读释放包暂扣案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketHoldGround =
  | 'downstream-not-ready'
  | 'budget-wait'
  | 'window-wait'
  | 'dependency-wait'
  | 'capacity-wait'
  | 'operator-pause';
export type SendPacketHoldRole = 'commander' | 'liudi' | 'operator' | 'system-scheduler';
export type SendPacketHoldScope = 'full' | 'partial';

export interface SendPacketHoldConfig {
  /** 释放包暂扣开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 单次暂扣最长小时数,可配;超此须续扣或转冻结。 */
  maxHoldHours: number;
  /** 超此小时数的暂扣须指挥官确认,可配。 */
  commanderConfirmHours: number;
  /** 暂扣龄升级线小时数,可配。 */
  escalationHours: number;
  /** 临近到期提醒小时数,可配。 */
  dueSoonHours: number;
  /** 续扣次数封顶,可配。 */
  maxRenewals: number;
  /** 单次续扣最长小时数,可配。 */
  maxRenewalHours: number;
}

export const DEFAULT_SEND_PACKET_HOLD_CONFIG: SendPacketHoldConfig = {
  enabled: false,
  maxHoldHours: 72,
  commanderConfirmHours: 24,
  escalationHours: 24,
  dueSoonHours: 4,
  maxRenewals: 3,
  maxRenewalHours: 72,
};

/** 释放包暂扣快照(2026-12-25 17:51 CST):208 门 ready,在册暂扣案 0 个,真数未翻。 */
export const SEND_PACKET_HOLD_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:51:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  activeHolds: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketHoldRenewal {
  /** 续扣人;只许原暂扣人或指挥官。 */
  renewedBy: string;
  /** 续扣人角色;只许 commander 或与原暂扣人同人。 */
  role: string;
  /** 续扣决定时刻 ISO;须在当前到期前,不得在未来。 */
  renewedAt: string;
  /** 新到期时刻 ISO;须晚于当前到期。 */
  newExpiresAt: string;
  /** 续扣理由;必填。 */
  reason?: string | null;
  /** 续扣证据指针;必填。 */
  evidenceRef?: string | null;
}

export interface SendPacketHoldRelease {
  /** 解除人;只许原暂扣人或指挥官。 */
  releasedBy: string;
  /** 解除人角色;只许 commander 或与原暂扣人同人。 */
  role: string;
  /** 解除时刻 ISO;不得早于暂扣、不得在未来。 */
  releasedAt: string;
  /** 解除理由;必填。 */
  reason?: string | null;
  /** 解除证据指针;必填。 */
  evidenceRef?: string | null;
}

export interface SendPacketHoldCase {
  /** 暂扣案号;必填,批内不得重复。 */
  holdCaseId: string;
  /** 释放包引用;必填。 */
  packetRef: string;
  /** 包摘要 sha256(64 位十六进制);暂扣绑死此摘要。 */
  packetDigest?: string | null;
  /** 包内门数;必填正整数。 */
  doorCount: number;
  /** 暂扣范围;只认 full/partial。 */
  scope: SendPacketHoldScope;
  /** 暂扣门数;full 须等于 doorCount,partial 须小于 doorCount。 */
  heldDoorCount: number;
  /** 备包人;必填。 */
  preparedBy: string;
  /** 申请人;必填。 */
  requestedBy: string;
  /** 暂扣人;必填。 */
  heldBy: string;
  /** 暂扣人角色;只认登记四类。 */
  holderRole: SendPacketHoldRole;
  /** 暂扣成因;只认登记六类。 */
  ground: SendPacketHoldGround;
  /** 暂扣时刻 ISO;不得在未来。 */
  heldAt: string;
  /** 暂扣理由;必填。 */
  reason?: string | null;
  /** 暂扣证据指针;必填。 */
  evidenceRef?: string | null;
  /** 到期时刻 ISO;必填,无期限暂扣恒挡。 */
  expiresAt?: string | null;
  /** 预算引用;budget-wait 必填。 */
  budgetRef?: string | null;
  /** 窗口引用;window-wait 必填。 */
  windowRef?: string | null;
  /** 依赖引用;dependency-wait 必填。 */
  dependencyRef?: string | null;
  /** 容量引用;capacity-wait 必填。 */
  capacityRef?: string | null;
  /** 调度器引用;system-scheduler 暂扣必填。 */
  schedulerRef?: string | null;
  /** 指挥官确认人;超确认线的暂扣必填且须为 commander。 */
  confirmedBy?: string | null;
  /** 指挥官确认证据;超确认线的暂扣必填。 */
  confirmEvidenceRef?: string | null;
  /** 续扣记录;逐笔判读,不合格不采信。 */
  renewals?: SendPacketHoldRenewal[];
  /** 解除记录;未解除为 null。 */
  release?: SendPacketHoldRelease | null;
  /** 包已被新包取代;true 明标 moot。 */
  packetSuperseded?: boolean;
  /** 包已被召回;true 明标 moot。 */
  packetRecalled?: boolean;
  /** 声称已发出时刻;有值直接抛,本片永不真发出。 */
  sentAt?: string | null;
  /** 声称已送达时刻;有值直接抛。 */
  deliveredAt?: string | null;
}

export type SendPacketHoldState =
  | 'blocked'
  | 'active-hold'
  | 'hold-expired'
  | 'released'
  | 'moot';

export interface SendPacketHoldItem {
  holdCaseId: string;
  packetRef: string;
  state: SendPacketHoldState;
  ground: SendPacketHoldGround;
  scope: SendPacketHoldScope;
  doorCount: number;
  heldDoorCount: number;
  /** 未扣门数;partial 如实报,full 为 0,不冒充整包可发。 */
  releasableDoorCount: number;
  /** 当前是否仍扣住(到期未解照样 true,不自动放行)。 */
  held: boolean;
  /** 有效到期时刻(采信续扣后);无到期为 null 不垫。 */
  expiresAt: string | null;
  /** 暂扣龄小时数(向下取整)。 */
  ageHours: number;
  /** 暂扣龄超升级线且仍扣住。 */
  escalated: boolean;
  /** 临近到期。 */
  dueSoon: boolean;
  /** 已采信续扣次数。 */
  renewalCount: number;
  /** 本件挡因逐项点名。 */
  blockReasons: string[];
}

export interface SendPacketHoldVerdict {
  kind: 'meaning-engine-doors-send-packet-hold';
  /** 全批无挡因且开关开才 true;空批恒 false。 */
  passed: boolean;
  items: SendPacketHoldItem[];
  counts: {
    total: number;
    blocked: number;
    activeHold: number;
    holdExpired: number;
    released: number;
    moot: number;
    escalated: number;
  };
  activeHold: string[];
  holdExpired: string[];
  escalated: string[];
  dueSoon: string[];
  moot: string[];
  /** 仍被扣住的包(去重);到期未解仍在列。 */
  heldPackets: string[];
  /** 暂扣已解除的包(开关关恒空);解除 ≠ 已真发出。 */
  releaseClear: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const HOUR_MS = 3_600_000;
const GROUNDS: SendPacketHoldGround[] = [
  'downstream-not-ready',
  'budget-wait',
  'window-wait',
  'dependency-wait',
  'capacity-wait',
  'operator-pause',
];
const ROLES: SendPacketHoldRole[] = ['commander', 'liudi', 'operator', 'system-scheduler'];
const SCOPES: SendPacketHoldScope[] = ['full', 'partial'];

function parseTime(value: string, field: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`invalid time ${field}: ${value}`);
  return t;
}

function requireText(value: string | null | undefined, field: string): string {
  if (!value || !value.trim()) throw new Error(`missing ${field}`);
  return value;
}

function validateConfig(config: SendPacketHoldConfig): void {
  for (const [k, v] of [
    ['maxHoldHours', config.maxHoldHours],
    ['commanderConfirmHours', config.commanderConfirmHours],
    ['escalationHours', config.escalationHours],
    ['dueSoonHours', config.dueSoonHours],
    ['maxRenewals', config.maxRenewals],
    ['maxRenewalHours', config.maxRenewalHours],
  ] as const) {
    if (!Number.isFinite(v) || v <= 0) throw new Error(`invalid config ${k}: ${v}`);
  }
  if (config.dueSoonHours >= config.maxHoldHours) {
    throw new Error('invalid config dueSoonHours must be < maxHoldHours');
  }
  if (config.escalationHours > config.maxHoldHours) {
    throw new Error('invalid config escalationHours must be <= maxHoldHours');
  }
  if (config.commanderConfirmHours > config.maxHoldHours) {
    throw new Error('invalid config commanderConfirmHours must be <= maxHoldHours');
  }
}

export function evaluateSendPacketHold(
  cases: SendPacketHoldCase[],
  nowIso: string,
  config: SendPacketHoldConfig = DEFAULT_SEND_PACKET_HOLD_CONFIG,
): SendPacketHoldVerdict {
  validateConfig(config);
  const now = parseTime(nowIso, 'now');
  const seenCases = new Set<string>();
  const seenPacketGround = new Set<string>();
  const items: SendPacketHoldItem[] = [];

  for (const c of cases) {
    const holdCaseId = requireText(c.holdCaseId, 'holdCaseId');
    if (seenCases.has(holdCaseId)) throw new Error(`duplicate holdCaseId: ${holdCaseId}`);
    seenCases.add(holdCaseId);
    const packetRef = requireText(c.packetRef, 'packetRef');
    if (!GROUNDS.includes(c.ground)) throw new Error(`unknown hold ground: ${c.ground}`);
    if (!ROLES.includes(c.holderRole)) throw new Error(`unknown holder role: ${c.holderRole}`);
    if (!SCOPES.includes(c.scope)) throw new Error(`unknown hold scope: ${c.scope}`);
    requireText(c.preparedBy, 'preparedBy');
    requireText(c.requestedBy, 'requestedBy');
    const heldBy = requireText(c.heldBy, 'heldBy');
    if (!Number.isInteger(c.doorCount) || c.doorCount <= 0) {
      throw new Error(`invalid doorCount: ${holdCaseId}`);
    }
    if (!Number.isInteger(c.heldDoorCount) || c.heldDoorCount <= 0) {
      throw new Error(`invalid heldDoorCount: ${holdCaseId}`);
    }
    const heldAt = parseTime(requireText(c.heldAt, 'heldAt'), 'heldAt');
    if (heldAt > now) throw new Error(`heldAt in future: ${holdCaseId}`);
    if (c.sentAt) throw new Error(`sent claim not accepted, hold never sends here: ${holdCaseId}`);
    if (c.deliveredAt) throw new Error(`delivered claim not accepted here: ${holdCaseId}`);

    // 同包同成因重复暂扣不双计;已解除案不占位。
    if (!c.release) {
      const key = `${packetRef}:${c.ground}`;
      if (seenPacketGround.has(key)) throw new Error(`duplicate hold ground for packet: ${key}`);
      seenPacketGround.add(key);
    }

    const blockReasons: string[] = [];
    if (!c.packetDigest || !/^[0-9a-f]{64}$/i.test(c.packetDigest)) {
      blockReasons.push('packet-digest-missing-or-invalid');
    }
    if (!c.reason?.trim()) blockReasons.push('hold-reason-missing');
    if (!c.evidenceRef?.trim()) blockReasons.push('hold-evidence-missing');
    if (c.scope === 'full' && c.heldDoorCount !== c.doorCount) {
      blockReasons.push('full-hold-door-count-mismatch');
    }
    if (c.scope === 'partial' && c.heldDoorCount >= c.doorCount) {
      blockReasons.push('partial-hold-covers-all-doors');
    }
    if (c.ground === 'budget-wait' && !c.budgetRef?.trim()) {
      blockReasons.push('budget-wait-ref-missing');
    }
    if (c.ground === 'window-wait' && !c.windowRef?.trim()) {
      blockReasons.push('window-wait-ref-missing');
    }
    if (c.ground === 'dependency-wait' && !c.dependencyRef?.trim()) {
      blockReasons.push('dependency-wait-ref-missing');
    }
    if (c.ground === 'capacity-wait' && !c.capacityRef?.trim()) {
      blockReasons.push('capacity-wait-ref-missing');
    }
    if (c.holderRole === 'system-scheduler' && !c.schedulerRef?.trim()) {
      blockReasons.push('system-scheduler-hold-without-scheduler-ref');
    }

    const moot = Boolean(c.packetSuperseded || c.packetRecalled);
    if (c.packetSuperseded) blockReasons.push('packet-superseded-hold-moot');
    if (c.packetRecalled) blockReasons.push('packet-recalled-hold-moot');

    // 到期与续扣:无期限恒挡(那是冻结不是暂扣),不合格续扣
    // 不采信、到期不变;到期后不许续扣复活。
    let expiresAtMs: number | null = null;
    if (!c.expiresAt) {
      blockReasons.push('indefinite-hold-not-allowed');
    } else {
      expiresAtMs = parseTime(c.expiresAt, 'expiresAt');
      if (expiresAtMs <= heldAt) throw new Error(`expiresAt not after heldAt: ${holdCaseId}`);
      if (expiresAtMs - heldAt > config.maxHoldHours * HOUR_MS) {
        blockReasons.push('hold-duration-over-max');
      }
      // 超确认线的长暂扣须指挥官确认;未确认恒挡但照样扣住。
      if (
        c.holderRole !== 'commander' &&
        expiresAtMs - heldAt > config.commanderConfirmHours * HOUR_MS &&
        (c.confirmedBy !== 'commander' || !c.confirmEvidenceRef?.trim())
      ) {
        blockReasons.push('hold-unconfirmed-by-commander');
      }
    }
    let renewalCount = 0;
    for (const ren of c.renewals ?? []) {
      const renewedBy = requireText(ren.renewedBy, 'renewedBy');
      const renewedAt = parseTime(requireText(ren.renewedAt, 'renewedAt'), 'renewedAt');
      const newExpiresAt = parseTime(requireText(ren.newExpiresAt, 'newExpiresAt'), 'newExpiresAt');
      if (renewedAt < heldAt) throw new Error(`renewal before hold: ${holdCaseId}`);
      if (renewedAt > now) throw new Error(`renewedAt in future: ${holdCaseId}`);
      if (ren.role !== 'commander' && renewedBy !== heldBy) {
        blockReasons.push('renewal-not-holder-or-commander-not-accepted');
      } else if (!ren.reason?.trim() || !ren.evidenceRef?.trim()) {
        blockReasons.push('renewal-reason-or-evidence-missing');
      } else if (expiresAtMs == null) {
        blockReasons.push('renewal-on-indefinite-hold');
      } else if (renewedAt >= expiresAtMs) {
        blockReasons.push('renewal-after-expiry-not-accepted');
      } else if (newExpiresAt <= expiresAtMs) {
        blockReasons.push('renewal-not-extending');
      } else if (newExpiresAt - expiresAtMs > config.maxRenewalHours * HOUR_MS) {
        blockReasons.push('renewal-over-max-hours');
      } else if (renewalCount >= config.maxRenewals) {
        blockReasons.push('renewal-count-over-cap');
      } else {
        expiresAtMs = newExpiresAt;
        renewalCount += 1;
      }
    }

    // 解除:只许原暂扣人或指挥官带理由证据,他人代解不采信。
    let released = false;
    if (c.release) {
      const r = c.release;
      const releasedBy = requireText(r.releasedBy, 'releasedBy');
      const releasedAt = parseTime(requireText(r.releasedAt, 'releasedAt'), 'releasedAt');
      if (releasedAt < heldAt) throw new Error(`released before hold: ${holdCaseId}`);
      if (releasedAt > now) throw new Error(`releasedAt in future: ${holdCaseId}`);
      if (r.role !== 'commander' && releasedBy !== heldBy) {
        blockReasons.push('release-not-holder-or-commander-not-accepted');
      } else if (!r.reason?.trim() || !r.evidenceRef?.trim()) {
        blockReasons.push('release-reason-or-evidence-missing');
      } else released = true;
    }

    const expired = !released && !moot && expiresAtMs != null && now >= expiresAtMs;
    if (expired) blockReasons.push('hold-expired-needs-review');
    const ageHours = Math.floor((now - heldAt) / HOUR_MS);
    const escalated = !released && !moot && ageHours >= config.escalationHours;
    if (escalated) blockReasons.push('hold-age-escalated');
    const dueSoon =
      !released && !moot && !expired && expiresAtMs != null &&
      expiresAtMs - now <= config.dueSoonHours * HOUR_MS;
    if (!released && !moot && !expired) blockReasons.push('packet-held');

    let state: SendPacketHoldState;
    if (moot) state = 'moot';
    else if (released) state = blockReasons.length > 0 ? 'blocked' : 'released';
    else if (expired) state = 'hold-expired';
    else if (blockReasons.some((r) => r !== 'packet-held' && r !== 'hold-age-escalated')) {
      state = 'blocked';
    } else state = 'active-hold';

    items.push({
      holdCaseId,
      packetRef,
      state,
      ground: c.ground,
      scope: c.scope,
      doorCount: c.doorCount,
      heldDoorCount: c.heldDoorCount,
      releasableDoorCount: Math.max(0, c.doorCount - c.heldDoorCount),
      held: !released && !moot,
      expiresAt: expiresAtMs != null ? new Date(expiresAtMs).toISOString() : null,
      ageHours,
      escalated,
      dueSoon,
      renewalCount,
      blockReasons,
    });
  }

  const byState = (s: SendPacketHoldState) => items.filter((i) => i.state === s);
  const counts = {
    total: items.length,
    blocked: byState('blocked').length,
    activeHold: byState('active-hold').length,
    holdExpired: byState('hold-expired').length,
    released: byState('released').length,
    moot: byState('moot').length,
    escalated: items.filter((i) => i.escalated).length,
  };
  const passed = config.enabled && items.length > 0 && items.every((i) => i.blockReasons.length === 0);

  return {
    kind: 'meaning-engine-doors-send-packet-hold',
    passed,
    items,
    counts,
    activeHold: byState('active-hold').map((i) => i.holdCaseId),
    holdExpired: byState('hold-expired').map((i) => i.holdCaseId),
    escalated: items.filter((i) => i.escalated).map((i) => i.holdCaseId),
    dueSoon: items.filter((i) => i.dueSoon).map((i) => i.holdCaseId),
    moot: byState('moot').map((i) => i.holdCaseId),
    heldPackets: [...new Set(items.filter((i) => i.held).map((i) => i.packetRef))],
    releaseClear: config.enabled
      ? [...new Set(items.filter((i) => i.state === 'released').map((i) => i.packetRef))]
      : [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketHoldClear(
  cases: SendPacketHoldCase[],
  nowIso: string,
  config: SendPacketHoldConfig = DEFAULT_SEND_PACKET_HOLD_CONFIG,
): SendPacketHoldVerdict {
  const verdict = evaluateSendPacketHold(cases, nowIso, config);
  if (!verdict.passed) {
    const reasons = verdict.items.flatMap((i) => i.blockReasons.map((r) => `${i.holdCaseId}:${r}`));
    throw new Error(
      `send packet hold not clear: ${reasons.length ? reasons.join(', ') : 'empty-or-disabled'}`,
    );
  }
  return verdict;
}
