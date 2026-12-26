// 意义引擎真接线缺口分诊 · 重复门/pending/批外分类与裁定路由
// (掌舵人2026-12-25 16:59令查线重复、停轮刷快照改新功能片 · liudi-new-s2w85-1225)
// 分诊只分类与路由,不删门、不改号、不真接、不送判:重复门与重登门一律
// 送指挥官裁定(合并/改号/换源/作废重登),pending 等窗口复抓,批外已接
// 只记账不动作,批外未接才登记新批。默认关 fail-closed:enabled=false 时
// 只出分诊单、任何处置动作抛错;删除动作恒禁,不因开关打开而放行。
// 快照 2026-12-25T17:00+08:00 对实盘:总览208=真链208+send-judge-only0,
// 未接0;缺口11件=重复门槽6(96/138/139/143/145/172)+pending槽1(190)
// +第十八批重登4门(thecocktaildb-search/themealdb-search/
// tvmaze-shows-search/ucsc-genomes,随第十七批已接不双计);
// 批外已接52(第一批及更早)非缺口,只记账。
// delivered=false accepted=false price=null chainClosed=false:
// 分诊≠裁定≠已送达≠验收≠闭环,真数未翻(delivered=0,chainClosed=0)。
import { DOORS_WIRING_COVERAGE_AUDIT } from './doors-wiring-coverage-audit';

export type WiringGapKind =
  | 'duplicate-door'
  | 'duplicate-registration'
  | 'pending'
  | 'in-batch-unwired'
  | 'out-of-batch-unwired'
  | 'out-of-batch-wired'
  | 'send-judge-only'
  | 'unknown';

export type WiringGapRoute =
  | 'commander-ruling-merge-renumber-or-change-source'
  | 'commander-ruling-void-duplicate-registration'
  | 'wait-window-then-refetch'
  | 'wire-in-current-batch'
  | 'register-new-batch'
  | 'ledger-only-no-action'
  | 'convert-to-true-chain'
  | 'hold-for-evidence';

export interface WiringGapInput {
  id: string;
  kind: WiringGapKind;
  doorNumber?: number;
  evidence?: string;
}

export interface WiringGapTriageItem {
  id: string;
  kind: WiringGapKind;
  doorNumber: number | null;
  route: WiringGapRoute;
  /** 谁能处置:指挥官裁定 / 六弟施工 / 无人动作只记账 / 等窗口 */
  owner: 'commander' | 'liudi' | 'none' | 'window';
  /** 分诊永不授权删门/改号 */
  deleteAllowed: false;
  renumberAllowed: false;
  /** 无证据的缺口不路由处置,先补证据 */
  evidencePresent: boolean;
}

