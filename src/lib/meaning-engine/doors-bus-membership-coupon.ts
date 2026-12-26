// 意义引擎总线会员优惠片 · 新功能(liudi-new-s6w83-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员在支付系统里面衍生,套餐整合进母体、只连驾驶舱;本片只定
//   优惠券口径模型,不真收费、不真发券核销、不碰 D1、不部署。
// - 优惠只记折扣率(基点 bps),金额不出现、折后价不计算:
//   price=null 未定价,优惠判定≠已收费≠已开通售卖。
// - 折扣率上限/每人可用次数/是否可叠加全部配置注入、数值不写死:
//   未配置折扣上限不开新券(fail-closed,不垫不限折扣),未配置
//   次数上限不核销,不垫默认数值冒充定版;改配置即改判定。
// - 券须有发放证据引用才算真券,无证据不采信;核销须带支付
//   确认证据,无证据不核销,防口头优惠垫付费档。
// - 券有适用档与有效窗:档不符/未生效/恰到截止即过期一律不可用
//   并逐项点名;已核销/已作废不可再用,防一券多用。
// - 默认不可叠加:一单多券抛,除非配置明示允许叠加;叠加总折扣
//   仍受配置上限钳制点名,不静默超顶。
// - 用户权限=用户 AI 权限:同一会员记录同一券,AI 不另发券、
//   不得自核销开付费权限。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 会员优惠券记录(支付系统衍生;只记折扣率,不记金额)。 */
export interface MembershipCoupon {
  couponId: string;
  userId: string;
  /** 折扣率基点:10000=100%;须为正整数且不超配置上限。 */
  discountBps: number;
  /** 适用档清单;空=不适用任何档(坏记录点名,不垫全档)。 */
  applicableTiers: MembershipTier[];
  /** 生效时刻 ISO。 */
  validFrom: string;
  /** 截止时刻 ISO;恰到截止即过期。 */
  validUntil: string;
  /** 发放证据引用;无证据的券不采信。 */
  issueEvidenceRef?: string | null;
  /** 核销时刻 ISO;须同时带支付确认证据引用。 */
  redeemedAt?: string | null;
  /** 核销支付确认证据引用;本片不收费、不验金额。 */
  redemptionEvidenceRef?: string | null;
  /** 作废时刻 ISO;作废即不可用。 */
  revokedAt?: string | null;
}

export interface CouponConfig {
  /**
   * 折扣率上限基点(配置注入,不写死):未配置=不开新券、不核销
   * (fail-closed,不垫不限折扣);须为 1..10000 整数。
   */
  maxDiscountBps?: number;
  /**
   * 每人可用券次数上限(配置注入,不写死):未配置=不核销;
   * 须为正整数。已核销次数达到上限拒再核销。
   */
  maxCouponsPerUser?: number;
  /** 是否允许一单叠加多券;默认 false 不可叠加。 */
  allowStacking?: boolean;
  /** 开关默认关 fail-closed:关着只读判定照常,发/核销/作废直接抛。 */
  enabled?: boolean;
}

export type CouponState =
  | 'usable' // 在窗内、档符、未核销未作废,可用
  | 'not-yet-valid' // 未到生效时刻
  | 'expired' // 已过截止(含恰到截止)
  | 'tier-mismatch' // 目标档不在适用清单
  | 'redeemed' // 已核销,不可再用
  | 'revoked' // 已作废,不可用
  | 'invalid'; // 记录坏,fail-closed 不可用

