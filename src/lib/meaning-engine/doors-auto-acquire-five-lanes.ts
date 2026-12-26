// 数据源自动化获取现役五路分工与分道入池口径 · 自动化获取升级第十五片
// (掌舵人2026-12-25 16:09 定:数据源设计成自动化获取,两兄弟不手工逐源操作,
//  只维护队列解析器、增强门形识别和获取能力;指挥官 16:14 原文订正:不是新起
//  炉灶,是现役农场加引擎管线升级成总线触发、会员开关、偏差验收
//  · liudi-auto-s1w32-1225)
//
// 本片只建五路分工口径模型(纯内存状态机),不真跑、不碰 D1、不推仓:
// - 现役五路(指挥官原文,不增不减),各守本分不越界:
//   ①八维采集农场 bawei-farm-debian:Debian 搜索+网页抓取,阿拉丁点火调度
//     落数据湖,定时器一天四跑推 GitHub 湖——唯一定时批量采集路。
//   ②数据湖中转池 d1-lake-pool:只中转暂存,不抓取、不作正典,落池≠入正典。
//   ③gw GitHub 槽 gw-github-slot:经总线按需调,只做 GitHub 面按需取数,
//     不承接定时批量、不直连农场。
//   ④firecrawl:按需网页抓取,只补单页/少量页,不承接定时批量扫站。
//   ⑤本地元搜索 searxng-meilisearch:SearXNG+Meilisearch 本地元搜索全文
//     索引,只做发现与索引同步,索引不是数据源正本,不冒充采集结果。
// - 分道入池:自用道进城堡待审(self-castle-review),矩阵道进私仓待审
//   过审入正典(matrix-private-review),双用双落(dual,两道都落才算落齐);
//   未过审不入正典,单落冒充双落进偏差。
// - 交接只走规定边:农场→湖中转、gw槽/firecrawl→湖中转、湖中转→本地
//   索引同步;越界交接(如索引反哺当采集、湖中转直抓)一律挡并进偏差。
// - 默认关 fail-closed(enabled 默认 false):关着时派工/入池/交接断言
//   直接抛,不因分工模型建成自动真跑;证据指针必填,重复 jobId 拒绝。
// - 真数未翻:delivered=false accepted=false price=null chainClosed=false。

/** 现役五路(指挥官原文,不增不减)。 */
export type FiveLaneId =
  | 'bawei-farm-debian'
  | 'd1-lake-pool'
  | 'gw-github-slot'
  | 'firecrawl'
  | 'searxng-meilisearch';

/** 工种:每种工只有一个本分路,派错路进偏差不硬跑。 */
export type FiveLaneJobKind =
  | 'scheduled-collect' // 定时批量采集 → 农场
  | 'lake-transit' // 湖中转暂存 → 数据湖中转池
  | 'github-on-demand' // GitHub 面按需取数 → gw GitHub 槽
  | 'web-fetch-on-demand' // 按需网页抓取 → firecrawl
  | 'local-search-index'; // 本地发现/索引同步 → SearXNG+Meilisearch

/** 分道入池:自用进城堡待审 / 矩阵进私仓待审过审入正典 / 双用双落。 */
export type FiveLanePoolLane = 'self-castle-review' | 'matrix-private-review' | 'dual';

/** 入池落点:城堡待审 / 私仓待审;正典只能由私仓过审后进入。 */
export type FiveLanePoolTarget = 'castle-review' | 'private-review' | 'canon';

export interface FiveLaneSpec {
  lane: FiveLaneId;
  /** 本分工种,唯一。 */
  jobKind: FiveLaneJobKind;
  /** 调度形态:定时 / 中转 / 按需 / 索引。 */
  mode: 'scheduled' | 'transit' | 'on-demand' | 'index';
  /** 是否采集路(真取数);中转与索引不是采集,不冒充采集结果。 */
  collects: boolean;
  /** 农场一天四跑;其余路无定时跑次恒 null,不编造。 */
  runsPerDay: number | null;
}

