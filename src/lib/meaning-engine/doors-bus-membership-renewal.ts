// 意义引擎总线会员续费片 · 新功能(liudi-new-s6w77-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   续费口径模型,不真收费、不真开通、不碰 D1、不部署。
// - 到期/退费先降级不立刻删:到期即有效档降回 free,用户数据保留
//   (deleteImmediately=false),删除走生命周期口径(主动删号保留期),
//   不因到期/退费立刻删。
// - 续费恢复:带支付确认证据续费后恢复原付费档;未到期续费从原
//   到期时刻顺延,已到期续费从续费时刻起算,不倒填已过期时段。
// - price=null:未定价、未开通售卖;续费判定≠已收费≠已开通,
//   charged 恒 false,金额一律不在本片出现、更不写死。
// - 用户权限=用户 AI 权限:同一会员记录同一有效档,用户与用户 AI
//   共用,不另开 AI 会员。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 会员订阅记录(支付系统衍生;free 档无订阅期)。 */
export interface MembershipSubscription {
  userId: string;
  /** 付费档;free 表示无付费订阅。 */
  tier: MembershipTier;
  /** 本期开始时刻 ISO。 */
  periodStartAt: string;
  /** 本期到期时刻 ISO;free 档须为 null。 */
  periodEndAt: string | null;
  /** 退费时刻 ISO;退费即降级,同到期口径。 */
  refundedAt?: string | null;
}

export interface RenewalConfig {
  /**
   * 到期后宽限天数(配置注入,不写死):宽限内续费恢复原档且
   * 新期从原到期时刻顺延;宽限外续费新期从续费时刻起算。
   * 缺省 0=无宽限,不垫默认天数冒充定版数值。
   */
  graceDays?: number;
  /** 开关默认关 fail-closed:关着只读判定照常,续费应用直接抛。 */
  enabled?: boolean;
}

export type RenewalState =
  | 'free' // 无付费订阅
  | 'active' // 付费期内
  | 'grace' // 已到期、宽限内(已降级,续费可顺延恢复)
  | 'expired' // 已到期、宽限外(已降级,续费从续费时刻起算)
  | 'refunded' // 已退费(已降级)
  | 'invalid'; // 记录坏, fail-closed 按 free 判

