// 意义引擎释放包冻结口径 · 真接线新功能片 (liudi-new-s3w112-1225, 2026-12-25)
//
// 建在释放包裁定/申诉片之上:裁定管批准齐后的最终释放决定,
// 申诉管对裁定的复核与申诉期自动冻结,本片管独立冻结本身——
// 一包已备好甚至已裁定放行,因许可争议/摘要对不上/安全事件/
// 法律保留/指挥官令/数据质量问题被临时冻住,不许发出:
// - 冻结绑死包:每案须 freezeCaseId+packetRef+packetDigest
//   (64 位十六进制)+doorCount+备包人+申请人;摘要坏逐件点名
//   恒挡,不拿冻 A 包的案子冻 B 包。声称已发出/已送达直接抛:
//   冻结只决定能不能发,不等于已真发出。
// - 成因与角色登记:成因只认登记六类 license-dispute/
//   digest-mismatch/security-incident/legal-hold/
//   commander-order/data-quality,成因外抛;security-incident
//   须 incidentRef,legal-hold 须 legalRef。冻结人角色只认
//   commander/liudi/auditor/system-guard,角色外抛;auditor
//   须审计证据,system-guard 须 guardRef;非指挥官冻结须指挥官
//   确认+确认证据,未确认明标 freeze-unconfirmed 恒挡,但
//   fail-closed 照样冻住不放行——宁可误冻不可误发。
// - 范围分账:scope 只认 full/partial;full 冻结门数须等于
//   doorCount,partial 须 0<冻结门数<doorCount,对不上逐件
//   点名;partial 的未冻门数如实报 releasableDoorCount,
//   但只要有冻结在身整批 passed 恒 false,不拿部分未冻冒充
//   整包可发。同一包多笔不同成因冻结可叠加,须逐笔解除才
//   算清;同包同成因重复冻结直接抛不双计。
// - 时限与延期:冻结须有 expiresAt,无期限冻结恒挡,唯
//   legal-hold 带 legalRef 可 indefinite;单次冻结时长超
//   上限(可配)恒挡须走延期。延期只许指挥官带理由+证据,
//   新到期须晚于旧到期、单次延期不超上限(可配)、延期次数
//   有封顶(可配),不合格延期不采信、到期不变。到期未解不
//   自动放行:明标 freeze-expired 恒挡须复核处置,held 照旧。
//   冻结龄超升级线(可配)明标 escalated 逐件点名,临近到期
//   列 dueSoon。
// - 解除独立:解除只许指挥官带理由+证据,不得早于冻结、不得
//   在未来;legal-hold 解除另须 legalReleaseRef。包已被取代/
//   已召回的冻结明标 moot 恒挡走新案,不拿旧包冻结套新包。
// - 开关默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常出数,releaseClear 恒空、passed 恒 false、断言抛。
//   冻结解除 ≠ 已真发出 ≠ 已送达 ≠ 闭环 ≠ 验收。
// - 实盘快照(2026-12-25):208 门 ready 待送、delivered=0
//   chainClosed=0,本冻结模型内在册冻结案 0 个,真数未翻。
// 本片只判读释放包冻结案,不真发出、不碰 D1、不改包状态;
// delivered=false accepted=false price=null chainClosed=false。

export type SendPacketFreezeGround =
  | 'license-dispute'
  | 'digest-mismatch'
  | 'security-incident'
  | 'legal-hold'
  | 'commander-order'
  | 'data-quality';
export type SendPacketFreezeRole = 'commander' | 'liudi' | 'auditor' | 'system-guard';
export type SendPacketFreezeScope = 'full' | 'partial';

export interface SendPacketFreezeConfig {
  /** 释放包冻结开关,默认关 fail-closed。 */
  enabled: boolean;
  /** 单次冻结最长天数,可配;legal-hold 带 legalRef 豁免。 */
  maxFreezeDays: number;
  /** 冻结龄升级线天数,可配。 */
  escalationDays: number;
  /** 临近到期提醒天数,可配。 */
  dueSoonDays: number;
  /** 延期次数封顶,可配。 */
  maxExtensions: number;
  /** 单次延期最长天数,可配。 */
  maxExtensionDays: number;
}

export const DEFAULT_SEND_PACKET_FREEZE_CONFIG: SendPacketFreezeConfig = {
  enabled: false,
  maxFreezeDays: 14,
  escalationDays: 7,
  dueSoonDays: 1,
  maxExtensions: 2,
  maxExtensionDays: 14,
};