export const FIVE_LANE_SPECS: readonly FiveLaneSpec[] = [
  { lane: 'bawei-farm-debian', jobKind: 'scheduled-collect', mode: 'scheduled', collects: true, runsPerDay: 4 },
  { lane: 'd1-lake-pool', jobKind: 'lake-transit', mode: 'transit', collects: false, runsPerDay: null },
  { lane: 'gw-github-slot', jobKind: 'github-on-demand', mode: 'on-demand', collects: true, runsPerDay: null },
  { lane: 'firecrawl', jobKind: 'web-fetch-on-demand', mode: 'on-demand', collects: true, runsPerDay: null },
  { lane: 'searxng-meilisearch', jobKind: 'local-search-index', mode: 'index', collects: false, runsPerDay: null },
] as const;

const SPEC_BY_LANE = new Map<FiveLaneId, FiveLaneSpec>(
  FIVE_LANE_SPECS.map((s) => [s.lane, s]),
);
const LANE_BY_KIND = new Map<FiveLaneJobKind, FiveLaneId>(
  FIVE_LANE_SPECS.map((s) => [s.jobKind, s.lane]),
);

/** 规定交接边:采集路落湖中转,湖中转同步本地索引;其余边一律越界。 */
const HANDOFF_EDGES: ReadonlySet<string> = new Set([
  'bawei-farm-debian>d1-lake-pool',
  'gw-github-slot>d1-lake-pool',
  'firecrawl>d1-lake-pool',
  'd1-lake-pool>searxng-meilisearch',
]);

/** 分道入池应落点:dual 两道都落才算落齐。 */
const POOL_TARGETS: Record<FiveLanePoolLane, readonly FiveLanePoolTarget[]> = {
  'self-castle-review': ['castle-review'],
  'matrix-private-review': ['private-review'],
  dual: ['castle-review', 'private-review'],
};

export interface FiveLaneJob {
  jobId: string;
  kind: FiveLaneJobKind;
  /** 实际派往的路;与工种本分路不一致即派错路。 */
  lane: FiveLaneId;
  poolLane: FiveLanePoolLane;
  evidenceRef: string;
  dispatchedAt: string;
  /** 已落入池落点(去重);canon 只能私仓过审后记。 */
  deposited: FiveLanePoolTarget[];
  /** 私仓过审标记:未过审入正典进偏差。 */
  privateApproved: boolean;
}

export interface FiveLaneDeviation {
  jobId: string;
  kind:
    | 'wrong-lane-for-kind'
    | 'handoff-out-of-bounds'
    | 'pool-deposit-out-of-lane'
    | 'canon-before-private-approval'
    | 'dual-single-deposit';
  detail: string;
  at: string;
  resolvedAt: string | null;
}

