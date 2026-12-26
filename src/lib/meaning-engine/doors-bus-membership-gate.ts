// 意义引擎总线会员验票片 · 真接线(掌舵人2026-12-25 14:38令开始真接线、
// 14:54「线是总线接会员系统给用户使用的」· liudi-real-s3w7-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 线走总线 gw,总线接会员系统给用户使用;会员系统是唯一控制面,
//   经总线接口管用户与用户 AI 的权限和接口开关,不另开权限体系。
// - 用户的权限就是用户 AI 的权限:同一套权限、同一个开关,只是多了
//   MCP 和 API 接口面;用户没开的,用户 AI 也调不动,AI 不得自带开关/档位。
// - 会员在支付系统里面衍生,只连驾驶舱不对外暴露;只卖数据不卖军师;
//   四档(免费/入门/中级/高级)数值价格不写死,price=null,本片只验票不售卖。
// - 默认关 fail-closed:开关默认关、票缺失/过期/对不上、门未接总览、
//   档位不含该门,任一命中即拒,不放行、不垫数。
// - 可用门只许已接总览门(注册表 wiredInOverview 或 inOverviewViaSendJudgeOnly);
//   重复门 96/138/139/143/145/172 与 190 pending 永不放行。
// - 本片只验票判定,不真发出、不碰 D1、不部署;
//   delivered=false accepted=false price=null chainClosed=false 真数未翻。
// 验票刷新片 liudi-real-s6w71-1225:快照对实盘刷新(2026-12-25T16:58:00+08:00),
// 总览已扩接 208 门(true-chain import 208,第十七批落盘后全接),注册表已追平 208 门
// =208+0,pendingRegistryDoors=0(原 send-judge 5 门 true-chain 已被总览 import);
// 注册表未接 0、总览口径未接 0,true-chain 实盘 208 件;
// 高级档可用门=208、免费档=0、开关关=0,
// 未接/重复/pending 永不在可用清单。并行扩接再推进后快照须再刷新,
// test 以注册表实盘对账,漂移即红,不冒充已送达/已闭环/已售卖。
import { DOORS_REGISTRY, type DoorRegistryEntry } from './doors-registry';
import { isWiredDoor } from './doors-send-queue';

/** 会员四档(档名定版;数值/价格灵活配置不写死,price=null)。 */
export type MembershipTier = 'free' | 'entry' | 'mid' | 'high';
export const MEMBERSHIP_TIERS: readonly MembershipTier[] = ['free', 'entry', 'mid', 'high'] as const;

/**
 * 档位可用门策略(会员系统配置,灵活设置不写死):
 * - none:该档不直达小门(免费档只看数据头条浅看);
 * - selected:只许用户自选数据源清单内的门(入门自选 1 源、中级按类型单买,
 *   清单由会员系统下发,本片不写死数量);
 * - all-wired:全部已接总览门(高级档,仍只许已接门,未接/重复/pending 不放行)。
 */
export type TierDoorAccess = 'none' | 'selected' | 'all-wired';
export type TierDoorPolicy = Record<MembershipTier, TierDoorAccess>;

export const DEFAULT_TIER_DOOR_POLICY: TierDoorPolicy = {
  free: 'none',
  entry: 'selected',
  mid: 'selected',
  high: 'all-wired',
};

/** 用户唯一开关:用户与用户 AI 共用同一个 switchId,默认关 fail-closed。 */
export interface UserDoorSwitch {
  switchId: string;
  userId: string;
  /** 默认 false;用户本人开通才 true,用户 AI 无权自开。 */
  enabled: boolean;
}

/** 会员系统经总线下发的验票凭证(只登记引用,不含凭证值)。 */
export interface MembershipTicket {
  ticketId: string;
  userId: string;
  tier: MembershipTier;
  /** 必须与用户唯一开关 switchId 全等;AI 票也不例外,同一开关。 */
  switchId: string;
  /** selected 档用户自选数据源门清单(会员系统下发)。 */
  selectedDoorIds: string[];
  expiresAt: string;
}

/**
 * 验票快照钉数(对注册表/总览实盘,liudi-real-s6w71-1225):
 * 注册表已接 208 = 真链 import 208 + send-judge 路径 0;注册表未接 0;
 * 总览 208 门(真链 import 208+0),pendingRegistryDoors=0 注册表已追平,
 * 第十二至十七批均已进验票可用清单;总览口径未接 0。
 * 重复门 6 + pending 1 单列排除。快照≠已送达/已闭环/已售卖。
 */