/** 释放包冻结快照(2026-12-25 17:47 CST):208 门 ready,在册冻结案 0 个,真数未翻。 */
export const SEND_PACKET_FREEZE_SNAPSHOT = {
  snapshotAt: '2026-12-25T17:47:00+08:00',
  readyDoors: 208,
  registeredCases: 0,
  activeFreezes: 0,
  sent: 0,
  delivered: 0,
  chainClosed: 0,
  accepted: false,
  price: null,
} as const;

export interface SendPacketFreezeExtension {
  /** 延期人;只许指挥官。 */
  extendedBy: string;
  /** 延期人角色;只许 commander。 */
  role: string;
  /** 延期决定时刻 ISO;不得早于冻结、不得在未来。 */
  extendedAt: string;
  /** 新到期时刻 ISO;须晚于当前到期。 */
  newExpiresAt: string;
  /** 延期理由;必填。 */
  reason?: string | null;
  /** 延期证据指针;必填。 */
  evidenceRef?: string | null;
}

export interface SendPacketFreezeLift {
  /** 解除人;只许指挥官。 */
  liftedBy: string;
  /** 解除人角色;只许 commander。 */
  role: string;
  /** 解除时刻 ISO;不得早于冻结、不得在未来。 */
  liftedAt: string;
  /** 解除理由;必填。 */
  reason?: string | null;
  /** 解除证据指针;必填。 */
  evidenceRef?: string | null;
  /** 法律保留解除引用;legal-hold 解除必填。 */
  legalReleaseRef?: string | null;
}

export interface SendPacketFreezeCase {
  /** 冻结案号;必填,批内不得重复。 */
  freezeCaseId: string;
  /** 释放包引用;必填。 */
  packetRef: string;
  /** 包摘要 sha256(64 位十六进制);冻结绑死此摘要。 */
  packetDigest?: string | null;
  /** 包内门数;必填正整数。 */
  doorCount: number;
  /** 冻结范围;只认 full/partial。 */
  scope: SendPacketFreezeScope;
  /** 冻结门数;full 须等于 doorCount,partial 须小于 doorCount。 */
  frozenDoorCount: number;
  /** 备包人;必填。 */
  preparedBy: string;
  /** 申请人;必填。 */
  requestedBy: string;
  /** 冻结人;必填。 */
  frozenBy: string;
  /** 冻结人角色;只认登记四类。 */
  freezerRole: SendPacketFreezeRole;
  /** 冻结成因;只认登记六类。 */
  ground: SendPacketFreezeGround;
  /** 冻结时刻 ISO;不得在未来。 */
  frozenAt: string;
  /** 冻结理由;必填。 */
  reason?: string | null;
  /** 冻结证据指针;必填。 */
  evidenceRef?: string | null;
  /** 到期时刻 ISO;无期限恒挡,legal-hold 带 legalRef 除外。 */
  expiresAt?: string | null;
  /** 安全事件引用;security-incident 必填。 */
  incidentRef?: string | null;
  /** 法律保留引用;legal-hold 必填。 */
  legalRef?: string | null;
  /** 审计证据指针;auditor 冻结必填。 */
  auditEvidenceRef?: string | null;
  /** 护栏引用;system-guard 冻结必填。 */
  guardRef?: string | null;
  /** 指挥官确认人;非指挥官冻结必填且须为 commander。 */
  confirmedBy?: string | null;
  /** 指挥官确认证据;非指挥官冻结必填。 */
  confirmEvidenceRef?: string | null;
  /** 延期记录;逐笔判读,不合格不采信。 */
  extensions?: SendPacketFreezeExtension[];
  /** 解除记录;未解除为 null。 */
  lift?: SendPacketFreezeLift | null;
  /** 包已被新包取代;true 明标 moot。 */
  packetSuperseded?: boolean;
  /** 包已被召回;true 明标 moot。 */
  packetRecalled?: boolean;
  /** 声称已发出时刻;有值直接抛,本片永不真发出。 */
  sentAt?: string | null;
  /** 声称已送达时刻;有值直接抛。 */
  deliveredAt?: string | null;
}

export type SendPacketFreezeState =
  | 'blocked'
  | 'active-freeze'
  | 'freeze-expired'
  | 'lifted'
  | 'moot';

