// 数据源自动化获取升级第二片:现役农场+引擎管线升级为总线触发+会员开关+偏差验收
// (掌舵人2026-12-25 16:09 定自动化获取设计律;指挥官 16:14 原文订正:
//  自动化获取不是新起炉灶,是把现役农场加引擎管线升级成总线触发、会员开关、
//  偏差验收 · liudi-auto-s1w19-1225)
//
// 现役口径照指挥官原文建模,不另起炉灶:
// - 大脑记账、机器干活:台账登记每源一行,先入账再点火;机器配置不进大脑
//   (machineConfigInBrain 恒 false,配置只留机器侧引用)。
// - 现役五路:八维采集农场(Debian 搜索+网页抓取,阿拉丁点火调度落数据湖)/
//   数据湖 D1 中转池/gw GitHub 槽按需调/firecrawl 按需调/
//   SearXNG+Meilisearch 本地元搜索全文索引。
// - 分道入池:自用道进城堡待审,矩阵道进私仓待审过审入正典,双用双落;
//   统一流程:采集→AI 总结要点交叉矛盾→按受众入池→同步索引,阶段不许跳。
// - 新增源三写点:D1 注册表插行、农场加维、台账入账,三写点齐才许点火;
//   农场定时器一天四跑自动推 GitHub 湖,引擎管线 CF Worker 每日跑 D1 五表。
// - 升级面:总线触发(只经 gw 总线,不直连农场)+会员开关(会员系统唯一控制面,
//   用户权限=用户 AI 权限同一开关,默认关 fail-closed)+偏差验收(指挥官只验收偏差)。
// - 本片只建模型(纯内存状态机),不真触发、不碰 D1、不推仓;
//   真数未翻:delivered=false accepted=false price=null chainClosed=false。

/** 现役五路(指挥官原文,不增不减)。 */
export type AutoAcquireLane =
  | 'bawei-farm-debian' // 八维采集农场:Debian 搜索+网页抓取,阿拉丁点火调度落湖
  | 'd1-lake-pool' // 数据湖 D1 中转池
  | 'gw-github-slot' // gw GitHub 槽按需调
  | 'firecrawl' // firecrawl 网页抓取按需调
  | 'searxng-meilisearch'; // SearXNG+Meilisearch 本地元搜索全文索引

/** 分道入池:自用进城堡待审 / 矩阵进私仓待审过审入正典 / 双用双落。 */
export type AutoAcquirePoolLane = 'self-castle-review' | 'matrix-private-review' | 'dual';

/** 新增源三写点,缺一不许点火。 */
export type AutoAcquireWritePoint = 'd1-registry-row' | 'farm-dimension' | 'ledger-entry';

/** 统一流程四阶段,顺序推进不许跳。 */
export type AutoAcquireStage =
  | 'collect'
  | 'ai-summary-cross-check'
  | 'audience-pool'
  | 'sync-index';

export type MembershipTier = 'free' | 'entry' | 'mid' | 'high';

const TIER_RANK: Record<MembershipTier, number> = { free: 0, entry: 1, mid: 2, high: 3 };

const STAGE_ORDER: readonly AutoAcquireStage[] = [
  'collect', 'ai-summary-cross-check', 'audience-pool', 'sync-index',
];

export interface AutoAcquireLedgerEntry {
  sourceId: string;
  lane: AutoAcquireLane;
  poolLane: AutoAcquirePoolLane;
  /** 台账先入账时刻;点火必须晚于入账。 */
  ledgeredAt: string;
  writePoints: Record<AutoAcquireWritePoint, boolean>;
  /** 会员开关:默认关;开闸须会员系统控制面动作,本模型只记状态。 */
  membershipSwitchOn: boolean;
  /** 触发所需最低会员档;数值口径归会员系统,本模型只记档位。 */
  requiredTier: MembershipTier;
  stage: AutoAcquireStage | null;
  ignitedAt: string | null;
  /** 机器配置不进大脑:恒 false,配置只留机器侧。 */
  machineConfigInBrain: false;
}