export interface CouponEvaluation {
  state: CouponState;
  usable: boolean;
  couponId: string;
  /** 折扣率基点原样报;坏记录为原值点名,不垫数。 */
  discountBps: number;
  targetTier: MembershipTier;
  /** 距截止毫秒;已过期为负,invalid 为 null 不垫数。 */
  msUntilExpiry: number | null;
  /** 用户与用户 AI 同一会员记录同一券。 */
  sameCouponForUserAndAi: true;
  /** 折后价不计算:未定价 price=null。 */
  discountedPrice: null;
  charged: false;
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

function configProblems(config: CouponConfig): string[] {
  const problems: string[] = [];
  const max = config.maxDiscountBps;
  if (max !== undefined && (!Number.isInteger(max) || max <= 0 || max > 10000)) {
    problems.push('max-discount-bps-bad');
  }
  const perUser = config.maxCouponsPerUser;
  if (perUser !== undefined && (!Number.isInteger(perUser) || perUser <= 0)) {
    problems.push('max-coupons-per-user-bad');
  }
  return problems;
}

function validate(
  coupon: MembershipCoupon | null | undefined,
  config: CouponConfig,
): string[] {
  const problems: string[] = [...configProblems(config)];
  if (!coupon) return [...problems, 'coupon-missing'];
  if (!coupon.couponId) problems.push('coupon-id-empty');
  if (!coupon.userId) problems.push('user-id-empty');
  if (!Number.isInteger(coupon.discountBps) || coupon.discountBps <= 0 || coupon.discountBps > 10000) {
    problems.push('discount-bps-bad');
  } else if (
    config.maxDiscountBps !== undefined &&
    Number.isInteger(config.maxDiscountBps) &&
    coupon.discountBps > config.maxDiscountBps
  ) {
    problems.push('discount-over-config-cap');
  }
  if (!Array.isArray(coupon.applicableTiers) || coupon.applicableTiers.length === 0) {
    problems.push('applicable-tiers-empty');
  } else {
    for (const tier of coupon.applicableTiers) {
      if (!MEMBERSHIP_TIERS.includes(tier)) problems.push(`tier-unknown:${tier}`);
    }
    if (new Set(coupon.applicableTiers).size !== coupon.applicableTiers.length) {
      problems.push('applicable-tiers-duplicate');
    }
  }
  const from = parseTime(coupon.validFrom);
  const until = parseTime(coupon.validUntil);
  if (from === null) problems.push('valid-from-bad');
  if (until === null) problems.push('valid-until-bad');
  else if (from !== null && until <= from) problems.push('valid-until-not-after-from');
  if (!coupon.issueEvidenceRef) problems.push('issue-evidence-missing');
  if (coupon.redeemedAt != null) {
    if (parseTime(coupon.redeemedAt) === null) problems.push('redeemed-at-bad');
    if (!coupon.redemptionEvidenceRef) problems.push('redemption-evidence-missing');
  }
  if (coupon.revokedAt != null && parseTime(coupon.revokedAt) === null) {
    problems.push('revoked-at-bad');
  }
  if (coupon.redeemedAt != null && coupon.revokedAt != null) {
    problems.push('redeemed-and-revoked');
  }
  return problems;
}

/**
 * 优惠券判定(只读):在窗内且档符 usable;未生效/过期(恰到
 * 截止即过期)/档不符/已核销/已作废逐态点名;坏记录 invalid
 * 不可用并逐项点名,不拿折扣率垫判定。折后价恒 null。
 */
export function evaluateMembershipCoupon(
  coupon: MembershipCoupon | null | undefined,
  targetTier: MembershipTier,
  nowAt: string,
  config: CouponConfig = {},
): CouponEvaluation {
  const now = parseTime(nowAt);
  const problems = validate(coupon, config);
  if (now === null) problems.push('now-bad');
  if (!MEMBERSHIP_TIERS.includes(targetTier)) problems.push(`target-tier-unknown:${targetTier}`);

  const base = {
    couponId: coupon?.couponId ?? '',
    discountBps: coupon?.discountBps ?? 0,
    targetTier,
    sameCouponForUserAndAi: true as const,
    discountedPrice: null as const,
    charged: false as const,
    delivered: false as const,
    accepted: false as const,
    price: null as const,
    chainClosed: false as const,
  };

  if (problems.length > 0 || now === null || !coupon) {
    return { ...base, state: 'invalid', usable: false, msUntilExpiry: null, problems };
  }

  const from = parseTime(coupon.validFrom) as number;
  const until = parseTime(coupon.validUntil) as number;
  const redeemed = parseTime(coupon.redeemedAt);
  const revoked = parseTime(coupon.revokedAt);

  let state: CouponState;
  if (redeemed !== null && redeemed <= now) state = 'redeemed';
  else if (revoked !== null && revoked <= now) state = 'revoked';
  else if (now < from) state = 'not-yet-valid';
  else if (now >= until) state = 'expired';
  else if (!coupon.applicableTiers.includes(targetTier)) state = 'tier-mismatch';
  else state = 'usable';

  return {
    ...base,
    state,
    usable: state === 'usable',
    msUntilExpiry: until - now,
    problems,
  };
}

export interface CouponIssueResult {
  coupon: MembershipCoupon;
  evaluation: CouponEvaluation;
  charged: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 发券:开关关/未配置折扣上限/折扣超上限/无发放证据/适用档
 * 空或含未知档/有效窗坏,一律抛(fail-closed)。返回新记录,
 * 不真发券、不收费、金额不出现。
 */
export function issueMembershipCoupon(
  input: {
    couponId: string;
    userId: string;
    discountBps: number;
    applicableTiers: MembershipTier[];
    validFrom: string;
    validUntil: string;
    issueEvidenceRef: string;
  },
  config: CouponConfig = {},
): CouponIssueResult {
  if (config.enabled !== true) {
    throw new Error('membership coupon disabled (fail-closed)');
  }
  if (config.maxDiscountBps === undefined) {
    throw new Error('coupon max discount not configured (fail-closed)');
  }
  const coupon: MembershipCoupon = {
    ...input,
    redeemedAt: null,
    redemptionEvidenceRef: null,
    revokedAt: null,
  };
  const problems = validate(coupon, config);
  if (problems.length > 0) {
    throw new Error(`coupon issue invalid: ${problems.join(',')}`);
  }
  return {
    coupon,
    evaluation: evaluateMembershipCoupon(
      coupon,
      coupon.applicableTiers[0],
      coupon.validFrom,
      config,
    ),
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface CouponRedeemResult {
  coupon: MembershipCoupon;
  evaluation: CouponEvaluation;
  /** 本次是第几次用券(含本次)。 */
  redemptionNumber: number;
  charged: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 核销:必须带支付确认证据,无证据不核销;未配置折扣上限/
 * 次数上限、已达每人上限、券非 usable(过期/档不符/已核销/
 * 已作废/坏记录)一律抛并点名状态。返回新记录,原记录不改,
 * 不真收费、折后价不计算。
 */
export function redeemMembershipCoupon(
  coupon: MembershipCoupon,
  input: {
    targetTier: MembershipTier;
    nowAt: string;
    paymentEvidenceRef: string;
    /** 此前已核销券次数,须如实报。 */
    priorRedemptionCount: number;
  },
  config: CouponConfig = {},
): CouponRedeemResult {
  if (config.enabled !== true) {
    throw new Error('membership coupon disabled (fail-closed)');
  }
  if (!input.paymentEvidenceRef) {
    throw new Error('coupon redemption needs payment evidence ref');
  }
  if (config.maxDiscountBps === undefined) {
    throw new Error('coupon max discount not configured (fail-closed)');
  }
  if (config.maxCouponsPerUser === undefined) {
    throw new Error('coupon max per user not configured (fail-closed)');
  }
  if (!Number.isInteger(input.priorRedemptionCount) || input.priorRedemptionCount < 0) {
    throw new Error('coupon prior redemption count bad');
  }
  if (input.priorRedemptionCount >= config.maxCouponsPerUser) {
    throw new Error(
      `coupon limit reached: ${input.priorRedemptionCount}/${config.maxCouponsPerUser}`,
    );
  }
  const before = evaluateMembershipCoupon(coupon, input.targetTier, input.nowAt, config);
  if (!before.usable) {
    throw new Error(
      `coupon not usable: ${before.state}${before.problems.length ? ` (${before.problems.join(',')})` : ''}`,
    );
  }
  const next: MembershipCoupon = {
    ...coupon,
    redeemedAt: input.nowAt,
    redemptionEvidenceRef: input.paymentEvidenceRef,
  };
  return {
    coupon: next,
    evaluation: evaluateMembershipCoupon(next, input.targetTier, input.nowAt, config),
    redemptionNumber: input.priorRedemptionCount + 1,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 作废:已核销/已作废/坏记录抛;返回新记录,原记录不改。
 */
export function revokeMembershipCoupon(
  coupon: MembershipCoupon,
  input: { nowAt: string },
  config: CouponConfig = {},
): CouponIssueResult {
  if (config.enabled !== true) {
    throw new Error('membership coupon disabled (fail-closed)');
  }
  if (parseTime(input.nowAt) === null) throw new Error('coupon now bad');
  const before = evaluateMembershipCoupon(
    coupon,
    coupon.applicableTiers?.[0] ?? 'free',
    input.nowAt,
    config,
  );
  if (before.state === 'invalid') {
    throw new Error(`coupon invalid: ${before.problems.join(',')}`);
  }
  if (before.state === 'redeemed') throw new Error('coupon already redeemed');
  if (before.state === 'revoked') throw new Error('coupon already revoked');
  const next: MembershipCoupon = { ...coupon, revokedAt: input.nowAt };
  return {
    coupon: next,
    evaluation: evaluateMembershipCoupon(
      next,
      next.applicableTiers[0],
      input.nowAt,
      config,
    ),
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface CouponStackEvaluation {
  couponIds: string[];
  /** 叠加总折扣基点;超配置上限钳到上限并点名 capped。 */
  totalDiscountBps: number;
  capped: boolean;
  usable: boolean;
  problems: string[];
  discountedPrice: null;
  charged: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 一单多券叠加判定:默认不可叠加(多券 problems 点名
 * stacking-not-allowed、usable=false);配置明示允许才叠加,
 * 总折扣超上限钳顶并点名 capped,不静默超顶。任一券非
 * usable 整单不可用逐券点名;空单不通过;重复券抛防双计。
 */
export function evaluateCouponStack(
  coupons: readonly MembershipCoupon[],
  targetTier: MembershipTier,
  nowAt: string,
  config: CouponConfig = {},
): CouponStackEvaluation {
  const ids = coupons.map((c) => c.couponId);
  if (new Set(ids).size !== ids.length) {
    throw new Error('coupon stack duplicate coupon');
  }
  const problems: string[] = [];
  if (coupons.length === 0) problems.push('coupon-stack-empty');
  if (coupons.length > 1 && config.allowStacking !== true) {
    problems.push('stacking-not-allowed');
  }
  let total = 0;
  for (const coupon of coupons) {
    const ev = evaluateMembershipCoupon(coupon, targetTier, nowAt, config);
    if (!ev.usable) problems.push(`coupon-not-usable:${coupon.couponId}:${ev.state}`);
    else total += coupon.discountBps;
  }
  let capped = false;
  if (config.maxDiscountBps !== undefined && total > config.maxDiscountBps) {
    total = config.maxDiscountBps;
    capped = true;
    problems.push('stack-discount-capped');
  }
  return {
    couponIds: ids,
    totalDiscountBps: total,
    capped,
    usable: problems.length === 0 && coupons.length > 0,
    problems,
    discountedPrice: null,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface CouponSummary {
  total: number;
  byState: Record<CouponState, number>;
  /** 可用券逐个点名,不拿总数掩盖。 */
  usableCouponIds: string[];
  /** 过期券逐个点名。 */
  expiredCouponIds: string[];
  /** 空批不算通过。 */
  allEvaluated: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 批量优惠券汇总:逐状态计数+可用/过期点名;空批不通过。 */
export function summarizeMembershipCoupons(
  coupons: readonly (MembershipCoupon | null | undefined)[],
  targetTier: MembershipTier,
  nowAt: string,
  config: CouponConfig = {},
): CouponSummary {
  const byState: Record<CouponState, number> = {
    usable: 0,
    'not-yet-valid': 0,
    expired: 0,
    'tier-mismatch': 0,
    redeemed: 0,
    revoked: 0,
    invalid: 0,
  };
  const usableCouponIds: string[] = [];
  const expiredCouponIds: string[] = [];
  for (const coupon of coupons) {
    const ev = evaluateMembershipCoupon(coupon, targetTier, nowAt, config);
    byState[ev.state] += 1;
    if (ev.state === 'usable' && coupon?.couponId) usableCouponIds.push(coupon.couponId);
    if (ev.state === 'expired' && coupon?.couponId) expiredCouponIds.push(coupon.couponId);
  }
  return {
    total: coupons.length,
    byState,
    usableCouponIds,
    expiredCouponIds,
    allEvaluated: coupons.length > 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