export const BUS_MEMBERSHIP_GATE_SNAPSHOT = {
  snapshotAt: '2026-12-25T16:58:00+08:00',
  wiredDoors: 208,
  wiredTrueChain: 208,
  overviewDoors: 208,
  overviewWiredTrueChain: 208,
  pendingRegistryDoors: 0,
  sendJudgeOnly: 0,
  unwiredTrueChain: 0,
  overviewUnwiredTrueChain: 0,
  trueChainFiles: 208,
  duplicateExcluded: 6,
  pendingExcluded: 1,
  highTierUsableDoors: 208,
  freeTierUsableDoors: 0,
  switchOffUsableDoors: 0,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export type BusActor = 'user' | 'user-ai';

export interface BusGateRequest {
  actor: BusActor;
  doorId: string;
  /** 用户唯一开关(用户 AI 请求也必须带同一开关,不得另设)。 */
  userSwitch: UserDoorSwitch;
  ticket: MembershipTicket | null;
  /** 判定时刻(注入,不取系统钟冒充)。 */
  now: string;
}

export type BusGateDenyReason =
  | 'switch-default-off'
  | 'ticket-missing'
  | 'ticket-user-mismatch'
  | 'ticket-switch-mismatch'
  | 'ticket-expired'
  | 'door-not-wired'
  | 'tier-door-not-included';

export interface BusGateDecision {
  allowed: boolean;
  actor: BusActor;
  doorId: string;
  tier: MembershipTier | null;
  reasons: BusGateDenyReason[];
  route: 'gw_bus';
  controlPlane: 'membership-system';
  /** 用户与用户 AI 同一开关同一权限,接口面只是 MCP/API。 */
  sameSwitchForUserAndAi: true;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export interface BusMembershipGateOptions {
  policy?: TierDoorPolicy;
  entries?: DoorRegistryEntry[];
}

function findDoor(entries: DoorRegistryEntry[], doorId: string): DoorRegistryEntry | undefined {
  return entries.find((e) => e.id === doorId);
}

/**
 * 总线验票判定(fail-closed):开关、票、门、档位逐项过,任一不过即拒并列明原因。
 * 放行判定 ≠ 已送达/已闭环;真发出仍走送判队列护栏(D1/开关/回执对账)。
 */
export function evaluateBusMembershipGate(
  req: BusGateRequest,
  opts: BusMembershipGateOptions = {},
): BusGateDecision {
  const policy = opts.policy ?? DEFAULT_TIER_DOOR_POLICY;
  const entries = opts.entries ?? DOORS_REGISTRY.entries;
  const reasons: BusGateDenyReason[] = [];
  const ticket = req.ticket;

  if (!req.userSwitch || req.userSwitch.enabled !== true) reasons.push('switch-default-off');

  if (!ticket) {
    reasons.push('ticket-missing');
  } else {
    if (ticket.userId !== req.userSwitch?.userId) reasons.push('ticket-user-mismatch');
    // 同一开关:用户 AI 票的 switchId 也必须与用户开关全等,不许 AI 另开一套。
    if (ticket.switchId !== req.userSwitch?.switchId) reasons.push('ticket-switch-mismatch');
    const exp = Date.parse(ticket.expiresAt);
    const now = Date.parse(req.now);
    if (!Number.isFinite(exp) || !Number.isFinite(now) || exp <= now) reasons.push('ticket-expired');
  }

  const door = findDoor(entries, req.doorId);
  if (!door || !isWiredDoor(door)) reasons.push('door-not-wired');

  if (ticket && door && isWiredDoor(door)) {
    const access = policy[ticket.tier];
    if (access === 'none') reasons.push('tier-door-not-included');
    else if (access === 'selected' && !ticket.selectedDoorIds.includes(req.doorId)) {
      reasons.push('tier-door-not-included');
    }
    // all-wired:已接门即含,未接门已在 door-not-wired 拒下。
  }

  return {
    allowed: reasons.length === 0,
    actor: req.actor,
    doorId: req.doorId,
    tier: ticket?.tier ?? null,
    reasons,
    route: 'gw_bus',
    controlPlane: 'membership-system',
    sameSwitchForUserAndAi: true,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 放行断言:不过闸直接抛并带原因,不发出。 */
export function assertBusMembershipAllowed(
  req: BusGateRequest,
  opts: BusMembershipGateOptions = {},
): BusGateDecision {
  const d = evaluateBusMembershipGate(req, opts);
  if (!d.allowed) {
    throw new Error(`bus membership gate denied ${req.doorId}: ${d.reasons.join(',')}`);
  }
  return d;
}

/** 该票当前可用门清单(开关关/票无效时为空,不垫数)。 */
export function listUsableDoors(
  userSwitch: UserDoorSwitch,
  ticket: MembershipTicket | null,
  now: string,
  opts: BusMembershipGateOptions = {},
): string[] {
  const entries = opts.entries ?? DOORS_REGISTRY.entries;
  return entries
    .filter((e) => isWiredDoor(e))
    .map((e) => e.id)
    .filter(
      (doorId) =>
        evaluateBusMembershipGate({ actor: 'user', doorId, userSwitch, ticket, now }, opts).allowed,
    );
}
