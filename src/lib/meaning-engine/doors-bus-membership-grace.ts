// 意义引擎总线会员宽限片 · 新功能(liudi-new-s6w79-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   宽限口径模型,不真收费、不真开通、不碰 D1、不部署。
// - 宽限天数全部配置注入、按档可配、数值不写死:未配置的档宽限
//   为 0(无宽限),不垫默认天数冒充定版数值;改配置即改判定、
//   不重新发布。
// - 宽限内权限(承续费片口径):到期即有效档降 free,宽限不是
//   免费续期——付费门/新建付费资源在宽限内一律关;保留读自己
//   数据、导出自己数据、带支付证据续费三项,数据不立刻删
//   (deleteImmediately=false),删除走生命周期口径。
// - 宽限内续费新期从原到期顺延,宽限外从续费时刻起算不倒填
//   (续费片既定,本片只报 basis 提示不执行续费)。
// - 用户权限=用户 AI 权限:同一会员记录同一宽限同一权限,
//   AI 不另开宽限、不得自开付费权限。
// - price=null:未定价、未开通售卖;宽限判定≠已收费≠已开通,
//   charged 恒 false,金额一律不在本片出现、更不写死。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import {
  evaluateRenewal,
  type MembershipSubscription,
  type MembershipTier,
  type RenewalState,
} from './doors-bus-membership-renewal';

export type { MembershipSubscription, MembershipTier, RenewalState };

export interface GraceConfig {
  /**
   * 按档宽限天数(配置注入,不写死):只认付费档 entry/mid/high;
   * 未配置的档宽限为 0。须为非负整数,坏数值 fail-closed 判 invalid。
   */
  graceDaysByTier?: Partial<Record<Exclude<MembershipTier, 'free'>, number>>;
  /** 开关默认关 fail-closed:关着只读判定照常,权限断言直接抛。 */
  enabled?: boolean;
}

export type GraceAction =
  | 'read-own-data'
  | 'export-own-data'
  | 'renew'
  | 'use-paid-doors'
  | 'create-paid-resource';

export const GRACE_ACTIONS: readonly GraceAction[] = [
  'read-own-data',
  'export-own-data',
  'renew',
  'use-paid-doors',
  'create-paid-resource',
];

export interface GracePermissions {
  'read-own-data': boolean;
  'export-own-data': boolean;
  renew: boolean;
  'use-paid-doors': boolean;
  'create-paid-resource': boolean;
}