export interface FiveLanes {
  enabled: boolean;
  jobs: Map<string, FiveLaneJob>;
  deviations: FiveLaneDeviation[];
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

export function createFiveLanes(enabled = false): FiveLanes {
  return {
    enabled,
    jobs: new Map(),
    deviations: [],
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

/** 真跑前断言:开关关直接抛,本片不提供真跑函数。 */
export function assertFiveLanesAllowed(lanes: FiveLanes): void {
  if (!lanes.enabled) {
    throw new Error('auto-acquire-five-lanes: lanes disabled (fail-closed), no run');
  }
}

/** 工种本分路:一工一路,不另设第二采集路。 */
export function laneForJobKind(kind: FiveLaneJobKind): FiveLaneId {
  const lane = LANE_BY_KIND.get(kind);
  if (!lane) throw new Error(`auto-acquire-five-lanes: unknown job kind ${kind}`);
  return lane;
}

export function specForLane(lane: FiveLaneId): FiveLaneSpec {
  const spec = SPEC_BY_LANE.get(lane);
  if (!spec) throw new Error(`auto-acquire-five-lanes: unknown lane ${lane}`);
  return spec;
}

/**
 * 派工记账:只记分工不真跑。默认关直接抛;证据必填;重复 jobId 拒绝;
 * 派错路(工种与路本分不一致)不硬跑,记偏差并返回 false,工不入账。
 */
export function dispatchFiveLaneJob(
  lanes: FiveLanes,
  input: {
    jobId: string;
    kind: FiveLaneJobKind;
    lane: FiveLaneId;
    poolLane: FiveLanePoolLane;
    evidenceRef: string;
  },
  dispatchedAt: string,
): boolean {
  assertFiveLanesAllowed(lanes);
  if (!input.jobId.trim()) throw new Error('auto-acquire-five-lanes: jobId required');
  if (!input.evidenceRef.trim()) {
    throw new Error('auto-acquire-five-lanes: evidenceRef required, no dispatch without evidence');
  }
  if (lanes.jobs.has(input.jobId)) {
    throw new Error(`auto-acquire-five-lanes: duplicate jobId ${input.jobId}`);
  }
  const home = laneForJobKind(input.kind);
  if (input.lane !== home) {
    lanes.deviations.push({
      jobId: input.jobId,
      kind: 'wrong-lane-for-kind',
      detail: `工种 ${input.kind} 本分路为 ${home},实派 ${input.lane},挡下不硬跑`,
      at: dispatchedAt,
      resolvedAt: null,
    });
    return false;
  }
  lanes.jobs.set(input.jobId, {
    ...input,
    dispatchedAt,
    deposited: [],
    privateApproved: false,
  });
  return true;
}

/**
 * 路间交接:只走规定边(采集→湖中转、湖中转→本地索引)。
 * 越界边(如索引当采集反哺、湖中转直抓、按需路互串)挡下进偏差。
 */
export function handoffFiveLane(
  lanes: FiveLanes,
  input: { jobId: string; from: FiveLaneId; to: FiveLaneId; evidenceRef: string },
  at: string,
): boolean {
  assertFiveLanesAllowed(lanes);
  if (!input.evidenceRef.trim()) {
    throw new Error('auto-acquire-five-lanes: evidenceRef required, no handoff without evidence');
  }
  if (!lanes.jobs.has(input.jobId)) {
    throw new Error(`auto-acquire-five-lanes: handoff for undispatched job ${input.jobId}`);
  }
  if (!HANDOFF_EDGES.has(`${input.from}>${input.to}`)) {
    lanes.deviations.push({
      jobId: input.jobId,
      kind: 'handoff-out-of-bounds',
      detail: `越界交接 ${input.from}→${input.to} 被挡:只许采集路落湖中转、湖中转同步本地索引`,
      at,
      resolvedAt: null,
    });
    return false;
  }
  return true;
}

/** 私仓过审标记:矩阵道过审后才许入正典;无私仓落点过审直接抛。 */
export function approveFiveLanePrivateReview(
  lanes: FiveLanes,
  jobId: string,
  evidenceRef: string,
): void {
  assertFiveLanesAllowed(lanes);
  if (!evidenceRef.trim()) {
    throw new Error('auto-acquire-five-lanes: evidenceRef required, no approval without evidence');
  }
  const job = lanes.jobs.get(jobId);
  if (!job) throw new Error(`auto-acquire-five-lanes: approval for undispatched job ${jobId}`);
  if (!job.deposited.includes('private-review')) {
    throw new Error(`auto-acquire-five-lanes: job ${jobId} not deposited in private-review, cannot approve`);
  }
  job.privateApproved = true;
}

/**
 * 分道入池记账:落点须在该道应落清单内(dual 两道都落);
 * 入正典须先私仓落点+过审,未过审进偏差不记落点;重复落同一落点幂等。
 */
export function depositFiveLanePool(
  lanes: FiveLanes,
  input: { jobId: string; target: FiveLanePoolTarget; evidenceRef: string },
  at: string,
): boolean {
  assertFiveLanesAllowed(lanes);
  if (!input.evidenceRef.trim()) {
    throw new Error('auto-acquire-five-lanes: evidenceRef required, no deposit without evidence');
  }
  const job = lanes.jobs.get(input.jobId);
  if (!job) throw new Error(`auto-acquire-five-lanes: deposit for undispatched job ${input.jobId}`);
  if (input.target === 'canon') {
    if (!job.deposited.includes('private-review') || !job.privateApproved) {
      lanes.deviations.push({
        jobId: input.jobId,
        kind: 'canon-before-private-approval',
        detail: '未私仓过审入正典被挡:矩阵道进私仓待审,过审才入正典',
        at,
        resolvedAt: null,
      });
      return false;
    }
  } else if (!POOL_TARGETS[job.poolLane].includes(input.target)) {
    lanes.deviations.push({
      jobId: input.jobId,
      kind: 'pool-deposit-out-of-lane',
      detail: `分道 ${job.poolLane} 应落 ${POOL_TARGETS[job.poolLane].join(',')},实落 ${input.target},挡下`,
      at,
      resolvedAt: null,
    });
    return false;
  }
  if (!job.deposited.includes(input.target)) job.deposited.push(input.target);
  return true;
}

/** 入池落齐判定:dual 两道都落才齐,单落不冒充双落。 */
export function isFiveLanePoolComplete(job: FiveLaneJob): boolean {
  return POOL_TARGETS[job.poolLane].every((t) => job.deposited.includes(t));
}

/** 偏差验收销账:指挥官逐项销;未销恒可见,重复销直接抛。 */
export function resolveFiveLaneDeviation(
  lanes: FiveLanes,
  index: number,
  resolvedAt: string,
): void {
  const deviation = lanes.deviations[index];
  if (!deviation) throw new Error(`auto-acquire-five-lanes: no deviation at ${index}`);
  if (deviation.resolvedAt !== null) {
    throw new Error(`auto-acquire-five-lanes: deviation ${index} already resolved`);
  }
  deviation.resolvedAt = resolvedAt;
}

export interface FiveLanesSummary {
  route: 'gw_bus';
  blocked: boolean;
  blockedReasons: string[];
  /** 每路已派工数,五路全列不藏空路。 */
  jobsByLane: Record<FiveLaneId, number>;
  totalJobs: number;
  poolCompleteJobs: number;
  /** dual 只落一道未落齐的工,逐项点名不冒充双落。 */
  dualIncompleteJobIds: string[];
  openDeviations: number;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

/**
 * 五路汇总:开关关、无工、dual 未落齐、或有未销偏差,恒 blocked 并点名;
 * 汇总不 blocked 也只是分工口径对平,不等于已真跑/送达/闭环。
 */
export function summarizeFiveLanes(lanes: FiveLanes): FiveLanesSummary {
  const jobsByLane = Object.fromEntries(
    FIVE_LANE_SPECS.map((s) => [s.lane, 0]),
  ) as Record<FiveLaneId, number>;
  let poolCompleteJobs = 0;
  const dualIncompleteJobIds: string[] = [];
  for (const job of lanes.jobs.values()) {
    jobsByLane[job.lane] += 1;
    if (isFiveLanePoolComplete(job)) poolCompleteJobs += 1;
    else if (job.poolLane === 'dual' && job.deposited.length > 0) {
      dualIncompleteJobIds.push(job.jobId);
    }
  }
  const openDeviations = lanes.deviations.filter((d) => d.resolvedAt === null).length;
  const blockedReasons: string[] = [];
  if (!lanes.enabled) blockedReasons.push('五路开关关(fail-closed)');
  if (lanes.jobs.size === 0) blockedReasons.push('尚无派工记账');
  if (dualIncompleteJobIds.length > 0) {
    blockedReasons.push(`双用双落未落齐:${dualIncompleteJobIds.join(',')}`);
  }
  if (openDeviations > 0) blockedReasons.push(`未销偏差 ${openDeviations} 项,待指挥官验收`);
  return {
    route: 'gw_bus',
    blocked: blockedReasons.length > 0,
    blockedReasons,
    jobsByLane,
    totalJobs: lanes.jobs.size,
    poolCompleteJobs,
    dualIncompleteJobIds,
    openDeviations,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export const AUTO_ACQUIRE_FIVE_LANES_SNAPSHOT = {
  upgradeRule: 'existing-farm+engine-pipeline-upgraded-to-bus-trigger+membership-switch+deviation-acceptance',
  lanes: FIVE_LANE_SPECS.map((s) => ({
    lane: s.lane, jobKind: s.jobKind, mode: s.mode, collects: s.collects, runsPerDay: s.runsPerDay,
  })),
  handoffEdges: [...HANDOFF_EDGES],
  poolLanes: {
    'self-castle-review': [...POOL_TARGETS['self-castle-review']],
    'matrix-private-review': [...POOL_TARGETS['matrix-private-review']],
    dual: [...POOL_TARGETS.dual],
  },
  canonRule: 'private-review-then-approval-then-canon-no-shortcut',
  indexRule: 'searxng-meilisearch-discovery-and-index-only-not-source-of-truth',
  transitRule: 'd1-lake-pool-transit-only-no-fetch-not-canon',
  defaultEnabled: false,
  delivered: false,
  accepted: false,
  price: null,
  chainClosed: false,
} as const;