export interface SendPacketFreezeItem {
  freezeCaseId: string;
  packetRef: string;
  state: SendPacketFreezeState;
  ground: SendPacketFreezeGround;
  scope: SendPacketFreezeScope;
  doorCount: number;
  frozenDoorCount: number;
  /** 未冻门数;partial 如实报,full 为 0,不冒充整包可发。 */
  releasableDoorCount: number;
  /** 当前是否仍冻住(到期未解照样 true,不自动放行)。 */
  held: boolean;
  /** 有效到期时刻(采信延期后);无期限 legal-hold 为 null 不垫。 */
  expiresAt: string | null;
  /** 冻结龄天数(向下取整)。 */
  ageDays: number;
  /** 冻结龄超升级线且仍冻住。 */
  escalated: boolean;
  /** 临近到期。 */
  dueSoon: boolean;
  /** 已采信延期次数。 */
  extensionCount: number;
  /** 本件挡因逐项点名。 */
  blockReasons: string[];
}

export interface SendPacketFreezeVerdict {
  kind: 'meaning-engine-doors-send-packet-freeze';
  /** 全批无挡因且开关开才 true;空批恒 false。 */
  passed: boolean;
  items: SendPacketFreezeItem[];
  counts: {
    total: number;
    blocked: number;
    activeFreeze: number;
    freezeExpired: number;
    lifted: number;
    moot: number;
    escalated: number;
  };
  activeFreeze: string[];
  freezeExpired: string[];
  escalated: string[];
  dueSoon: string[];
  moot: string[];
  /** 仍被冻住的包(去重);到期未解仍在列。 */
  heldPackets: string[];
  /** 冻结已解除的包(开关关恒空);解除 ≠ 已真发出。 */
  releaseClear: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DAY_MS = 86_400_000;
const GROUNDS: SendPacketFreezeGround[] = [
  'license-dispute',
  'digest-mismatch',
  'security-incident',
  'legal-hold',
  'commander-order',
  'data-quality',
];
const ROLES: SendPacketFreezeRole[] = ['commander', 'liudi', 'auditor', 'system-guard'];
const SCOPES: SendPacketFreezeScope[] = ['full', 'partial'];

function parseTime(value: string, field: string): number {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new Error(`invalid time ${field}: ${value}`);
  return t;
}

function requireText(value: string | null | undefined, field: string): string {
  if (!value || !value.trim()) throw new Error(`missing ${field}`);
  return value;
}

function validateConfig(config: SendPacketFreezeConfig): void {
  for (const [k, v] of [
    ['maxFreezeDays', config.maxFreezeDays],
    ['escalationDays', config.escalationDays],
    ['dueSoonDays', config.dueSoonDays],
    ['maxExtensions', config.maxExtensions],
    ['maxExtensionDays', config.maxExtensionDays],
  ] as const) {
    if (!Number.isFinite(v) || v <= 0) throw new Error(`invalid config ${k}: ${v}`);
  }
  if (config.dueSoonDays >= config.maxFreezeDays) {
    throw new Error('invalid config dueSoonDays must be < maxFreezeDays');
  }
  if (config.escalationDays > config.maxFreezeDays) {
    throw new Error('invalid config escalationDays must be <= maxFreezeDays');
  }
}

export function evaluateSendPacketFreeze(
  cases: SendPacketFreezeCase[],
  nowIso: string,
  config: SendPacketFreezeConfig = DEFAULT_SEND_PACKET_FREEZE_CONFIG,
): SendPacketFreezeVerdict {
  validateConfig(config);
  const now = parseTime(nowIso, 'now');
  const seenCases = new Set<string>();
  const seenPacketGround = new Set<string>();
  const items: SendPacketFreezeItem[] = [];

  for (const c of cases) {
    const freezeCaseId = requireText(c.freezeCaseId, 'freezeCaseId');
    if (seenCases.has(freezeCaseId)) throw new Error(`duplicate freezeCaseId: ${freezeCaseId}`);
    seenCases.add(freezeCaseId);
    const packetRef = requireText(c.packetRef, 'packetRef');
    if (!GROUNDS.includes(c.ground)) throw new Error(`unknown freeze ground: ${c.ground}`);
    if (!ROLES.includes(c.freezerRole)) throw new Error(`unknown freezer role: ${c.freezerRole}`);
    if (!SCOPES.includes(c.scope)) throw new Error(`unknown freeze scope: ${c.scope}`);
    requireText(c.preparedBy, 'preparedBy');
    requireText(c.requestedBy, 'requestedBy');
    requireText(c.frozenBy, 'frozenBy');
    if (!Number.isInteger(c.doorCount) || c.doorCount <= 0) {
      throw new Error(`invalid doorCount: ${freezeCaseId}`);
    }
    if (!Number.isInteger(c.frozenDoorCount) || c.frozenDoorCount <= 0) {
      throw new Error(`invalid frozenDoorCount: ${freezeCaseId}`);
    }
    const frozenAt = parseTime(requireText(c.frozenAt, 'frozenAt'), 'frozenAt');
    if (frozenAt > now) throw new Error(`frozenAt in future: ${freezeCaseId}`);
    if (c.sentAt) throw new Error(`sent claim not accepted, freeze never sends here: ${freezeCaseId}`);
    if (c.deliveredAt) throw new Error(`delivered claim not accepted here: ${freezeCaseId}`);

    // 同包同成因重复冻结不双计;已解除案不占位。
    if (!c.lift) {
      const key = `${packetRef}:${c.ground}`;
      if (seenPacketGround.has(key)) throw new Error(`duplicate freeze ground for packet: ${key}`);
      seenPacketGround.add(key);
    }

    const blockReasons: string[] = [];
    if (!c.packetDigest || !/^[0-9a-f]{64}$/i.test(c.packetDigest)) {
      blockReasons.push('packet-digest-missing-or-invalid');
    }
    if (!c.reason?.trim()) blockReasons.push('freeze-reason-missing');
    if (!c.evidenceRef?.trim()) blockReasons.push('freeze-evidence-missing');
    if (c.scope === 'full' && c.frozenDoorCount !== c.doorCount) {
      blockReasons.push('full-freeze-door-count-mismatch');
    }
    if (c.scope === 'partial' && c.frozenDoorCount >= c.doorCount) {
      blockReasons.push('partial-freeze-covers-all-doors');
    }
    if (c.ground === 'security-incident' && !c.incidentRef?.trim()) {
      blockReasons.push('security-incident-ref-missing');
    }
    if (c.ground === 'legal-hold' && !c.legalRef?.trim()) {
      blockReasons.push('legal-hold-ref-missing');
    }
    if (c.freezerRole === 'auditor' && !c.auditEvidenceRef?.trim()) {
      blockReasons.push('auditor-freeze-without-audit-evidence');
    }
    if (c.freezerRole === 'system-guard' && !c.guardRef?.trim()) {
      blockReasons.push('system-guard-freeze-without-guard-ref');
    }
    // 非指挥官冻结须指挥官确认;未确认恒挡但照样冻住。
    if (c.freezerRole !== 'commander') {
      if (c.confirmedBy !== 'commander' || !c.confirmEvidenceRef?.trim()) {
        blockReasons.push('freeze-unconfirmed-by-commander');
      }
    }

    const moot = Boolean(c.packetSuperseded || c.packetRecalled);
    if (c.packetSuperseded) blockReasons.push('packet-superseded-freeze-moot');
    if (c.packetRecalled) blockReasons.push('packet-recalled-freeze-moot');

    // 到期与延期:无期限恒挡(legal-hold 带 legalRef 除外),
    // 不合格延期不采信、到期不变。
    const legalIndefinite = c.ground === 'legal-hold' && Boolean(c.legalRef?.trim());
    let expiresAtMs: number | null = null;
    if (!c.expiresAt) {
      if (!legalIndefinite) blockReasons.push('indefinite-freeze-not-allowed');
    } else {
      expiresAtMs = parseTime(c.expiresAt, 'expiresAt');
      if (expiresAtMs <= frozenAt) throw new Error(`expiresAt not after frozenAt: ${freezeCaseId}`);
      if (!legalIndefinite && expiresAtMs - frozenAt > config.maxFreezeDays * DAY_MS) {
        blockReasons.push('freeze-duration-over-max');
      }
    }
    let extensionCount = 0;
    for (const ext of c.extensions ?? []) {
      requireText(ext.extendedBy, 'extendedBy');
      const extendedAt = parseTime(requireText(ext.extendedAt, 'extendedAt'), 'extendedAt');
      const newExpiresAt = parseTime(requireText(ext.newExpiresAt, 'newExpiresAt'), 'newExpiresAt');
      if (extendedAt < frozenAt) throw new Error(`extension before freeze: ${freezeCaseId}`);
      if (extendedAt > now) throw new Error(`extendedAt in future: ${freezeCaseId}`);
      if (ext.role !== 'commander') {
        blockReasons.push('extension-not-commander-not-accepted');
      } else if (!ext.reason?.trim() || !ext.evidenceRef?.trim()) {
        blockReasons.push('extension-reason-or-evidence-missing');
      } else if (expiresAtMs == null) {
        blockReasons.push('extension-on-indefinite-freeze');
      } else if (newExpiresAt <= expiresAtMs) {
        blockReasons.push('extension-not-extending');
      } else if (newExpiresAt - expiresAtMs > config.maxExtensionDays * DAY_MS) {
        blockReasons.push('extension-over-max-days');
      } else if (extensionCount >= config.maxExtensions) {
        blockReasons.push('extension-count-over-cap');
      } else {
        expiresAtMs = newExpiresAt;
        extensionCount += 1;
      }
    }

    // 解除:只许指挥官带理由证据;legal-hold 另须法律解除引用。
    let lifted = false;
    if (c.lift) {
      const l = c.lift;
      requireText(l.liftedBy, 'liftedBy');
      const liftedAt = parseTime(requireText(l.liftedAt, 'liftedAt'), 'liftedAt');
      if (liftedAt < frozenAt) throw new Error(`lifted before freeze: ${freezeCaseId}`);
      if (liftedAt > now) throw new Error(`liftedAt in future: ${freezeCaseId}`);
      if (l.role !== 'commander') blockReasons.push('lift-not-commander-not-accepted');
      else if (!l.reason?.trim() || !l.evidenceRef?.trim()) {
        blockReasons.push('lift-reason-or-evidence-missing');
      } else if (c.ground === 'legal-hold' && !l.legalReleaseRef?.trim()) {
        blockReasons.push('legal-hold-lift-without-legal-release');
      } else lifted = true;
    }

    const expired = !lifted && !moot && expiresAtMs != null && now >= expiresAtMs;
    if (expired) blockReasons.push('freeze-expired-needs-review');
    const ageDays = Math.floor((now - frozenAt) / DAY_MS);
    const escalated = !lifted && !moot && ageDays >= config.escalationDays;
    if (escalated) blockReasons.push('freeze-age-escalated');
    const dueSoon =
      !lifted && !moot && !expired && expiresAtMs != null &&
      expiresAtMs - now <= config.dueSoonDays * DAY_MS;
    if (!lifted && !moot && !expired) blockReasons.push('packet-frozen');

    let state: SendPacketFreezeState;
    if (moot) state = 'moot';
    else if (lifted) state = blockReasons.length > 0 ? 'blocked' : 'lifted';
    else if (expired) state = 'freeze-expired';
    else if (blockReasons.some((r) => r !== 'packet-frozen' && r !== 'freeze-age-escalated')) {
      state = 'blocked';
    } else state = 'active-freeze';

    items.push({
      freezeCaseId,
      packetRef,
      state,
      ground: c.ground,
      scope: c.scope,
      doorCount: c.doorCount,
      frozenDoorCount: c.frozenDoorCount,
      releasableDoorCount: Math.max(0, c.doorCount - c.frozenDoorCount),
      held: !lifted && !moot,
      expiresAt: expiresAtMs != null ? new Date(expiresAtMs).toISOString() : null,
      ageDays,
      escalated,
      dueSoon,
      extensionCount,
      blockReasons,
    });
  }

  const byState = (s: SendPacketFreezeState) => items.filter((i) => i.state === s);
  const counts = {
    total: items.length,
    blocked: byState('blocked').length,
    activeFreeze: byState('active-freeze').length,
    freezeExpired: byState('freeze-expired').length,
    lifted: byState('lifted').length,
    moot: byState('moot').length,
    escalated: items.filter((i) => i.escalated).length,
  };
  const passed = config.enabled && items.length > 0 && items.every((i) => i.blockReasons.length === 0);

  return {
    kind: 'meaning-engine-doors-send-packet-freeze',
    passed,
    items,
    counts,
    activeFreeze: byState('active-freeze').map((i) => i.freezeCaseId),
    freezeExpired: byState('freeze-expired').map((i) => i.freezeCaseId),
    escalated: items.filter((i) => i.escalated).map((i) => i.freezeCaseId),
    dueSoon: items.filter((i) => i.dueSoon).map((i) => i.freezeCaseId),
    moot: byState('moot').map((i) => i.freezeCaseId),
    heldPackets: [...new Set(items.filter((i) => i.held).map((i) => i.packetRef))],
    releaseClear: config.enabled
      ? [...new Set(items.filter((i) => i.state === 'lifted').map((i) => i.packetRef))]
      : [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSendPacketFreezeClear(
  cases: SendPacketFreezeCase[],
  nowIso: string,
  config: SendPacketFreezeConfig = DEFAULT_SEND_PACKET_FREEZE_CONFIG,
): SendPacketFreezeVerdict {
  const verdict = evaluateSendPacketFreeze(cases, nowIso, config);
  if (!verdict.passed) {
    const reasons = verdict.items.flatMap((i) => i.blockReasons.map((r) => `${i.freezeCaseId}:${r}`));
    throw new Error(
      `send packet freeze not clear: ${reasons.length ? reasons.join(', ') : 'empty-or-disabled'}`,
    );
  }
  return verdict;
}
