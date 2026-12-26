// 意义引擎源选择口径 · 真接线新功能片 (liudi-new-s2w92-1225, 2026-12-25)
//
// 管"排序榜摆出来了,这一趟到底选谁、谁永远不许被选":
// - 排序榜取首:只从排序片 ranked 榜内按名次取,取第一个未断连者为
//   本趟选中源;榜首断连则顺位跳过并逐件点名,不拿断连源凑首选,
//   榜内全断连恒不选——没得选如实报,不垫一个假首选。
// - 挡榜不选:排序片 blocked 名单(unknown 门/许可未查/获取未知或
//   明文禁止/健康未打分)永远不进选择,哪怕榜内无人可选也不回头
//   捞挡榜源;挡榜名单原样随选择结果点名,不因选中了别人就消失。
// - 榜单先验真再取首:ranked 名次须从 1 连续、sourceId 不重复、
//   与 blocked 不重叠、enabled 时 selectable 须与 ranked 同序同集,
//   对不上直接抛——坏榜不取首,不拿漂移的榜冒充排序结论。
// - 备选只列不选:选中者之后的未断连榜内源按名次列为 fallbacks
//   备选名单,本片只定首选不自动切换,切换须新一趟选择另账。
// - 默认关 fail-closed:enabled 默认 false,关着只读判定照常但
//   selectedSourceId 恒 null、passed 恒 false、断言恒抛;排序片
//   本身关着(summary.enabled=false)同样不选,双关任一关着不选。
// - 本片只判读选择不真抓、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进选择冒充实测。

import type {
  SourceRankingBlocked,
  SourceRankingEntry,
  SourceRankingSummary,
} from './doors-source-ranking';

export type SourceSelectionOutcome =
  | 'selected-top'
  | 'selected-after-skipping-disconnected'
  | 'no-selectable-source'
  | 'all-ranked-disconnected'
  | 'disabled-fail-closed';

export interface SourceSelectionSummary {
  enabled: boolean;
  outcome: SourceSelectionOutcome;
  /** 关着/无可选/全断连恒 null,不垫假首选。 */
  selectedSourceId: string | null;
  selectedRank: number | null;
  /** 选中者之后的未断连榜内源,按名次;只列不自动切换。 */
  fallbacks: string[];
  /** 选中前被跳过的断连榜内源,逐件点名。 */
  skippedDisconnected: string[];
  /** 挡榜名单原样点名,永远不选。 */
  blocked: SourceRankingBlocked[];
  rankedCount: number;
  /** 有首选且无挡榜才 true;有首选但有挡榜如实 false 不掩盖。 */
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export const SOURCE_SELECTION_SNAPSHOT = {
  defaultEnabled: false,
  selectionRule: 'first-connected-in-ranking',
  blockedNeverSelected: true,
  disconnectedNeverSelected: true,
  fallbackAutoSwitch: false,
  emptyIsPass: false,
  commanderReportedDoors: [220, 221, 222],
  independentlyVerified: false,
  repaired: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;

function validateRanking(summary: SourceRankingSummary): void {
  const rankedIds = new Set<string>();
  summary.ranked.forEach((entry: SourceRankingEntry, i: number) => {
    if (entry.rank !== i + 1) {
      throw new Error(
        `source-selection: ranking rank not sequential at ${entry.sourceId} (rank=${entry.rank}, expected=${i + 1})`,
      );
    }
    if (rankedIds.has(entry.sourceId)) {
      throw new Error(`source-selection: duplicate ranked sourceId ${entry.sourceId}`);
    }
    rankedIds.add(entry.sourceId);
  });
  for (const blocked of summary.blocked) {
    if (rankedIds.has(blocked.sourceId)) {
      throw new Error(
        `source-selection: ${blocked.sourceId} both ranked and blocked, ranking inconsistent`,
      );
    }
  }
  if (summary.enabled) {
    const expected = summary.ranked.map((r) => r.sourceId);
    const same =
      summary.selectable.length === expected.length &&
      summary.selectable.every((id, i) => id === expected[i]);
    if (!same) {
      throw new Error('source-selection: selectable does not match ranked order');
    }
  }
}

export function selectSource(
  ranking: SourceRankingSummary,
  enabled = false,
): SourceSelectionSummary {
  validateRanking(ranking);

  const base = {
    blocked: ranking.blocked,
    rankedCount: ranking.ranked.length,
    delivered: false as const,
    accepted: false as const,
    price: null,
    chainClosed: false as const,
  };

  if (!enabled || !ranking.enabled) {
    return {
      ...base,
      enabled: false,
      outcome: 'disabled-fail-closed',
      selectedSourceId: null,
      selectedRank: null,
      fallbacks: [],
      skippedDisconnected: [],
      passed: false,
    };
  }

  const skippedDisconnected: string[] = [];
  let selected: SourceRankingEntry | null = null;
  for (const entry of ranking.ranked) {
    if (entry.disconnected) {
      skippedDisconnected.push(entry.sourceId);
      continue;
    }
    selected = entry;
    break;
  }

  if (!selected) {
    return {
      ...base,
      enabled: true,
      outcome: ranking.ranked.length === 0 ? 'no-selectable-source' : 'all-ranked-disconnected',
      selectedSourceId: null,
      selectedRank: null,
      fallbacks: [],
      skippedDisconnected,
      passed: false,
    };
  }

  const fallbacks = ranking.ranked
    .filter((entry) => entry.rank > selected.rank && !entry.disconnected)
    .map((entry) => entry.sourceId);

  return {
    ...base,
    enabled: true,
    outcome:
      skippedDisconnected.length === 0
        ? 'selected-top'
        : 'selected-after-skipping-disconnected',
    selectedSourceId: selected.sourceId,
    selectedRank: selected.rank,
    fallbacks,
    skippedDisconnected,
    passed: ranking.blocked.length === 0,
  };
}

export function assertSourceSelected(
  selection: SourceSelectionSummary,
  sourceId: string,
  enabled = false,
): void {
  if (!enabled || !selection.enabled) {
    throw new Error('source-selection: fail-closed, source selection gate disabled');
  }
  const blockedEntry = selection.blocked.find((b) => b.sourceId === sourceId);
  if (blockedEntry) {
    throw new Error(
      `source-selection: ${sourceId} blocked from ranking, never selected: ${blockedEntry.blockedReasons.join(', ')}`,
    );
  }
  if (selection.selectedSourceId !== sourceId) {
    throw new Error(
      `source-selection: ${sourceId} is not the selected source (selected=${selection.selectedSourceId ?? 'none'}, outcome=${selection.outcome})`,
    );
  }
}