export interface WiringGapTriageResult {
  enabled: boolean;
  verdict: 'blocked-default-off' | 'triaged' | 'empty-not-pass';
  items: WiringGapTriageItem[];
  counts: Record<WiringGapKind, number>;
  awaitingCommanderRuling: number;
  actionableByLiudi: number;
  ledgerOnly: number;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const ROUTES: Record<
  WiringGapKind,
  { route: WiringGapRoute; owner: WiringGapTriageItem['owner'] }
> = {
  'duplicate-door': {
    route: 'commander-ruling-merge-renumber-or-change-source',
    owner: 'commander',
  },
  'duplicate-registration': {
    route: 'commander-ruling-void-duplicate-registration',
    owner: 'commander',
  },
  pending: { route: 'wait-window-then-refetch', owner: 'window' },
  'in-batch-unwired': { route: 'wire-in-current-batch', owner: 'liudi' },
  'out-of-batch-unwired': { route: 'register-new-batch', owner: 'liudi' },
  'out-of-batch-wired': { route: 'ledger-only-no-action', owner: 'none' },
  'send-judge-only': { route: 'convert-to-true-chain', owner: 'liudi' },
  unknown: { route: 'hold-for-evidence', owner: 'commander' },
};

const KINDS = Object.keys(ROUTES) as WiringGapKind[];

/**
 * 缺口分诊:逐件分类并给裁定路由。默认关时仍出分诊单供看,
 * 但 verdict=blocked-default-off,处置动作由 assertTriageActionAllowed 挡。
 * 空清单不算通过(empty-not-pass):没报缺口≠没缺口。
 * 同一 id 重复上报只计一件并标 duplicate-registration 路由待裁,不双计。
 */
export function triageWiringGaps(
  gaps: WiringGapInput[],
  options: { enabled?: boolean } = {},
): WiringGapTriageResult {
  const enabled = options.enabled ?? false;
  const counts = Object.fromEntries(KINDS.map((k) => [k, 0])) as Record<
    WiringGapKind,
    number
  >;
  const seen = new Set<string>();
  const items: WiringGapTriageItem[] = [];
  for (const gap of gaps) {
    const kind: WiringGapKind = seen.has(gap.id)
      ? 'duplicate-registration'
      : KINDS.includes(gap.kind)
        ? gap.kind
        : 'unknown';
    seen.add(gap.id);
    const evidencePresent = Boolean(gap.evidence?.trim());
    // 无证据不许路由到施工:降为 hold-for-evidence 等补证据
    const routed =
      !evidencePresent && ROUTES[kind].owner === 'liudi'
        ? { route: 'hold-for-evidence' as WiringGapRoute, owner: 'commander' as const }
        : ROUTES[kind];
    counts[kind] += 1;
    items.push({
      id: gap.id,
      kind,
      doorNumber: gap.doorNumber ?? null,
      route: routed.route,
      owner: routed.owner,
      deleteAllowed: false,
      renumberAllowed: false,
      evidencePresent,
    });
  }
  return {
    enabled,
    verdict: !enabled
      ? 'blocked-default-off'
      : items.length === 0
        ? 'empty-not-pass'
        : 'triaged',
    items,
    counts,
    awaitingCommanderRuling: items.filter((i) => i.owner === 'commander').length,
    actionableByLiudi: items.filter((i) => i.owner === 'liudi').length,
    ledgerOnly: items.filter((i) => i.owner === 'none').length,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 处置动作闸:默认关恒抛;删门/改号恒抛(分诊永不授权);
 * 指挥官裁定类动作六弟不得自裁,须带裁定证据引用才放行。
 */
export function assertTriageActionAllowed(
  item: WiringGapTriageItem,
  action: 'delete' | 'renumber' | 'wire' | 'register' | 'convert' | 'void-registration',
  options: { enabled?: boolean; commanderRulingRef?: string } = {},
): void {
  if (action === 'delete' || action === 'renumber') {
    throw new Error(`分诊不授权${action === 'delete' ? '删门' : '改号'}: ${item.id}`);
  }
  if (!(options.enabled ?? false)) {
    throw new Error(`缺口分诊默认关,处置被挡: ${item.id}`);
  }
  if (item.owner === 'commander' && !options.commanderRulingRef?.trim()) {
    throw new Error(`须指挥官裁定后才处置: ${item.id} (${item.route})`);
  }
  if (item.owner === 'none' || item.owner === 'window') {
    throw new Error(`该缺口只记账/等窗口,无处置动作: ${item.id}`);
  }
}

export interface DoorsWiringGapTriage {
  kind: 'meaning-engine-doors-wiring-gap-triage';
  snapshotAt: string;
  enabled: false;
  gaps: WiringGapInput[];
  totals: {
    overviewDoors: number;
    unwired: number;
    gapItems: number;
    duplicateDoorSlots: number;
    pendingSlots: number;
    duplicateRegistrations: number;
    outOfBatchWired: number;
    awaitingCommanderRuling: number;
    actionableByLiudi: number;
    delivered: 0;
    chainClosed: 0;
  };
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const audit = DOORS_WIRING_COVERAGE_AUDIT;
const duplicateSlots = audit.excludedSlots.filter((s) => s.kind === 'duplicate');
const pendingSlots = audit.excludedSlots.filter((s) => s.kind === 'pending');

export const DOORS_WIRING_GAP_TRIAGE: DoorsWiringGapTriage = {
  kind: 'meaning-engine-doors-wiring-gap-triage',
  snapshotAt: '2026-12-25T17:00:00+08:00',
  enabled: false,
  gaps: [
    ...duplicateSlots.map((s) => ({
      id: `door-${s.doorNumber}`,
      kind: 'duplicate-door' as const,
      doorNumber: s.doorNumber,
      evidence: 'coverage-audit excludedSlots duplicate,不入批不双计',
    })),
    ...pendingSlots.map((s) => ({
      id: `door-${s.doorNumber}`,
      kind: 'pending' as const,
      doorNumber: s.doorNumber,
      evidence: 'coverage-audit excludedSlots pending,等窗口复抓',
    })),
    ...audit.duplicateDoorIds.map((id) => ({
      id,
      kind: 'duplicate-registration' as const,
      evidence: '第十八批与第十七批重复登记,随第十七批已接不双计',
    })),
  ],
  totals: {
    overviewDoors: audit.totals.wiredInOverview,
    unwired: audit.totals.unwiredTrueChain,
    gapItems: duplicateSlots.length + pendingSlots.length + audit.duplicateDoorIds.length,
    duplicateDoorSlots: duplicateSlots.length,
    pendingSlots: pendingSlots.length,
    duplicateRegistrations: audit.duplicateDoorIds.length,
    outOfBatchWired: audit.totals.wiredNotPlanned,
    awaitingCommanderRuling: duplicateSlots.length + audit.duplicateDoorIds.length,
    actionableByLiudi: 0,
    delivered: 0,
    chainClosed: 0,
  },
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
};
