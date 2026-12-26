// 意义引擎总线会员升档片 · 新功能(liudi-new-s6w81-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 会员四档 free/entry/mid/high,功能超集递进;升档只许往高档升,
//   同档/降档不冒充升档。数值价格不写死:配额配置注入,price=null。
// - 升档须支付证据:带支付系统确认证据引用才可应用,无证据不升,
//   防口头升档垫账;本片不真收费、不验金额,charged 恒 false,
//   金额一律不在本片出现、更不写死。
// - 配额恢复:升档后逐维度报升档前/后上限与余量、恢复的余量;
//   降档/到期时因超量被挡的新写入,升档后用量回到新上限内即恢复
//   可写(writesUnblocked);若配置使新上限仍低于用量,仍超量逐维度
//   点名,不拿升档冒充已恢复。数据全程保留,不删。
// - 用户权限=用户 AI 权限:同一会员记录同一档,升档用户与用户 AI
//   同升,不另开 AI 会员。
// - 本片只定升档口径模型,不真收费、不真开通、不碰 D1、不部署;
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

export interface UpgradeInput {
  userId: string;
  fromTier: MembershipTier;
  toTier: MembershipTier;
  /** 现用量快照;空快照=未核验,不垫"配额已恢复"。 */
  usage: Partial<Record<QuotaMetric, number>>;
  /** 用量快照证据引用;无证据不判定配额恢复。 */
  usageEvidenceRef: string;
  /** 支付系统确认证据引用;无证据不升档,本片不收费、不验金额。 */
  paymentEvidenceRef: string;
}

export interface UpgradeQuotaRecovery {
  metric: QuotaMetric;
  /** 升档前上限;null=配置明示不限。 */
  limitBefore: number | null;
  /** 升档后上限;null=配置明示不限。 */
  limitAfter: number | null;
  used: number;
  /** 升档前余量(可为负=已超量);不限为 null 不垫数。 */
  headroomBefore: number | null;
  /** 升档后余量(可为负=仍超量);不限为 null 不垫数。 */
  headroomAfter: number | null;
  /**
   * 恢复的余量=headroomAfter-headroomBefore;
   * 任一侧不限时为 null(恢复量无界,不垫有限数)。
   */
  recoveredHeadroom: number | null;
  /** 升档后仍超量数;已回到上限内为 0。 */
  stillOverBy: number;
  /** 升档前超量被挡、升档后回到上限内:新写入恢复可写。 */
  writesUnblocked: boolean;
}

export type UpgradeState =
  | 'ready' // 真升档且判定齐,可应用
  | 'not-upgrade' // 同档/降档,不冒充升档
  | 'blocked'; // 配置/证据/用量问题,逐项点名