export interface AutoAcquireDeviation {
  sourceId: string;
  kind:
    | 'trigger-before-ledger'
    | 'write-points-incomplete'
    | 'membership-switch-off'
    | 'tier-insufficient'
    | 'bus-trigger-disabled'
    | 'stage-skip';
  detail: string;
  at: string;
  resolvedAt: string | null;
}

export interface AutoAcquireBus {
  /** 总线触发总开关:默认关 fail-closed。 */
  busTriggerEnabled: boolean;
  ledger: Map<string, AutoAcquireLedgerEntry>;
  deviations: AutoAcquireDeviation[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function createAutoAcquireBus(busTriggerEnabled = false): AutoAcquireBus {
  return {
    busTriggerEnabled,
    ledger: new Map(),
    deviations: [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/**
 * 台账入账:每源一行,先入账再点火。入账只记账,不点火、不抓取;
 * 会员开关默认关,三写点默认未齐,由机器侧逐项回填。
 */
export function ledgerAutoAcquireSource(
  bus: AutoAcquireBus,
  input: {
    sourceId: string;
    lane: AutoAcquireLane;
    poolLane: AutoAcquirePoolLane;
    requiredTier?: MembershipTier;
  },
  ledgeredAt: string,
): AutoAcquireLedgerEntry {
  if (!input.sourceId.trim()) throw new Error('auto-acquire-bus: sourceId required');
  if (bus.ledger.has(input.sourceId)) {
    throw new Error(`auto-acquire-bus: duplicate ledger source ${input.sourceId}`);
  }
  const entry: AutoAcquireLedgerEntry = {
    sourceId: input.sourceId,
    lane: input.lane,
    poolLane: input.poolLane,
    ledgeredAt,
    writePoints: { 'd1-registry-row': false, 'farm-dimension': false, 'ledger-entry': true },
    membershipSwitchOn: false,
    requiredTier: input.requiredTier ?? 'entry',
    stage: null,
    ignitedAt: null,
    machineConfigInBrain: false,
  };
  bus.ledger.set(entry.sourceId, entry);
  return entry;
}

/** 三写点回填:机器侧完成一项回填一项;未入账源回填直接抛。 */
export function markAutoAcquireWritePoint(
  bus: AutoAcquireBus,
  sourceId: string,
  point: AutoAcquireWritePoint,
): void {
  const entry = bus.ledger.get(sourceId);
  if (!entry) throw new Error(`auto-acquire-bus: write point for unledgered source ${sourceId}`);
  entry.writePoints[point] = true;
}

/** 会员开关:会员系统唯一控制面;用户与用户 AI 同一开关,不另设权限。 */
export function setAutoAcquireMembershipSwitch(
  bus: AutoAcquireBus,
  sourceId: string,
  on: boolean,
): void {
  const entry = bus.ledger.get(sourceId);
  if (!entry) throw new Error(`auto-acquire-bus: switch for unledgered source ${sourceId}`);
  entry.membershipSwitchOn = on;
}

export interface BusTriggerDecision {
  ignited: boolean;
  reasons: string[];
}

/**
 * 总线触发点火判定:只经 gw 总线触发,五闸全过才点火——
 * 总线总开关开 / 已入账 / 三写点齐 / 会员开关开 / 档位够。
 * 任一不过 fail-closed 不点火,逐项进偏差清单等验收,不硬触发。
 * requestedBy 区分用户/用户 AI 只作留痕,权限同一开关不分两套。
 */
export function triggerAutoAcquireViaBus(
  bus: AutoAcquireBus,
  input: { sourceId: string; requestedBy: 'user' | 'user-ai'; tier: MembershipTier },
  at: string,
): BusTriggerDecision {
  const reasons: string[] = [];
  const entry = bus.ledger.get(input.sourceId);
  const deviate = (kind: AutoAcquireDeviation['kind'], detail: string) => {
    reasons.push(detail);
    bus.deviations.push({ sourceId: input.sourceId, kind, detail, at, resolvedAt: null });
  };
  if (!bus.busTriggerEnabled) deviate('bus-trigger-disabled', '总线触发总开关关(fail-closed)');
  if (!entry) {
    deviate('trigger-before-ledger', '未入账先点火被挡:台账先入账再点火');
    return { ignited: false, reasons };
  }
  const missing = (Object.keys(entry.writePoints) as AutoAcquireWritePoint[])
    .filter((p) => !entry.writePoints[p]);
  if (missing.length > 0) {
    deviate('write-points-incomplete', `新增源三写点未齐:${missing.join(',')}`);
  }
  if (!entry.membershipSwitchOn) deviate('membership-switch-off', '会员开关关,总线不触发');
  if (TIER_RANK[input.tier] < TIER_RANK[entry.requiredTier]) {
    deviate('tier-insufficient', `档位不够:需 ${entry.requiredTier},实 ${input.tier}`);
  }
  if (reasons.length > 0) return { ignited: false, reasons };
  entry.ignitedAt = at;
  entry.stage = 'collect';
  return { ignited: true, reasons: [] };
}

/** 统一流程推进:采集→AI 总结交叉矛盾→按受众入池→同步索引,跳阶段进偏差。 */
export function advanceAutoAcquireStage(
  bus: AutoAcquireBus,
  sourceId: string,
  next: AutoAcquireStage,
  at: string,
): boolean {
  const entry = bus.ledger.get(sourceId);
  if (!entry || entry.stage === null) {
    bus.deviations.push({
      sourceId, kind: 'stage-skip', at, resolvedAt: null,
      detail: '未点火推进阶段被挡',
    });
    return false;
  }
  const expected = STAGE_ORDER[STAGE_ORDER.indexOf(entry.stage) + 1];
  if (next !== expected) {
    bus.deviations.push({
      sourceId, kind: 'stage-skip', at, resolvedAt: null,
      detail: `阶段跳跃被挡:${entry.stage} 后应为 ${expected ?? '完成'},实 ${next}`,
    });
    return false;
  }
  entry.stage = next;
  return true;
}

/** 偏差验收:指挥官只验收偏差清单,逐项销账;未销偏差恒可见不藏。 */
export function resolveAutoAcquireDeviation(
  bus: AutoAcquireBus,
  index: number,
  resolvedAt: string,
): void {
  const deviation = bus.deviations[index];
  if (!deviation) throw new Error(`auto-acquire-bus: no deviation at ${index}`);
  if (deviation.resolvedAt !== null) {
    throw new Error(`auto-acquire-bus: deviation ${index} already resolved`);
  }
  deviation.resolvedAt = resolvedAt;
}

export function openAutoAcquireDeviations(
  bus: AutoAcquireBus,
): readonly AutoAcquireDeviation[] {
  return bus.deviations.filter((d) => d.resolvedAt === null).map((d) => ({ ...d }));
}

export const AUTO_ACQUIRE_BUS_SNAPSHOT = {
  upgradeRule: 'existing-farm+engine-pipeline-upgraded-to-bus-trigger+membership-switch+deviation-acceptance',
  accountingRule: 'brain-ledgers-machine-works-ledger-first-then-ignite-machine-config-not-in-brain',
  lanes: [
    'bawei-farm-debian', 'd1-lake-pool', 'gw-github-slot', 'firecrawl', 'searxng-meilisearch',
  ],
  poolLanes: ['self-castle-review', 'matrix-private-review', 'dual'],
  writePoints: ['d1-registry-row', 'farm-dimension', 'ledger-entry'],
  stages: ['collect', 'ai-summary-cross-check', 'audience-pool', 'sync-index'],
  farmRunsPerDay: 4,
  farmPushTarget: 'github-lake',
  enginePipeline: 'cf-worker-daily-d1-five-tables',
  controlPlane: 'membership-system',
  route: 'gw_bus',
  defaultBusTriggerEnabled: false,
  defaultMembershipSwitchOn: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
