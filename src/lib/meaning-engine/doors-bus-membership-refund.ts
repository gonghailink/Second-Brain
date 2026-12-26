// 意义引擎总线会员退费片 · 新功能(liudi-new-s6w78-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   退费口径模型,不真退费、不真收费、不碰 D1、不部署。
// - 退费先降级不立刻删:退费确认即有效档降回 free,用户数据保留
//   (deleteImmediately=false),删除走生命周期口径(主动删号保留期),
//   不因退费立刻删、不因退费清仓。
// - 退费须证据:支付系统退费确认证据引用必填,无证据不记账,
//   防口头退费垫账;本片不验金额、不出现金额,price=null。
// - 退费后恢复走续费片口径(从续费时刻起算,不倒填退费时段),
//   本片不另开恢复通道。
// - 用户权限=用户 AI 权限:同一会员记录同一有效档,退费降级
//   用户与用户 AI 同降,不另开 AI 会员。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { evaluateRenewal, type MembershipSubscription, type MembershipTier } from './doors-bus-membership-renewal';

export type { MembershipSubscription, MembershipTier };

export interface RefundConfig {
  /** 开关默认关 fail-closed:关着只读判定照常,退费记账直接抛。 */
  enabled?: boolean;
}

export type RefundState =
  | 'not-refunded' // 未退费(付费期内或无订阅)
  | 'refunded-downgraded' // 已退费且已降 free
  | 'invalid'; // 记录坏,fail-closed 按 free 判

export interface RefundEvaluation {
  state: RefundState;
  /** 当前有效档:退费/坏记录一律降 free,不垫原档。 */
  effectiveTier: MembershipTier;
  /** 记录上的付费档(退费前档位留痕);无记录为 free。 */
  subscribedTier: MembershipTier;
  /** 用户与用户 AI 同一会员记录同一有效档,退费同降。 */
  sameTierForUserAndAi: true;
  /** 退费不立刻删数据,先降级保留。 */
  deleteImmediately: false;
  /** 退费时刻;未退费/坏记录为 null 不垫数。 */
  refundedAt: string | null;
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

/**
 * 退费状态判定(只读,复用续费片判定不重造):已退费且退费时刻
 * 已到 → refunded-downgraded 有效档 free;坏记录 invalid 降 free
 * 并逐项点名;其余 not-refunded,有效档照续费片判定
 * (到期同样降 free,不因未退费垫付费档)。
 */
export function evaluateRefund(
  sub: MembershipSubscription | null | undefined,
  nowAt: string,
): RefundEvaluation {
  const ev = evaluateRenewal(sub, nowAt);
  const base = {
    sameTierForUserAndAi: true as const,
    deleteImmediately: false as const,
    delivered: false as const,
    accepted: false as const,
    price: null as const,
    chainClosed: false as const,
  };
  if (ev.state === 'invalid') {
    return {
      ...base,
      state: 'invalid',
      effectiveTier: 'free',
      subscribedTier: ev.subscribedTier,
      refundedAt: null,
      problems: ev.problems,
    };
  }
  if (ev.state === 'refunded') {
    return {
      ...base,
      state: 'refunded-downgraded',
      effectiveTier: 'free',
      subscribedTier: ev.subscribedTier,
      refundedAt: sub?.refundedAt ?? null,
      problems: ev.problems,
    };
  }
  return {
    ...base,
    state: 'not-refunded',
    effectiveTier: ev.effectiveTier,
    subscribedTier: ev.subscribedTier,
    refundedAt: null,
    problems: ev.problems,
  };
}

export interface RefundResult {
  subscription: MembershipSubscription;
  evaluation: RefundEvaluation;
  /** 退费前付费档留痕。 */
  refundedTier: MembershipTier;
  /** 本片不真退费:恒 false,退费确认只作证据引用。 */
  refunded: false;
  /** 退费降级不删数据。 */
  deleteImmediately: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 退费记账:须带支付系统退费确认证据引用(无证据不记账);
 * free 档无订阅可退直接抛;已退费重复记账抛不覆盖原退费时刻;
 * 退费时刻须不早于本期开始、不晚于记账时刻(未来退费不垫账)。
 * 返回新记录(refundedAt 落账、档位留痕不改),原记录不改;
 * 有效档即降 free,数据保留不删。开关关着直接抛。
 * refunded 恒 false,price 恒 null:记账≠已真退费到账。
 */
export function recordRefund(
  sub: MembershipSubscription,
  input: {
    nowAt: string;
    refundedAt: string;
    /** 支付系统退费确认证据引用;本片不退费、不验金额。 */
    refundEvidenceRef: string;
  },
  config: RefundConfig = {},
): RefundResult {
  if (config.enabled !== true) {
    throw new Error('membership refund disabled (fail-closed)');
  }
  if (!input.refundEvidenceRef) {
    throw new Error('refund needs refund evidence ref');
  }
  if (sub.tier === 'free') {
    throw new Error('free tier has no subscription to refund');
  }
  const now = parseTime(input.nowAt);
  const refundedAt = parseTime(input.refundedAt);
  if (now === null) throw new Error('refund now bad');
  if (refundedAt === null) throw new Error('refund refunded-at bad');
  if (refundedAt > now) throw new Error('refund refunded-at in future');
  const start = parseTime(sub.periodStartAt);
  if (start !== null && refundedAt < start) {
    throw new Error('refund refunded-at before period start');
  }

  const before = evaluateRefund(sub, input.nowAt);
  if (before.state === 'invalid') {
    throw new Error(`subscription invalid: ${before.problems.join(',')}`);
  }
  if (before.state === 'refunded-downgraded') {
    throw new Error('subscription already refunded');
  }

  const subscription: MembershipSubscription = {
    ...sub,
    refundedAt: input.refundedAt,
  };
  return {
    subscription,
    evaluation: evaluateRefund(subscription, input.nowAt),
    refundedTier: sub.tier,
    refunded: false,
    deleteImmediately: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 退费降级断言:已退费有效档必须已降 free 且不删数据;
 * 仍报付费档即抛,防退费后继续用付费功能。
 */
export function assertDowngradedOnRefund(
  sub: MembershipSubscription | null | undefined,
  nowAt: string,
): RefundEvaluation {
  const ev = evaluateRefund(sub, nowAt);
  if (ev.state === 'refunded-downgraded' && ev.effectiveTier !== 'free') {
    throw new Error(`refund downgrade missing: effectiveTier=${ev.effectiveTier}`);
  }
  if (ev.deleteImmediately !== false) {
    throw new Error('refund must not delete immediately');
  }
  return ev;
}

export interface RefundSummary {
  total: number;
  refundedDowngraded: number;
  notRefunded: number;
  invalid: number;
  /** 空批不算通过:空只说明没登记,不说明退费清零。 */
  allDowngraded: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 批量退费汇总:三态分列点名计数,空批 allDowngraded=false。 */
export function summarizeRefunds(
  subs: readonly (MembershipSubscription | null | undefined)[],
  nowAt: string,
): RefundSummary {
  let refundedDowngraded = 0;
  let notRefunded = 0;
  let invalid = 0;
  for (const sub of subs) {
    const ev = evaluateRefund(sub, nowAt);
    if (ev.state === 'refunded-downgraded') refundedDowngraded += 1;
    else if (ev.state === 'invalid') invalid += 1;
    else notRefunded += 1;
  }
  return {
    total: subs.length,
    refundedDowngraded,
    notRefunded,
    invalid,
    allDowngraded: subs.length > 0 && invalid === 0 && notRefunded === 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
