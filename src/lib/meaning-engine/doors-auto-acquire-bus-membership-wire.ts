// 数据源自动化获取升级第十三片:总线触发接会员开关口径
// (掌舵人2026-12-25 16:09 定自动化获取设计律;指挥官 16:14 原文订正:
//  现役农场加引擎管线升级成总线触发、会员开关、偏差验收;
//  掌舵人 14:54 定线:线是总线接会员系统给用户使用的 · liudi-auto-s1w30-1225)
//
// 本片只钉接线口径,不真触发、不碰 D1、不推仓:
// - 分工写死:总线(gw)只发触发信封,不许翻会员开关;会员系统是唯一控制面,
//   只验开关与档位,不许自己发触发。越界动作直接抛,不静默放行。
// - 用户权限=用户 AI 权限:开关记录按 userId 一份,actor(user/user-ai)
//   只作留痕,同一开关、同一档位判定,不另设第二套权限。
// - 双总开关默认关 fail-closed:接线总开关(wireEnabled)与每用户每源开关
//   (switchOn)默认全关;任一关,触发信封验票恒拒并逐项记拒绝原因。
// - 触发信封防重放:triggerId 全局唯一,同号重投直接抛,不重复验票/放行;
//   验票通过只记 verified 决定,不等于已真触发/已送达/已闭环。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

import type { MembershipTier } from './doors-auto-acquire-bus-trigger';

export type { MembershipTier };

const TIER_RANK: Record<MembershipTier, number> = { free: 0, entry: 1, mid: 2, high: 3 };

/** 触发发起方:只作留痕,权限与用户本人同一开关,不分两套。 */
export type WireActor = 'user' | 'user-ai';

/** 每用户每源一份开关记录:user 与 user-ai 共用这一份,不复制。 */
export interface MembershipSwitchRecord {
  userId: string;
  sourceId: string;
  /** 默认关;只有会员系统控制面能翻,总线翻开关直接抛。 */
  switchOn: boolean;
  tier: MembershipTier;
  /** 该源触发所需最低档;数值口径归会员系统,本片只记档位。 */
  requiredTier: MembershipTier;
  updatedAt: string;
  updatedBy: 'membership-control-plane';
}

/** 总线发出的触发信封:只携带请求,不携带放行结论。 */
export interface BusTriggerEnvelope {
  triggerId: string;
  userId: string;
  sourceId: string;
  actor: WireActor;
  emittedAt: string;
  emittedBy: 'gw-bus';
}

export type WireDenyReason =
  | 'wire-disabled'
  | 'switch-record-missing'
  | 'membership-switch-off'
  | 'tier-insufficient';

export interface WireVerification {
  triggerId: string;
  userId: string;
  sourceId: string;
  actor: WireActor;
  /** true 只表示会员验票通过,不等于已真触发/已送达/已闭环。 */
  verified: boolean;
  denyReasons: WireDenyReason[];
  verifiedAt: string;
  verifiedBy: 'membership-system';
  delivered: false;
  chainClosed: false;
}

