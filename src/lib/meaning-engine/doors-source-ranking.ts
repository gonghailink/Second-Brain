// 意义引擎源排序口径 · 真接线新功能片 (liudi-new-s2w91-1225, 2026-12-25)
//
// 管"多个数据源摆在一起,先用谁、谁不许上榜、凭什么排":
// - 合法门优先是第一序:official(官方) > licensed(许可) > public(公开),
//   健康分再高也越不过合法门序——官方门 60 分排在公开门 100 分前面,
//   不拿健康分洗合法性。unknown(未识别)/许可未查/获取权限未知或明文
//   禁止/健康分缺失,一律挡在榜外逐项点名,不进排名不垫数。
// - 同门内第二序:未断连优先于断连(断连源分数再高也沉底并点名),
//   再按健康分降序,同分按 sourceId 字典序定序,同输入恒同榜不漂移。
// - 无证据不排序:每源须带 evidenceRef+observedAt,缺件/坏分/重复源
//   直接抛;空批恒不通过——没登记不等于无源可用,也不等于全可用。
// - 默认关 fail-closed:enabled 默认 false,关着只读出榜照常,
//   selectable(可选名单)恒空、passed 恒 false、断言恒抛,
//   不因榜首分数高自动开闸真抓。
// - 本片只判读排序不真抓、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进排序冒充实测。

import type { AutoAcquireGateKind } from './doors-auto-acquire-queue';

export type { AutoAcquireGateKind };

export interface SourceRankingInput {
  sourceId: string;
  gateKind: AutoAcquireGateKind;
  /** 许可是否已核查;未查不进榜,不分门形。 */
  licenseChecked: boolean;
  /** 获取权限:true 许可 / false 明文禁止 / null 未知(不进榜,不垫数)。 */
  acquisitionPermitted: boolean | null;
  /** 健康分 0..100;null=未打分,不进榜不垫 0/100。 */
  healthScore: number | null;
  /** 当前是否断连;断连同门内沉底点名,不洗白。 */
  disconnected: boolean;
  /** 排序证据指针必填,无证据不排序。 */
  evidenceRef: string;
  observedAt: string;
}

export type SourceRankingBlockReason =
  | 'unknown-gate'
  | 'license-unchecked'
  | 'acquisition-permission-unknown'
  | 'acquisition-not-permitted'
  | 'health-unscored';

export interface SourceRankingEntry {
  /** 榜内名次,从 1 起;挡榜外者不在此列。 */
  rank: number;
  sourceId: string;
  gateKind: Exclude<AutoAcquireGateKind, 'unknown'>;
  healthScore: number;
  disconnected: boolean;
  /** 排序理由逐项点名:门序/断连沉底/健康分。 */
  reasons: string[];
}

export interface SourceRankingBlocked {
  sourceId: string;
  gateKind: AutoAcquireGateKind;
  blockedReasons: SourceRankingBlockReason[];
}

