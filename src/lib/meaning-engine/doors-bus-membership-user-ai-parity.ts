// 意义引擎总线会员用户与用户 AI 同权对账片 · 新功能(liudi-new-s6w76-1225)
//
// 定版口径(照掌舵人原话,不自创):
// - 用户的权限就是用户 AI 的权限:同一用户、同一会员开关、同一档位、
//   同一配额账、同一驾驶舱露出;MCP/API 只是接口面,不另开权限体系。
// - 会员系统是唯一控制面、经总线接口管理;本片只做对账判读,
//   差异逐项点名,不自动改开关/配额/露出,不真开通、不碰 D1。
// - 默认关 fail-closed:开关关时两侧都应调不动;任一侧单独开、单独
//   露出、单独多配额,都是同权差异,不拿总分掩盖单项。
// - 无证据不对账:两侧视图都须带证据引用,缺证据判不通过不垫判定;
//   空露出不冒充已核验(两侧皆空单列未核验,不算同权通过)。
// - delivered=false accepted=false price=null chainClosed=false 真数未翻。

import type { MembershipTier } from './doors-bus-membership-gate';
import type { QuotaMetric } from './doors-bus-membership-tier-quota';

export type ParitySide = 'user' | 'user-ai';

/** 一侧(用户面或用户 AI 面)观测到的权限视图。 */
export interface ParityView {
  side: ParitySide;
  userId: string;
  /** 同一开关:两侧 switchId 必须逐字相同。 */
  switchId: string;
  switchEnabled: boolean;
  tier: MembershipTier;
  /** 同一配额账的用量快照;两侧逐维度须相等。 */
  quotaUsage: Partial<Record<QuotaMetric, number>>;
  /** 驾驶舱露出门集合;两侧集合须相等,差集逐门点名。 */
  exposedDoorIds: readonly string[];
  /** 观测证据引用;缺失即不对账。 */
  evidenceRef: string;
  observedAt: string;
}

export type ParityDifferenceKind =
  | 'evidence-missing'
  | 'side-mismatch'
  | 'user-mismatch'
  | 'switch-id-mismatch'
  | 'switch-state-mismatch'
  | 'tier-mismatch'
  | 'quota-usage-mismatch'
  | 'quota-bad-value'
  | 'exposure-missing-on-ai'
  | 'exposure-extra-on-ai'
  | 'exposure-duplicate'
  | 'exposure-empty-unverified';

export interface ParityDifference {
  kind: ParityDifferenceKind;
  /** 逐项点名:维度/门 id/两侧值,不合并掩盖。 */
  detail: string;
}

