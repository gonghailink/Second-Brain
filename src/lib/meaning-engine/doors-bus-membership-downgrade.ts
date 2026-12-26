// 意义引擎总线会员降档片 · 新功能(liudi-new-s6w80-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员四档 free/entry/mid/high,功能超集递进;降档只许往低档降,
//   同档/升档不冒充降档。数值价格不写死:配额配置注入,price=null。
// - 降档不删数据:现用量超过新档配额时逐维度点名超量,数据保留
//   可读(deleteImmediately=false),删除走生命周期口径(主动删号
//   保留期),不因降档/到期/退费立刻删;超量维度新写入挡住,
//   未超维度照常,不拿一维超量连坐全账号。
// - 用户权限=用户 AI 权限:同一会员记录同一档,降档用户与用户 AI
//   同降,不另开 AI 会员。
// - 本片只定降档口径模型,不真收费、不真退费、不碰 D1、不部署;
//   delivered=false accepted=false price=null chainClosed=false 真数未翻。

import { MEMBERSHIP_TIERS, type MembershipTier } from './doors-bus-membership-gate';
import {
  validateTierQuotaConfig,
  type QuotaMetric,
  type TierQuotaConfig,
} from './doors-bus-membership-tier-quota';

export type { MembershipTier, QuotaMetric, TierQuotaConfig };

const TIER_RANK: Record<MembershipTier, number> = {
  free: 0,
  entry: 1,
  mid: 2,
  high: 3,
};

export type DowngradeTrigger =
  | 'user-requested' // 用户主动降档
  | 'expiry' // 到期降级
  | 'refund' // 退费降级
  | 'payment-failed'; // 扣款失败降级

export interface DowngradeInput {
  userId: string;
  fromTier: MembershipTier;
  toTier: MembershipTier;
  trigger: DowngradeTrigger;
  /** 现用量快照;空快照=未核验,不垫"无超量"。 */
  usage: Partial<Record<QuotaMetric, number>>;
  /** 用量快照证据引用;无证据不判定超量。 */
  usageEvidenceRef: string;
}

export interface DowngradeOverage {
  metric: QuotaMetric;
  /** 新档上限。 */
  limit: number;
  used: number;
  overBy: number;
  /** 超量数据保留可读,不删。 */
  retainedReadable: true;
  /** 超量维度新写入挡住,直到用量降回上限内或升档。 */
  newWritesBlocked: true;
}

export type DowngradeState =
  | 'ready' // 真降档且判定齐,可应用
  | 'not-downgrade' // 同档/升档,不冒充降档
  | 'blocked'; // 配置/证据/用量问题,逐项点名