export interface RenewalEvaluation {
  state: RenewalState;
  /** 当前有效档:到期/退费/坏记录一律降 free,不垫原档。 */
  effectiveTier: MembershipTier;
  /** 记录上的付费档(续费恢复目标);无记录为 free。 */
  subscribedTier: MembershipTier;
  /** 用户与用户 AI 同一会员记录同一有效档。 */
  sameTierForUserAndAi: true;
  /** 到期/退费不立刻删数据,先降级保留。 */
  deleteImmediately: false;
  /** 距到期毫秒;已到期为负,free/invalid 为 null 不垫数。 */
  msUntilExpiry: number | null;
  problems: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function parseTime(value: string | null | undefined): number | null {
  if (!value) return null;
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : null;
}

function validate(
  sub: MembershipSubscription | null | undefined,
): string[] {
  const problems: string[] = [];
  if (!sub) return problems;
  if (!sub.userId) problems.push('user-id-empty');
  if (!MEMBERSHIP_TIERS.includes(sub.tier)) problems.push(`tier-unknown:${sub.tier}`);
  const start = parseTime(sub.periodStartAt);
  if (start === null) problems.push('period-start-bad');
  if (sub.tier === 'free') {
    if (sub.periodEndAt !== null) problems.push('free-with-period-end');
  } else {
    const end = parseTime(sub.periodEndAt);
    if (end === null) problems.push('period-end-bad');
    else if (start !== null && end <= start) problems.push('period-end-not-after-start');
  }
  if (sub.refundedAt != null && parseTime(sub.refundedAt) === null) {
    problems.push('refunded-at-bad');
  }
  return problems;
}

/**
 * 续费状态判定(只读):付费期内 active;到期即降 free,
 * 宽限内 grace、宽限外 expired;退费 refunded 降 free;
 * 坏记录 invalid 降 free 并逐项点名,不拿原档垫判定。
 */
export function evaluateRenewal(
  sub: MembershipSubscription | null | undefined,
  nowAt: string,
  config: RenewalConfig = {},
): RenewalEvaluation {
  const now = parseTime(nowAt);
  const problems = validate(sub);
  if (now === null) problems.push('now-bad');
  const graceDays = config.graceDays ?? 0;
  if (!Number.isFinite(graceDays) || graceDays < 0) problems.push('grace-days-bad');

  const base = {
    sameTierForUserAndAi: true as const,
    deleteImmediately: false as const,
    delivered: false as const,
    accepted: false as const,
    price: null as const,
    chainClosed: false as const,
  };

  if (!sub || sub.tier === 'free') {
    return {
      ...base,
      state: problems.length > 0 ? 'invalid' : 'free',
      effectiveTier: 'free',
      subscribedTier: 'free',
      msUntilExpiry: null,
      problems,
    };
  }
  if (problems.length > 0 || now === null) {
    return {
      ...base,
      state: 'invalid',
      effectiveTier: 'free',
      subscribedTier: sub.tier,
      msUntilExpiry: null,
      problems,
    };
  }

  const end = parseTime(sub.periodEndAt) as number;
  const refunded = parseTime(sub.refundedAt);
  if (refunded !== null && refunded <= now) {
    return {
      ...base,
      state: 'refunded',
      effectiveTier: 'free',
      subscribedTier: sub.tier,
      msUntilExpiry: end - now,
      problems,
    };
  }
  if (now < end) {
    return {
      ...base,
      state: 'active',
      effectiveTier: sub.tier,
      subscribedTier: sub.tier,
      msUntilExpiry: end - now,
      problems,
    };
  }
  const graceMs = graceDays * 24 * 60 * 60 * 1000;
  return {
    ...base,
    state: now < end + graceMs ? 'grace' : 'expired',
    effectiveTier: 'free',
    subscribedTier: sub.tier,
    msUntilExpiry: end - now,
    problems,
  };
}

export interface RenewalResult {
  subscription: MembershipSubscription;
  evaluation: RenewalEvaluation;
  /** 续费后恢复的付费档。 */
  restoredTier: MembershipTier;
  /** 新期起算口径:顺延原到期 / 从续费时刻起算。 */
  basis: 'extend-from-period-end' | 'restart-from-renewal';
  /** 本片不真收费:恒 false,支付确认只作证据引用。 */
  charged: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 续费恢复:须带支付确认证据引用(无证据不恢复,防口头续费垫账);
 * 新到期时刻须晚于起算点。未到期/宽限内从原到期顺延,
 * 宽限外/退费后从续费时刻起算,不倒填。开关关着直接抛。
 * 返回新记录,原记录不改;charged 恒 false,price 恒 null。
 */
export function renewMembership(
  sub: MembershipSubscription,
  input: {
    nowAt: string;
    newPeriodEndAt: string;
    /** 支付系统确认证据引用;本片不收费、不验金额。 */
    paymentEvidenceRef: string;
  },
  config: RenewalConfig = {},
): RenewalResult {
  if (config.enabled !== true) {
    throw new Error('membership renewal disabled (fail-closed)');
  }
  if (!input.paymentEvidenceRef) {
    throw new Error('renewal needs payment evidence ref');
  }
  if (sub.tier === 'free') {
    throw new Error('free tier has no subscription to renew');
  }
  const now = parseTime(input.nowAt);
  const newEnd = parseTime(input.newPeriodEndAt);
  if (now === null) throw new Error('renewal now bad');
  if (newEnd === null) throw new Error('renewal new period end bad');

  const before = evaluateRenewal(sub, input.nowAt, config);
  if (before.state === 'invalid') {
    throw new Error(`subscription invalid: ${before.problems.join(',')}`);
  }
  const extend =
    before.state === 'active' || before.state === 'grace';
  const basisStart = extend ? (parseTime(sub.periodEndAt) as number) : now;
  if (newEnd <= basisStart) {
    throw new Error('renewal new period end must be after basis start');
  }

  const subscription: MembershipSubscription = {
    userId: sub.userId,
    tier: sub.tier,
    periodStartAt: extend ? sub.periodStartAt : input.nowAt,
    periodEndAt: input.newPeriodEndAt,
    refundedAt: null,
  };
  return {
    subscription,
    evaluation: evaluateRenewal(subscription, input.nowAt, config),
    restoredTier: sub.tier,
    basis: extend ? 'extend-from-period-end' : 'restart-from-renewal',
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 到期降级断言:到期/退费后有效档必须已降 free 且不删数据;
 * 仍报付费档即抛,防降级漏执行让过期会员继续用付费功能。
 */
export function assertDowngradedOnExpiry(
  sub: MembershipSubscription | null | undefined,
  nowAt: string,
  config: RenewalConfig = {},
): RenewalEvaluation {
  const ev = evaluateRenewal(sub, nowAt, config);
  if (
    (ev.state === 'grace' || ev.state === 'expired' || ev.state === 'refunded') &&
    ev.effectiveTier !== 'free'
  ) {
    throw new Error(`expiry downgrade missing: effectiveTier=${ev.effectiveTier}`);
  }
  return ev;
}