export interface ParityReconciliation {
  /** 差异为零且证据齐、露出非空已核验才 true。 */
  parity: boolean;
  userId: string | null;
  switchId: string | null;
  /** 同开关同配额同露出三看,逐看报,不拿一看看掩盖另一看。 */
  sameSwitch: boolean;
  sameQuota: boolean;
  sameExposure: boolean;
  differences: ParityDifference[];
  exposedDoorCount: number;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

function doorSet(
  ids: readonly string[],
  side: ParitySide,
  differences: ParityDifference[],
): Set<string> {
  const set = new Set<string>();
  for (const id of ids) {
    if (set.has(id)) {
      differences.push({ kind: 'exposure-duplicate', detail: `${side}:${id}` });
    }
    set.add(id);
  }
  return set;
}

/**
 * 同权对账:用户视图 vs 用户 AI 视图逐项比。
 * 任一差异即 parity=false 并逐项点名;本函数只判读,不修任何一侧。
 */
export function reconcileUserAiParity(
  userView: ParityView,
  aiView: ParityView,
): ParityReconciliation {
  const differences: ParityDifference[] = [];
  const diff = (kind: ParityDifferenceKind, detail: string) =>
    differences.push({ kind, detail });

  if (!userView.evidenceRef?.trim()) diff('evidence-missing', 'user');
  if (!aiView.evidenceRef?.trim()) diff('evidence-missing', 'user-ai');
  if (userView.side !== 'user') diff('side-mismatch', `user-side:${userView.side}`);
  if (aiView.side !== 'user-ai') diff('side-mismatch', `ai-side:${aiView.side}`);
  if (!userView.userId || userView.userId !== aiView.userId) {
    diff('user-mismatch', `${userView.userId}!=${aiView.userId}`);
  }

  // 同开关:同一 switchId + 同一开关状态;AI 另带开关或单侧开都算差异。
  let sameSwitch = true;
  if (!userView.switchId || userView.switchId !== aiView.switchId) {
    sameSwitch = false;
    diff('switch-id-mismatch', `${userView.switchId}!=${aiView.switchId}`);
  }
  if (userView.switchEnabled !== aiView.switchEnabled) {
    sameSwitch = false;
    diff(
      'switch-state-mismatch',
      `user=${userView.switchEnabled} user-ai=${aiView.switchEnabled}`,
    );
  }
  if (userView.tier !== aiView.tier) {
    diff('tier-mismatch', `${userView.tier}!=${aiView.tier}`);
  }

  // 同配额:同一账逐维度用量相等;单侧有维度、坏数值都点名。
  let sameQuota = true;
  const metrics = new Set<QuotaMetric>([
    ...(Object.keys(userView.quotaUsage) as QuotaMetric[]),
    ...(Object.keys(aiView.quotaUsage) as QuotaMetric[]),
  ]);
  if (metrics.size === 0) {
    sameQuota = false;
    diff('quota-usage-mismatch', 'quota-empty-unverified');
  }
  for (const metric of metrics) {
    const userUsed = userView.quotaUsage[metric];
    const aiUsed = aiView.quotaUsage[metric];
    for (const [side, value] of [
      ['user', userUsed],
      ['user-ai', aiUsed],
    ] as const) {
      if (value !== undefined && (!Number.isFinite(value) || value < 0)) {
        sameQuota = false;
        diff('quota-bad-value', `${side}.${metric}=${value}`);
      }
    }
    if (userUsed !== aiUsed) {
      sameQuota = false;
      diff('quota-usage-mismatch', `${metric}:user=${userUsed} user-ai=${aiUsed}`);
    }
  }

  // 同露出:集合相等,缺门/多门逐门点名;两侧皆空未核验不算通过。
  const userDoors = doorSet(userView.exposedDoorIds, 'user', differences);
  const aiDoors = doorSet(aiView.exposedDoorIds, 'user-ai', differences);
  let sameExposure = true;
  for (const id of userDoors) {
    if (!aiDoors.has(id)) {
      sameExposure = false;
      diff('exposure-missing-on-ai', id);
    }
  }
  for (const id of aiDoors) {
    if (!userDoors.has(id)) {
      sameExposure = false;
      diff('exposure-extra-on-ai', id);
    }
  }
  if (userDoors.size === 0 && aiDoors.size === 0) {
    sameExposure = false;
    diff('exposure-empty-unverified', 'both-empty');
  }
  if (differences.some((d) => d.kind === 'exposure-duplicate')) sameExposure = false;

  return {
    parity: differences.length === 0,
    userId: userView.userId || null,
    switchId: userView.switchId || null,
    sameSwitch,
    sameQuota,
    sameExposure,
    differences,
    exposedDoorCount: userDoors.size,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 同权断言:有差异直接抛并逐项列明,不许带差异放行。 */
export function assertUserAiParity(
  userView: ParityView,
  aiView: ParityView,
): ParityReconciliation {
  const result = reconcileUserAiParity(userView, aiView);
  if (!result.parity) {
    const named = result.differences.map((d) => `${d.kind}:${d.detail}`).join('; ');
    throw new Error(`user-ai parity differences: ${named}`);
  }
  return result;
}

export interface ParityBatchSummary {
  total: number;
  parityCount: number;
  differenceCount: number;
  /** 有差异的用户逐个点名,不只报总数。 */
  mismatchedUserIds: (string | null)[];
  /** 空批不算通过。 */
  allParity: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/** 批量对账汇总:空批 allParity=false;差异用户逐个点名。 */
export function summarizeParityBatch(
  pairs: readonly { user: ParityView; ai: ParityView }[],
): ParityBatchSummary {
  const results = pairs.map((p) => reconcileUserAiParity(p.user, p.ai));
  const mismatched = results.filter((r) => !r.parity);
  return {
    total: results.length,
    parityCount: results.length - mismatched.length,
    differenceCount: results.reduce((n, r) => n + r.differences.length, 0),
    mismatchedUserIds: mismatched.map((r) => r.userId),
    allParity: results.length > 0 && mismatched.length === 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}