export interface AutoAcquireBusMembershipWire {
  /** 接线总开关:默认关 fail-closed。 */
  wireEnabled: boolean;
  /** key = `${userId}::${sourceId}`,用户与用户 AI 共用同一条。 */
  switches: Map<string, MembershipSwitchRecord>;
  envelopes: Map<string, BusTriggerEnvelope>;
  verifications: WireVerification[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function createAutoAcquireBusMembershipWire(
  wireEnabled = false,
): AutoAcquireBusMembershipWire {
  return {
    wireEnabled,
    switches: new Map(),
    envelopes: new Map(),
    verifications: [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

function switchKey(userId: string, sourceId: string): string {
  return `${userId}::${sourceId}`;
}

/**
 * 会员系统控制面登记/翻开关:唯一能写开关记录的入口。
 * caller 不是 membership-control-plane(尤其总线)直接抛,越界不静默。
 * 新登记默认关,翻开须显式 switchOn=true。
 */
export function setMembershipSwitchViaControlPlane(
  wire: AutoAcquireBusMembershipWire,
  input: {
    userId: string;
    sourceId: string;
    tier: MembershipTier;
    requiredTier?: MembershipTier;
    switchOn?: boolean;
    caller: string;
  },
  at: string,
): MembershipSwitchRecord {
  if (input.caller !== 'membership-control-plane') {
    throw new Error(
      `auto-acquire-wire: switch write by ${input.caller} rejected, membership control plane only`,
    );
  }
  if (!input.userId.trim() || !input.sourceId.trim()) {
    throw new Error('auto-acquire-wire: userId and sourceId required');
  }
  const record: MembershipSwitchRecord = {
    userId: input.userId,
    sourceId: input.sourceId,
    switchOn: input.switchOn ?? false,
    tier: input.tier,
    requiredTier: input.requiredTier ?? 'entry',
    updatedAt: at,
    updatedBy: 'membership-control-plane',
  };
  wire.switches.set(switchKey(record.userId, record.sourceId), record);
  return record;
}

/**
 * 总线发触发信封:唯一能发信封的入口,emitter 不是 gw-bus 直接抛
 * (会员系统不许自己发触发)。triggerId 重投直接抛防重放。
 * 发信封不验票、不放行、不真触发。
 */
export function emitBusTriggerEnvelope(
  wire: AutoAcquireBusMembershipWire,
  input: {
    triggerId: string;
    userId: string;
    sourceId: string;
    actor: WireActor;
    emitter: string;
  },
  emittedAt: string,
): BusTriggerEnvelope {
  if (input.emitter !== 'gw-bus') {
    throw new Error(
      `auto-acquire-wire: trigger emit by ${input.emitter} rejected, gw bus only`,
    );
  }
  if (!input.triggerId.trim() || !input.userId.trim() || !input.sourceId.trim()) {
    throw new Error('auto-acquire-wire: triggerId, userId and sourceId required');
  }
  if (wire.envelopes.has(input.triggerId)) {
    throw new Error(`auto-acquire-wire: duplicate triggerId ${input.triggerId} rejected`);
  }
  const envelope: BusTriggerEnvelope = {
    triggerId: input.triggerId,
    userId: input.userId,
    sourceId: input.sourceId,
    actor: input.actor,
    emittedAt,
    emittedBy: 'gw-bus',
  };
  wire.envelopes.set(envelope.triggerId, envelope);
  return envelope;
}

/**
 * 会员系统验票:接线总开关开 / 开关记录存在 / 开关开 / 档位够,四闸全过才 verified。
 * 任一不过 fail-closed 恒拒,拒绝原因逐项记账不藏;actor 不影响判定
 * (用户=用户 AI 同一开关)。未知 triggerId 直接抛,不垫验票结果。
 * verified=true 只表示验票通过,delivered/chainClosed 恒 false。
 */
export function verifyTriggerViaMembership(
  wire: AutoAcquireBusMembershipWire,
  triggerId: string,
  verifiedAt: string,
): WireVerification {
  const envelope = wire.envelopes.get(triggerId);
  if (!envelope) {
    throw new Error(`auto-acquire-wire: verify for unknown triggerId ${triggerId}`);
  }
  const denyReasons: WireDenyReason[] = [];
  if (!wire.wireEnabled) denyReasons.push('wire-disabled');
  const record = wire.switches.get(switchKey(envelope.userId, envelope.sourceId));
  if (!record) {
    denyReasons.push('switch-record-missing');
  } else {
    if (!record.switchOn) denyReasons.push('membership-switch-off');
    if (TIER_RANK[record.tier] < TIER_RANK[record.requiredTier]) {
      denyReasons.push('tier-insufficient');
    }
  }
  const verification: WireVerification = {
    triggerId: envelope.triggerId,
    userId: envelope.userId,
    sourceId: envelope.sourceId,
    actor: envelope.actor,
    verified: denyReasons.length === 0,
    denyReasons,
    verifiedAt,
    verifiedBy: 'membership-system',
    delivered: false,
    chainClosed: false,
  };
  wire.verifications.push(verification);
  return verification;
}

/** 验票账汇总:通过/拒绝分账,拒绝原因逐类计数,不抹账。 */
export function busMembershipWireSummary(wire: AutoAcquireBusMembershipWire): {
  envelopes: number;
  verifications: number;
  verified: number;
  denied: number;
  denyByReason: Record<WireDenyReason, number>;
  switches: number;
  switchesOn: number;
} {
  const denyByReason: Record<WireDenyReason, number> = {
    'wire-disabled': 0,
    'switch-record-missing': 0,
    'membership-switch-off': 0,
    'tier-insufficient': 0,
  };
  let verified = 0;
  for (const v of wire.verifications) {
    if (v.verified) verified += 1;
    for (const r of v.denyReasons) denyByReason[r] += 1;
  }
  return {
    envelopes: wire.envelopes.size,
    verifications: wire.verifications.length,
    verified,
    denied: wire.verifications.length - verified,
    denyByReason,
    switches: wire.switches.size,
    switchesOn: [...wire.switches.values()].filter((s) => s.switchOn).length,
  };
}

export const AUTO_ACQUIRE_BUS_MEMBERSHIP_WIRE_SNAPSHOT = {
  wireRule: 'gw-bus-emits-trigger-envelope-membership-system-verifies-switch',
  controlPlane: 'membership-system',
  switchWriter: 'membership-control-plane-only',
  triggerEmitter: 'gw-bus-only',
  permissionRule: 'user-permission-equals-user-ai-permission-same-switch',
  switchRecordKey: 'userId::sourceId-one-record-shared-by-user-and-user-ai',
  gates: ['wire-enabled', 'switch-record-exists', 'membership-switch-on', 'tier-sufficient'],
  defaultWireEnabled: false,
  defaultSwitchOn: false,
  verifiedMeans: 'membership-ticket-passed-only-not-triggered-not-delivered-not-closed',
  route: 'gw_bus->membership_system->user',
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