export interface SourceRankingSummary {
  enabled: boolean;
  sources: number;
  ranked: SourceRankingEntry[];
  blocked: SourceRankingBlocked[];
  /** 关着恒空;开着=榜内 sourceId 按名次序。 */
  selectable: string[];
  topSourceId: string | null;
  byGateKind: Record<AutoAcquireGateKind, number>;
  blockedByReason: Record<SourceRankingBlockReason, number>;
  /** 空批恒 false;关着恒 false;有可选源且无挡榜才 true。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const SOURCE_RANKING_SNAPSHOT = {
  defaultEnabled: false,
  priorityRule: 'official>licensed>public>unknown-blocked',
  healthScoreOverridesGate: false,
  emptyIsPass: false,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  repaired: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

const GATE_RANK: Record<AutoAcquireGateKind, number> = {
  official: 0,
  licensed: 1,
  public: 2,
  unknown: 3,
};

function validateInput(input: SourceRankingInput): void {
  if (!input.sourceId || !input.sourceId.trim()) {
    throw new Error('source-ranking: sourceId required');
  }
  if (!(input.gateKind in GATE_RANK)) {
    throw new Error(`source-ranking: invalid gateKind for ${input.sourceId}`);
  }
  if (!input.evidenceRef || !input.evidenceRef.trim()) {
    throw new Error(
      `source-ranking: evidenceRef required for ${input.sourceId}, no evidence no ranking`,
    );
  }
  if (!Number.isFinite(Date.parse(input.observedAt))) {
    throw new Error(`source-ranking: invalid observedAt for ${input.sourceId}`);
  }
  if (typeof input.licenseChecked !== 'boolean' || typeof input.disconnected !== 'boolean') {
    throw new Error(
      `source-ranking: licenseChecked/disconnected must be boolean for ${input.sourceId}`,
    );
  }
  if (input.acquisitionPermitted !== null && typeof input.acquisitionPermitted !== 'boolean') {
    throw new Error(
      `source-ranking: acquisitionPermitted must be boolean|null for ${input.sourceId}`,
    );
  }
  if (
    input.healthScore !== null &&
    (!Number.isFinite(input.healthScore) || input.healthScore < 0 || input.healthScore > 100)
  ) {
    throw new Error(
      `source-ranking: healthScore must be null or finite 0..100 for ${input.sourceId}`,
    );
  }
}

function blockReasonsOf(input: SourceRankingInput): SourceRankingBlockReason[] {
  const reasons: SourceRankingBlockReason[] = [];
  if (input.gateKind === 'unknown') reasons.push('unknown-gate');
  if (!input.licenseChecked) reasons.push('license-unchecked');
  if (input.acquisitionPermitted === null) reasons.push('acquisition-permission-unknown');
  if (input.acquisitionPermitted === false) reasons.push('acquisition-not-permitted');
  if (input.healthScore === null) reasons.push('health-unscored');
  return reasons;
}

export function rankSources(
  inputs: SourceRankingInput[],
  enabled = false,
): SourceRankingSummary {
  const seen = new Set<string>();
  for (const input of inputs) {
    validateInput(input);
    if (seen.has(input.sourceId)) {
      throw new Error(`source-ranking: duplicate sourceId ${input.sourceId}`);
    }
    seen.add(input.sourceId);
  }

  const blocked: SourceRankingBlocked[] = [];
  const eligible: SourceRankingInput[] = [];
  const byGateKind: Record<AutoAcquireGateKind, number> = {
    official: 0,
    licensed: 0,
    public: 0,
    unknown: 0,
  };
  const blockedByReason: Record<SourceRankingBlockReason, number> = {
    'unknown-gate': 0,
    'license-unchecked': 0,
    'acquisition-permission-unknown': 0,
    'acquisition-not-permitted': 0,
    'health-unscored': 0,
  };

  for (const input of inputs) {
    byGateKind[input.gateKind] += 1;
    const reasons = blockReasonsOf(input);
    if (reasons.length > 0) {
      for (const r of reasons) blockedByReason[r] += 1;
      blocked.push({ sourceId: input.sourceId, gateKind: input.gateKind, blockedReasons: reasons });
    } else {
      eligible.push(input);
    }
  }
  blocked.sort((a, b) => a.sourceId.localeCompare(b.sourceId));

  const sorted = [...eligible].sort((a, b) => {
    const gate = GATE_RANK[a.gateKind] - GATE_RANK[b.gateKind];
    if (gate !== 0) return gate;
    if (a.disconnected !== b.disconnected) return a.disconnected ? 1 : -1;
    const health = (b.healthScore as number) - (a.healthScore as number);
    if (health !== 0) return health;
    return a.sourceId.localeCompare(b.sourceId);
  });

  const ranked: SourceRankingEntry[] = sorted.map((input, i) => {
    const reasons = [`gate-${input.gateKind}`, `health-${input.healthScore}`];
    if (input.disconnected) reasons.push('disconnected-demoted');
    if (!enabled) reasons.push('disabled-fail-closed');
    return {
      rank: i + 1,
      sourceId: input.sourceId,
      gateKind: input.gateKind as Exclude<AutoAcquireGateKind, 'unknown'>,
      healthScore: input.healthScore as number,
      disconnected: input.disconnected,
      reasons,
    };
  });

  return {
    enabled,
    sources: inputs.length,
    ranked,
    blocked,
    selectable: enabled ? ranked.map((r) => r.sourceId) : [],
    topSourceId: ranked[0]?.sourceId ?? null,
    byGateKind,
    blockedByReason,
    passed: enabled && ranked.length > 0 && blocked.length === 0,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceSelectable(
  summary: SourceRankingSummary,
  sourceId: string,
  enabled = false,
): void {
  if (!enabled || !summary.enabled) {
    throw new Error('source-ranking: fail-closed, source ranking gate disabled');
  }
  const blockedEntry = summary.blocked.find((b) => b.sourceId === sourceId);
  if (blockedEntry) {
    throw new Error(
      `source-ranking: ${sourceId} blocked from ranking: ${blockedEntry.blockedReasons.join(', ')}`,
    );
  }
  if (!summary.selectable.includes(sourceId)) {
    throw new Error(`source-ranking: ${sourceId} not in selectable ranking`);
  }
}