export interface GraceEvaluation {
  state: RenewalState;
  /** 当前有效档:宽限内已降 free,宽限不是免费续期。 */
  effectiveTier: MembershipTier;
  subscribedTier: MembershipTier;
  /** 本档配置宽限天数;未配置为 0,不垫默认天数。 */
  graceDays: number;
  /** 宽限截止时刻 ISO;无宽限/无订阅/坏记录为 null 不垫数。 */
  graceEndsAt: string | null;
  /** 距宽限截止毫秒;不在宽限内为 null。 */
  msRemainingInGrace: number | null;
  permissions: GracePermissions;
  /** 续费起算提示:宽限内顺延/宽限外重启/无可续为 none。 */
  renewalBasis: 'extend-from-period-end' | 'restart-from-renewal' | 'none';
  /** 用户与用户 AI 同一会员记录同一宽限同一权限。 */
  sameGraceForUserAndAi: true;
  deleteImmediately: false;
  charged: false;
  problems: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function permissionsFor(state: RenewalState): GracePermissions {
  switch (state) {
    case 'active':
      return {
        'read-own-data': true,
        'export-own-data': true,
        renew: true,
        'use-paid-doors': true,
        'create-paid-resource': true,
      };
    case 'grace':
    case 'expired':
    case 'refunded':
      // 已降 free:付费权限关,保留读/导出自己数据与续费入口。
      return {
        'read-own-data': true,
        'export-own-data': true,
        renew: true,
        'use-paid-doors': false,
        'create-paid-resource': false,
      };
    case 'free':
      return {
        'read-own-data': true,
        'export-own-data': true,
        renew: false,
        'use-paid-doors': false,
        'create-paid-resource': false,
      };
    case 'invalid':
      // 坏记录 fail-closed:权限全关,不拿原档垫判定。
      return {
        'read-own-data': false,
        'export-own-data': false,
        renew: false,
        'use-paid-doors': false,
        'create-paid-resource': false,
      };
  }
}

/**
 * 解析某档宽限天数:配置注入、按档可配;未配置为 0。
 * 坏数值(负数/非整数/非有限)返回 problems 点名,不垫默认值。
 */
export function resolveGraceDays(
  tier: MembershipTier,
  config: GraceConfig = {},
): { graceDays: number; problems: string[] } {
  if (tier === 'free') return { graceDays: 0, problems: [] };
  const raw = config.graceDaysByTier?.[tier];
  if (raw === undefined) return { graceDays: 0, problems: [] };
  if (!Number.isInteger(raw) || raw < 0) {
    return { graceDays: 0, problems: [`grace-days-bad:${tier}`] };
  }
  return { graceDays: raw, problems: [] };
}

/**
 * 宽限判定(只读):状态承续费片(active/grace/expired/refunded/
 * free/invalid),宽限天数按档配置注入;宽限截止=到期+宽限天数,
 * 恰到截止即 expired(与续费片 now<end+grace 同口径)。
 */
export function evaluateMembershipGrace(
  sub: MembershipSubscription | null | undefined,
  nowAt: string,
  config: GraceConfig = {},
): GraceEvaluation {
  const tier: MembershipTier = sub?.tier ?? 'free';
  const { graceDays, problems: graceProblems } = resolveGraceDays(tier, config);
  const ev = evaluateRenewal(sub, nowAt, { graceDays });
  const problems = [...ev.problems, ...graceProblems];
  const state: RenewalState = graceProblems.length > 0 ? 'invalid' : ev.state;

  const endMs = sub?.periodEndAt ? Date.parse(sub.periodEndAt) : NaN;
  const nowMs = Date.parse(nowAt);
  const inGraceWindow =
    state === 'grace' && Number.isFinite(endMs) && graceDays > 0;
  const graceEndMs = inGraceWindow ? endMs + graceDays * 24 * 60 * 60 * 1000 : null;

  return {
    state,
    effectiveTier: state === 'invalid' ? 'free' : ev.effectiveTier,
    subscribedTier: ev.subscribedTier,
    graceDays,
    graceEndsAt: graceEndMs === null ? null : new Date(graceEndMs).toISOString(),
    msRemainingInGrace:
      graceEndMs === null || !Number.isFinite(nowMs) ? null : graceEndMs - nowMs,
    permissions: permissionsFor(state),
    renewalBasis:
      state === 'active' || state === 'grace'
        ? 'extend-from-period-end'
        : state === 'expired' || state === 'refunded'
          ? 'restart-from-renewal'
          : 'none',
    sameGraceForUserAndAi: true,
    deleteImmediately: false,
    charged: false,
    problems,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 宽限权限断言:开关关着直接抛(fail-closed);动作不在权限内
 * 抛并点名动作与状态,防宽限内误开付费门/新建付费资源。
 */
export function assertGracePermission(
  sub: MembershipSubscription | null | undefined,
  nowAt: string,
  action: GraceAction,
  config: GraceConfig = {},
): GraceEvaluation {
  if (config.enabled !== true) {
    throw new Error('membership grace disabled (fail-closed)');
  }
  if (!GRACE_ACTIONS.includes(action)) {
    throw new Error(`grace action unknown: ${action}`);
  }
  const ev = evaluateMembershipGrace(sub, nowAt, config);
  if (!ev.permissions[action]) {
    throw new Error(`grace permission denied: ${action} in state ${ev.state}`);
  }
  return ev;
}

export interface GraceSummary {
  total: number;
  byState: Record<RenewalState, number>;
  /** 宽限内用户逐个点名,不拿总数掩盖。 */
  inGraceUserIds: string[];
  /** 空批不算通过。 */
  allEvaluated: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 批量宽限汇总:逐状态计数+宽限内点名;空批 allEvaluated=false。 */
export function summarizeMembershipGrace(
  subs: readonly (MembershipSubscription | null | undefined)[],
  nowAt: string,
  config: GraceConfig = {},
): GraceSummary {
  const byState: Record<RenewalState, number> = {
    free: 0,
    active: 0,
    grace: 0,
    expired: 0,
    refunded: 0,
    invalid: 0,
  };
  const inGraceUserIds: string[] = [];
  for (const sub of subs) {
    const ev = evaluateMembershipGrace(sub, nowAt, config);
    byState[ev.state] += 1;
    if (ev.state === 'grace' && sub?.userId) inGraceUserIds.push(sub.userId);
  }
  return {
    total: subs.length,
    byState,
    inGraceUserIds,
    allEvaluated: subs.length > 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
