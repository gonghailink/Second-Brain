// 意义引擎总线会员消费片 · 真接线(liudi-real-s3w8-1225)
//
// 承验票片 doors-bus-membership-gate(掌舵人2026-12-25 14:54
// 「线是总线接会员系统给用户使用的」):本片消费验票判定,生成
// 用户当前可用门清单给驾驶舱/用户 AI 展示与调用前核对。
// - 默认关 fail-closed:开关关/票缺失过期对不上,可用清单为空并列明原因,不垫数。
// - 档位策略照验票片 DEFAULT_TIER_DOOR_POLICY(可注入会员系统配置,数值价格不写死)。
// - 用户与用户 AI 同一开关同一权限:清单对两 actor 一致,AI 不得另开一套。
// - 清单只含已接总览门;重复门/190 pending/未接门永不进清单。
// - 本片只生成清单,不真发出、不碰 D1、不部署;
//   delivered=false accepted=false price=null chainClosed=false 真数未翻。
import {
  DEFAULT_TIER_DOOR_POLICY,
  evaluateBusMembershipGate,
  listUsableDoors,
  type BusActor,
  type BusGateDenyReason,
  type MembershipTicket,
  type MembershipTier,
  type TierDoorAccess,
  type TierDoorPolicy,
  type UserDoorSwitch,
} from './doors-bus-membership-gate';
import { DOORS_REGISTRY, type DoorRegistryEntry } from './doors-registry';
import { isWiredDoor } from './doors-send-queue';

export interface BusMembershipConsumerOptions {
  policy?: TierDoorPolicy;
  entries?: DoorRegistryEntry[];
}

export interface UsableDoorEntry {
  doorId: string;
  doorNumber: number | null;
  viaSendJudgeOnly: boolean;
}

export interface UserUsableDoors {
  userId: string;
  actor: BusActor;
  tier: MembershipTier | null;
  tierAccess: TierDoorAccess | null;
  switchEnabled: boolean;
  /** 当前可用门(已接总览且验票放行),字母序稳定输出。 */
  usableDoors: UsableDoorEntry[];
  usableCount: number;
  /** 已接总览门总数(清单分母,不含未接/重复/pending)。 */
  wiredDoorCount: number;
  /** 清单为空或受限的原因(开关/票级原因去重);可用时为空数组。 */
  blockedReasons: BusGateDenyReason[];
  route: 'gw_bus';
  controlPlane: 'membership-system';
  sameSwitchForUserAndAi: true;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 生成用户可用门清单:逐门消费验票判定,只收放行门。
 * 开关默认关时清单必空;档位 none 必空;selected 只收自选清单内已接门;
 * all-wired 收全部已接门。判定时刻 now 注入,不取系统钟冒充。
 */
export function buildUserUsableDoors(
  actor: BusActor,
  userSwitch: UserDoorSwitch,
  ticket: MembershipTicket | null,
  now: string,
  opts: BusMembershipConsumerOptions = {},
): UserUsableDoors {
  const policy = opts.policy ?? DEFAULT_TIER_DOOR_POLICY;
  const entries = opts.entries ?? DOORS_REGISTRY.entries;
  const wired = entries.filter((e) => isWiredDoor(e));
  const byId = new Map(wired.map((e) => [e.id, e]));

  const usableIds = listUsableDoors(userSwitch, ticket, now, opts).sort();
  const usableDoors: UsableDoorEntry[] = usableIds.map((doorId) => {
    const e = byId.get(doorId);
    return {
      doorId,
      doorNumber: e?.doorNumber ?? null,
      viaSendJudgeOnly: e?.inOverviewViaSendJudgeOnly === true && e?.wiredInOverview !== true,
    };
  });

  // 开关/票级受限原因:取一扇已接门探针判定,过滤门级与档位级原因后去重;
  // 无已接门时以开关/票本身判定。清单非空且无开关票问题时为空。
  const probeDoorId = wired[0]?.id ?? '__no-wired-door__';
  const probe = evaluateBusMembershipGate(
    { actor, doorId: probeDoorId, userSwitch, ticket, now },
    opts,
  );
  const blockedReasons: BusGateDenyReason[] = probe.reasons.filter(
    (r) => r !== 'door-not-wired' && r !== 'tier-door-not-included',
  );
  if (ticket && policy[ticket.tier] === 'none' && blockedReasons.length === 0) {
    blockedReasons.push('tier-door-not-included');
  }

  return {
    userId: userSwitch?.userId ?? ticket?.userId ?? '',
    actor,
    tier: ticket?.tier ?? null,
    tierAccess: ticket ? policy[ticket.tier] : null,
    switchEnabled: userSwitch?.enabled === true,
    usableDoors,
    usableCount: usableDoors.length,
    wiredDoorCount: wired.length,
    blockedReasons,
    route: 'gw_bus',
    controlPlane: 'membership-system',
    sameSwitchForUserAndAi: true,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 清单断言:门不在可用清单直接抛,不发出。 */
export function assertDoorUsable(list: UserUsableDoors, doorId: string): UsableDoorEntry {
  const hit = list.usableDoors.find((d) => d.doorId === doorId);
  if (!hit) {
    throw new Error(
      `door not usable for ${list.userId || 'unknown'}: ${doorId}` +
        (list.blockedReasons.length ? ` (${list.blockedReasons.join(',')})` : ''),
    );
  }
  return hit;
}
