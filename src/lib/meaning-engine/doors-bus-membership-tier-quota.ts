// 意义引擎总线会员档位配额片 · 新功能(liudi-new-s6w74-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员四档 free/entry/mid/high(与 doors-bus-membership-gate 同档名);
//   价格与所有数值都不写死:配额数值由会员系统配置注入,改数值不重新
//   发布;本片不内置任何档位数字,无配置即 fail-closed 不放行。
// - price=null:未定价、未开通售卖;配额判定≠已收费≠已开通。
// - 超额拒:任一维度用量+本次请求超过该档配额即拒,逐维度点名,
//   不拿其它维度余量抵;拒不扣量。
// - 用户权限=用户 AI 权限:同一用户同一档同一配额账,用户与用户 AI
//   共用同一份用量,不另开 AI 配额。
// - 本片只定配额口径模型,不真开通、不碰 D1、不部署、不售卖;
//   delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';

export type { MembershipTier };

/** 配额维度(名称可扩展;数值一律配置注入,不写死)。 */
export type QuotaMetric =
  | 'storageBytes'
  | 'devices'
  | 'groups'
  | 'dataSources'
  | 'apiCallsPerDay';

/**
 * 单档配额:每维度上限由配置给;null=该维度不限(须配置明示,
 * 缺维度≠不限,缺了判定直接拒,防配置漏写变无限)。
 */
export type TierQuota = Partial<Record<QuotaMetric, number | null>>;

/** 四档配额配置:四档齐全才有效,数值可配、改数不重新发布。 */
export type TierQuotaConfig = Record<MembershipTier, TierQuota>;

export interface QuotaConfigValidation {
  valid: boolean;
  /** 逐项点名:缺档/坏数值/空配置,不拿总分掩盖。 */
  problems: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 配置核验:四档齐全、每档至少一个维度、数值须为非负有限数或 null(不限)。
 * 空配置/缺档/负数/NaN 一律 invalid,不垫默认值冒充已配置。
 */
export function validateTierQuotaConfig(
  config: Partial<TierQuotaConfig> | null | undefined,
): QuotaConfigValidation {
  const problems: string[] = [];
  if (!config || Object.keys(config).length === 0) {
    problems.push('config-empty');
  } else {
    for (const tier of MEMBERSHIP_TIERS) {
      const quota = config[tier];
      if (!quota) {
        problems.push(`tier-missing:${tier}`);
        continue;
      }
      const metrics = Object.entries(quota);
      if (metrics.length === 0) problems.push(`tier-empty:${tier}`);
      for (const [metric, limit] of metrics) {
        if (limit === null) continue;
        if (typeof limit !== 'number' || !Number.isFinite(limit) || limit < 0) {
          problems.push(`bad-limit:${tier}.${metric}`);
        }
      }
    }
  }
  return {
    valid: problems.length === 0,
    problems,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export type QuotaDenyReason =
  | 'config-invalid'
  | 'tier-not-configured'
  | 'metric-not-configured'
  | 'bad-usage'
  | 'bad-request'
  | 'over-quota';

export interface QuotaMetricDecision {
  metric: QuotaMetric;
  /** 该档上限;null=配置明示不限;undefined=未配置(拒)。 */
  limit: number | null | undefined;
  used: number;
  requested: number;
  /** 判定后剩余;不限为 null,未配置/坏数为 null 不垫数。 */
  remainingAfter: number | null;
  allowed: boolean;
  denyReason: QuotaDenyReason | null;
}

export interface QuotaDecision {
  allowed: boolean;
  tier: MembershipTier;
  /** 用户与用户 AI 同一档同一配额账,不另开 AI 配额。 */
  sameQuotaForUserAndAi: true;
  metrics: QuotaMetricDecision[];
  denyReasons: QuotaDenyReason[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 配额判定:配置无效/档未配置/维度未配置/坏用量/超额一律拒(fail-closed)。
 * requested 缺省按 0(只查现状);用量恰等于上限不算超,再请求 1 即超。
 */
export function evaluateTierQuota(
  config: Partial<TierQuotaConfig> | null | undefined,
  tier: MembershipTier,
  usage: Partial<Record<QuotaMetric, number>>,
  requested: Partial<Record<QuotaMetric, number>> = {},
): QuotaDecision {
  const validation = validateTierQuotaConfig(config);
  const quota = config?.[tier];
  const metricNames = new Set<QuotaMetric>([
    ...(Object.keys(usage) as QuotaMetric[]),
    ...(Object.keys(requested) as QuotaMetric[]),
  ]);

  const metrics: QuotaMetricDecision[] = [];
  const denyReasons: QuotaDenyReason[] = [];
  const deny = (r: QuotaDenyReason) => {
    if (!denyReasons.includes(r)) denyReasons.push(r);
  };

  if (!validation.valid) deny('config-invalid');
  if (!quota) deny('tier-not-configured');
  if (metricNames.size === 0) deny('metric-not-configured');

  for (const metric of metricNames) {
    const used = usage[metric] ?? 0;
    const req = requested[metric] ?? 0;
    const limit = quota ? quota[metric] : undefined;
    let denyReason: QuotaDenyReason | null = null;

    if (!validation.valid) denyReason = 'config-invalid';
    else if (!quota) denyReason = 'tier-not-configured';
    else if (limit === undefined) denyReason = 'metric-not-configured';
    else if (!Number.isFinite(used) || used < 0) denyReason = 'bad-usage';
    else if (!Number.isFinite(req) || req < 0) denyReason = 'bad-request';
    else if (limit !== null && used + req > limit) denyReason = 'over-quota';

    if (denyReason) deny(denyReason);
    metrics.push({
      metric,
      limit,
      used,
      requested: req,
      remainingAfter:
        denyReason === null && typeof limit === 'number' ? limit - used - req : null,
      allowed: denyReason === null,
      denyReason,
    });
  }

  return {
    allowed: denyReasons.length === 0 && metrics.every((m) => m.allowed),
    tier,
    sameQuotaForUserAndAi: true,
    metrics,
    denyReasons,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 档位升降后的配额衔接:新档上限低于现用量时不立刻删数据/断服务,
 * 标 overBy 逐维度点名,由会员系统按生命周期降级口径处理;
 * 本片只报超量,不执行删除、不真开通。
 */
export function quotaOverageAfterTierChange(
  config: Partial<TierQuotaConfig> | null | undefined,
  newTier: MembershipTier,
  usage: Partial<Record<QuotaMetric, number>>,
): {
  tier: MembershipTier;
  overages: { metric: QuotaMetric; limit: number; used: number; overBy: number }[];
  /** 超量不等于立刻删:先降级保留,删除走生命周期口径。 */
  deleteImmediately: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
} {
  const quota = config?.[newTier];
  const overages: { metric: QuotaMetric; limit: number; used: number; overBy: number }[] = [];
  if (quota) {
    for (const [metric, used] of Object.entries(usage) as [QuotaMetric, number][]) {
      const limit = quota[metric];
      if (typeof limit === 'number' && Number.isFinite(used) && used > limit) {
        overages.push({ metric, limit, used, overBy: used - limit });
      }
    }
  }
  return {
    tier: newTier,
    overages,
    deleteImmediately: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