export interface DowngradeEvaluation {
  state: DowngradeState;
  userId: string;
  fromTier: MembershipTier;
  toTier: MembershipTier;
  trigger: DowngradeTrigger;
  /** 超量逐维度点名,不拿总分掩盖。 */
  overages: DowngradeOverage[];
  /** 未超维度照常可用,不连坐。 */
  withinQuotaMetrics: QuotaMetric[];
  /** 降档不删数据,恒 false。 */
  deleteImmediately: false;
  /** 用户与用户 AI 同一会员记录同降。 */
  sameTierForUserAndAi: true;
  problems: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 降档判定(只读):目标档必须低于现档;配额配置无效、用量快照
 * 无证据/为空、用量坏数、维度未配置一律 blocked 逐项点名,
 * 不垫"无超量"。超量逐维度报 overBy,数据保留不删。
 */
export function evaluateDowngrade(
  config: Partial<TierQuotaConfig> | null | undefined,
  input: DowngradeInput,
): DowngradeEvaluation {
  const problems: string[] = [];
  const overages: DowngradeOverage[] = [];
  const withinQuotaMetrics: QuotaMetric[] = [];

  if (!input.userId) problems.push('user-id-empty');
  if (!MEMBERSHIP_TIERS.includes(input.fromTier)) {
    problems.push(`from-tier-unknown:${input.fromTier}`);
  }
  if (!MEMBERSHIP_TIERS.includes(input.toTier)) {
    problems.push(`to-tier-unknown:${input.toTier}`);
  }
  if (!input.usageEvidenceRef) problems.push('usage-evidence-missing');

  const validation = validateTierQuotaConfig(config);
  if (!validation.valid) {
    problems.push(...validation.problems.map((p) => `config:${p}`));
  }

  const usageEntries = Object.entries(input.usage) as [QuotaMetric, number][];
  if (usageEntries.length === 0) problems.push('usage-empty-unverified');

  const quota = config?.[input.toTier];
  for (const [metric, used] of usageEntries) {
    if (!Number.isFinite(used) || used < 0) {
      problems.push(`bad-usage:${metric}`);
      continue;
    }
    const limit = quota ? quota[metric] : undefined;
    if (limit === undefined) {
      // 维度未配置≠不限,超量判不了,点名挡住。
      problems.push(`metric-not-configured:${metric}`);
      continue;
    }
    if (limit === null || used <= limit) {
      withinQuotaMetrics.push(metric);
    } else {
      overages.push({
        metric,
        limit,
        used,
        overBy: used - limit,
        retainedReadable: true,
        newWritesBlocked: true,
      });
    }
  }

  const isDowngrade =
    MEMBERSHIP_TIERS.includes(input.fromTier) &&
    MEMBERSHIP_TIERS.includes(input.toTier) &&
    TIER_RANK[input.toTier] < TIER_RANK[input.fromTier];

  return {
    state: !isDowngrade && problems.length === 0
      ? 'not-downgrade'
      : problems.length > 0 || !isDowngrade
        ? 'blocked'
        : 'ready',
    userId: input.userId,
    fromTier: input.fromTier,
    toTier: input.toTier,
    trigger: input.trigger,
    overages,
    withinQuotaMetrics,
    deleteImmediately: false,
    sameTierForUserAndAi: true,
    problems: isDowngrade ? problems : [...problems, 'not-a-downgrade'],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface DowngradeResult {
  /** 降档后会员记录(新记录,原档留痕)。 */
  record: {
    userId: string;
    tier: MembershipTier;
    downgradedFrom: MembershipTier;
    trigger: DowngradeTrigger;
    effectiveAt: string;
  };
  evaluation: DowngradeEvaluation;
  /** 本片不真收费/退费:恒 false,金额不在本片出现。 */
  charged: false;
  refunded: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 应用降档:开关默认关 fail-closed,关着直接抛;须带降档证据引用
 * (用户确认/到期/退费/扣款失败记录),无证据不降。判定非 ready
 * 一律抛并点名,不带病降档。超量数据保留不删,见 evaluation。
 */
export function applyDowngrade(
  config: Partial<TierQuotaConfig> | null | undefined,
  input: DowngradeInput & {
    effectiveAt: string;
    /** 降档依据证据引用;本片不收费、不验金额。 */
    downgradeEvidenceRef: string;
  },
  options: { enabled?: boolean } = {},
): DowngradeResult {
  if (options.enabled !== true) {
    throw new Error('membership downgrade disabled (fail-closed)');
  }
  if (!input.downgradeEvidenceRef) {
    throw new Error('downgrade needs evidence ref');
  }
  if (!Number.isFinite(Date.parse(input.effectiveAt))) {
    throw new Error('downgrade effectiveAt bad');
  }
  const evaluation = evaluateDowngrade(config, input);
  if (evaluation.state !== 'ready') {
    throw new Error(
      `downgrade not ready (${evaluation.state}): ${evaluation.problems.join(',')}`,
    );
  }
  return {
    record: {
      userId: input.userId,
      tier: input.toTier,
      downgradedFrom: input.fromTier,
      trigger: input.trigger,
      effectiveAt: input.effectiveAt,
    },
    evaluation,
    charged: false,
    refunded: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 不删数据断言:降档判定里 deleteImmediately 必须恒 false,
 * 超量维度必须保留可读;任一翻转即抛,防降档变删数据。
 */
export function assertDowngradeRetainsData(
  evaluation: DowngradeEvaluation,
): DowngradeEvaluation {
  if (evaluation.deleteImmediately !== false) {
    throw new Error('downgrade must not delete data immediately');
  }
  for (const o of evaluation.overages) {
    if (o.retainedReadable !== true) {
      throw new Error(`over-quota data not retained readable: ${o.metric}`);
    }
  }
  return evaluation;
}
