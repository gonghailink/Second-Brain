// 意义引擎总线会员驾驶舱露出片 · 真接线(liudi-real-s3w11-1225,
// 刷新 liudi-real-s6w72-1225 对实盘 208 门全接,注册表已追平)
//
// 承消费片 doors-bus-membership-consumer 与供数片
// doors-bus-membership-overview-supply(掌舵人2026-12-25 14:54
// 「线是总线接会员系统给用户使用的」):可用门清单+总览供数
// 生成驾驶舱露出模型,供驾驶舱 UI 直接渲染,不在 UI 层另判权限。
// - 默认关 fail-closed:用户唯一开关关/票无效/免费档时,露出区
//   sectionEnabled=false、卡片为空、调用动作全禁,只露受限原因
//   与开通提示,不露可用假象、不垫数。
// - 档位露出照会员四档:free 只露头条浅看提示不露门卡;
//   entry/mid 只露自选清单内已接门卡;high 露全部已接门卡。
//   档位数值/价格不写死,price=null,升级提示不带价格。
// - 卡片状态:供数齐=available(可经总线调用);清单内缺总览
//   供数=missing-supply(明标不可调用,不冒充有数)。
// - 用户与用户 AI 同一开关同一露出:actor 只登记不分权,
//   AI 露出与用户全等,不得另开一套开关/档位。
// - 本片只生成露出模型,不真发出、不碰 D1、不部署、不改驾驶舱本体;
//   delivered=false accepted=false price=null chainClosed=false 真数未翻。
import type { UserUsableDoors } from './doors-bus-membership-consumer';
import type { MembershipTier } from './doors-bus-membership-gate';
import type { UsableDoorsOverviewSupply } from './doors-bus-membership-overview-supply';

/**
 * 露出快照钉数(2026-12-25 16:59 CST 实盘):总览已扩接 208 门
 * = true-chain import 208 + send-judge-only 0(第十七批 9 门落盘全接),
 * 注册表可用清单已追平 208 门 = 208 + 0,未接 0,待追平 0;
 * 高级档全露 208 卡。并行扩接再推进后须再刷新,漂移即红。
 * 露出≠已送达≠闭环≠验收,真数未翻。
 */
export const COCKPIT_EXPOSURE_SNAPSHOT = {
  snapshotAt: '2026-12-25T16:59:00+08:00',
  wiredDoors: 208,
  wiredTrueChain: 208,
  overviewDoors: 208,
  overviewWiredTrueChain: 208,
  pendingRegistryDoors: 0,
  sendJudgeOnly: 0,
  unwiredTrueChain: 0,
  overviewUnwiredTrueChain: 0,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

export type CockpitCardState = 'available' | 'missing-supply';
export type CockpitCardAction = 'call-via-bus' | 'none';

export interface CockpitDoorCard {
  doorId: string;
  overviewSource: string;
  doorNumber: number | null;
  viaSendJudgeOnly: boolean;
  state: CockpitCardState;
  /** 仅 available 且露出区开启时 call-via-bus;其余一律 none。 */
  action: CockpitCardAction;
  /** 真总数;查询口径门为 null,不以 queryScopedCount 冒充。 */
  totalResults: number | null;
  queryScopedCount: number | null;
  sampleCount: number | null;
  delivered: false;
  chainClosed: false;
}

export interface CockpitExposure {
  userId: string;
  actor: UserUsableDoors['actor'];
  tier: MembershipTier | null;
  /** 露出区开关:用户唯一开关开且清单非受限才 true,默认关。 */
  sectionEnabled: boolean;
  /** 档位徽标文案键(UI 本地化),无票为 none。 */
  tierBadge: MembershipTier | 'none';
  cards: CockpitDoorCard[];
  counts: {
    /** 已接总览门总数(分母)。 */
    wiredDoorCount: number;
    usableCount: number;
    availableCount: number;
    missingSupplyCount: number;
    /** 已接但本档/自选未含的门数,只报数不露卡。 */
    lockedCount: number;
  };
  /** 受限原因照清单原样透传;可用时为空数组。 */
  blockedReasons: UserUsableDoors['blockedReasons'];
  /** 开通/升级提示键,不带价格(price=null,数值会员系统配置)。 */
  hint: 'enable-switch' | 'membership-required' | 'upgrade-tier' | 'select-doors' | 'none';
  route: 'gw_bus';
  controlPlane: 'membership-system';
  sameSwitchForUserAndAi: true;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function hintFor(list: UserUsableDoors): CockpitExposure['hint'] {
  if (!list.switchEnabled) return 'enable-switch';
  if (!list.tier) return 'membership-required';
  if (list.tierAccess === 'none') return 'upgrade-tier';
  if (list.usableCount === 0) return 'select-doors';
  return 'none';
}

/**
 * 可用门清单+供数 → 驾驶舱露出模型。
 * 清单与供数必须同用户/同档/同可用数,对不上直接抛不凑平;
 * 开关关或受限时卡片必空、动作全禁(fail-closed)。
 */
export function buildCockpitExposure(
  list: UserUsableDoors,
  supplied: UsableDoorsOverviewSupply,
): CockpitExposure {
  if (list.userId !== supplied.userId || list.tier !== supplied.tier) {
    throw new Error(
      `cockpit exposure mismatch: list ${list.userId}/${list.tier} vs supply ${supplied.userId}/${supplied.tier}`,
    );
  }
  if (list.usableCount !== supplied.reconciliation.usableCount) {
    throw new Error(
      `cockpit exposure usable count mismatch: list ${list.usableCount} vs supply ${supplied.reconciliation.usableCount}`,
    );
  }

  const sectionEnabled = list.switchEnabled && list.blockedReasons.length === 0 && list.usableCount > 0;
  const cards: CockpitDoorCard[] = sectionEnabled
    ? supplied.doors.map((d) => ({
        doorId: d.doorId,
        overviewSource: d.overviewSource,
        doorNumber: d.doorNumber,
        viaSendJudgeOnly: d.viaSendJudgeOnly,
        state: d.supply ? 'available' : 'missing-supply',
        action: d.supply ? 'call-via-bus' : 'none',
        totalResults: d.supply?.totalResults ?? null,
        queryScopedCount: d.supply?.queryScopedCount ?? null,
        sampleCount: d.supply?.sampleCount ?? null,
        delivered: false,
        chainClosed: false,
      }))
    : [];

  const availableCount = cards.filter((c) => c.state === 'available').length;
  return {
    userId: list.userId,
    actor: list.actor,
    tier: list.tier,
    sectionEnabled,
    tierBadge: list.tier ?? 'none',
    cards,
    counts: {
      wiredDoorCount: list.wiredDoorCount,
      usableCount: list.usableCount,
      availableCount,
      missingSupplyCount: cards.length - availableCount,
      lockedCount: Math.max(0, list.wiredDoorCount - list.usableCount),
    },
    blockedReasons: [...list.blockedReasons],
    hint: hintFor(list),
    route: 'gw_bus',
    controlPlane: 'membership-system',
    sameSwitchForUserAndAi: true,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 露出断言:卡不在露出区或不可调用直接抛,不发出。 */
export function assertCardCallable(exposure: CockpitExposure, doorId: string): CockpitDoorCard {
  const hit = exposure.cards.find((c) => c.doorId === doorId);
  if (!hit || hit.action !== 'call-via-bus') {
    throw new Error(
      `door not callable in cockpit for ${exposure.userId || 'unknown'}: ${doorId}` +
        (exposure.blockedReasons.length ? ` (${exposure.blockedReasons.join(',')})` : ''),
    );
  }
  return hit;
}