export interface UpgradeEvaluation {
  state: UpgradeState;
  userId: string;
  fromTier: MembershipTier;
  toTier: MembershipTier;
  /** 配额恢复逐维度点名,不拿总分掩盖。 */
  recoveries: UpgradeQuotaRecovery[];
  /** 升档后仍超量维度(配置使新上限仍低于用量),不冒充已恢复。 */
  stillOverMetrics: QuotaMetric[];
  /** 升档恢复可写维度。 */
  writesUnblockedMetrics: QuotaMetric[];
  /** 升档不删数据,恒 false。 */
  deleteImmediately: false;
  /** 用户与用户 AI 同一会员记录同升。 */
  sameTierForUserAndAi: true;
  problems: string[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 升档判定(只读):目标档必须高于现档;支付证据/用量证据缺失、
 * 配额配置无效、用量快照为空、用量坏数、维度未配置一律 blocked
 * 逐项点名,不垫"配额已恢复"。配额恢复逐维度报余量变化,
 * 仍超量单列点名。
 */
export function evaluateUpgrade(
  config: Partial<TierQuotaConfig> | null | undefined,
  input: UpgradeInput,
): UpgradeEvaluation {
  const problems: string[] = [];
  const recoveries: UpgradeQuotaRecovery[] = [];

  if (!input.userId) problems.push('user-id-empty');
  if (!MEMBERSHIP_TIERS.includes(input.fromTier)) {
    problems.push(`from-tier-unknown:${input.fromTier}`);
  }
  if (!MEMBERSHIP_TIERS.includes(input.toTier)) {
    problems.push(`to-tier-unknown:${input.toTier}`);
  }
  if (!input.paymentEvidenceRef) problems.push('payment-evidence-missing');
  if (!input.usageEvidenceRef) problems.push('usage-evidence-missing');

  const validation = validateTierQuotaConfig(config);
  if (!validation.valid) {
    problems.push(...validation.problems.map((p) => `config:${p}`));
  }

  const usageEntries = Object.entries(input.usage) as [QuotaMetric, number][];
  if (usageEntries.length === 0) problems.push('usage-empty-unverified');

  const quotaBefore = config?.[input.fromTier];
  const quotaAfter = config?.[input.toTier];
  for (const [metric, used] of usageEntries) {
    if (!Number.isFinite(used) || used < 0) {
      problems.push(`bad-usage:${metric}`);
      continue;
    }
    const limitBefore = quotaBefore ? quotaBefore[metric] : undefined;
    const limitAfter = quotaAfter ? quotaAfter[metric] : undefined;
    if (limitBefore === undefined || limitAfter === undefined) {
      // 维度未配置≠不限,恢复量判不了,点名挡住。
      problems.push(`metric-not-configured:${metric}`);
      continue;
    }
    const headroomBefore = limitBefore === null ? null : limitBefore - used;
    const headroomAfter = limitAfter === null ? null : limitAfter - used;
    recoveries.push({
      metric,
      limitBefore,
      limitAfter,
      used,
      headroomBefore,
      headroomAfter,
      recoveredHeadroom:
        headroomBefore === null || headroomAfter === null
          ? null
          : headroomAfter - headroomBefore,
      stillOverBy:
        limitAfter === null ? 0 : Math.max(0, used - limitAfter),
      writesUnblocked:
        limitBefore !== null &&
        used > limitBefore &&
        (limitAfter === null || used <= limitAfter),
    });
  }

  const isUpgrade =
    MEMBERSHIP_TIERS.includes(input.fromTier) &&
    MEMBERSHIP_TIERS.includes(input.toTier) &&
    TIER_RANK[input.toTier] > TIER_RANK[input.fromTier];

  return {
    state: !isUpgrade && problems.length === 0
      ? 'not-upgrade'
      : problems.length > 0 || !isUpgrade
        ? 'blocked'
        : 'ready',
    userId: input.userId,
    fromTier: input.fromTier,
    toTier: input.toTier,
    recoveries,
    stillOverMetrics: recoveries
      .filter((r) => r.stillOverBy > 0)
      .map((r) => r.metric),
    writesUnblockedMetrics: recoveries
      .filter((r) => r.writesUnblocked)
      .map((r) => r.metric),
    deleteImmediately: false,
    sameTierForUserAndAi: true,
    problems: isUpgrade ? problems : [...problems, 'not-an-upgrade'],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface UpgradeResult {
  /** 升档后会员记录(新记录,原档留痕)。 */
  record: {
    userId: string;
    tier: MembershipTier;
    upgradedFrom: MembershipTier;
    effectiveAt: string;
  };
  evaluation: UpgradeEvaluation;
  /** 本片不真收费:恒 false,支付确认只作证据引用。 */
  charged: false;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 应用升档:开关默认关 fail-closed,关着直接抛;须带支付确认证据
 * 引用,无证据不升。判定非 ready 一律抛并点名,不带病升档。
 * 配额恢复见 evaluation.recoveries;仍超量维度如实保留点名。
 */
export function applyUpgrade(
  config: Partial<TierQuotaConfig> | null | undefined,
  input: UpgradeInput & { effectiveAt: string },
  options: { enabled?: boolean } = {},
): UpgradeResult {
  if (options.enabled !== true) {
    throw new Error('membership upgrade disabled (fail-closed)');
  }
  if (!input.paymentEvidenceRef) {
    throw new Error('upgrade needs payment evidence ref');
  }
  if (!Number.isFinite(Date.parse(input.effectiveAt))) {
    throw new Error('upgrade effectiveAt bad');
  }
  const evaluation = evaluateUpgrade(config, input);
  if (evaluation.state !== 'ready') {
    throw new Error(
      `upgrade not ready (${evaluation.state}): ${evaluation.problems.join(',')}`,
    );
  }
  return {
    record: {
      userId: input.userId,
      tier: input.toTier,
      upgradedFrom: input.fromTier,
      effectiveAt: input.effectiveAt,
    },
    evaluation,
    charged: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 配额恢复断言:升档判定后仍有维度超量即抛并逐维度点名,
 * 防升档后配额没真恢复却报已恢复;全恢复才返回判定。
 */
export function assertQuotaRecovered(
  evaluation: UpgradeEvaluation,
): UpgradeEvaluation {
  if (evaluation.stillOverMetrics.length > 0) {
    throw new Error(
      `quota not recovered after upgrade: ${evaluation.stillOverMetrics.join(',')}`,
    );
  }
  return evaluation;
}
