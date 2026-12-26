// 意义引擎源分块口径 · 真接线新功能片 (liudi-new-s2w139-1225, 2026-12-25)
//
// 管"一个源的记录分块(blocking)判定本身凭什么成立":
// 分块是记录连接/去重前把候选比较限制在块内——块切太
// 大比较量爆炸、切太碎真匹配被切到不同块永远比不到。
// 与去重分工——去重管两件是不是同一件,本片管哪些件
// 有资格被拿来比;与连接分工——连接管逐对判同异,本片
// 管候选对的生成范围;与分层分工——分层管抽样代表性,
// 本片管比较空间的划分。不拿分块冒充已连接/已去重。
// - 方法先行:method 只认 exact-key(分块键全等同块)/
//   phonetic(发音键)/ngram(n 元组键)/sorted-neighborhood
//   (排序邻域窗),unknown 直接抛。ngram 须注入 ngramSize、
//   sorted-neighborhood 须注入 windowSize,未注入判
//   insufficient-data 不垫判定——没参数的分块不可复现。
// - 同键不许切散:同一 blockKeyDigest 的记录必须落在同一
//   blockId,切到多块逐件点名 split-key——同键切散等于
//   真候选对被人为切断,恒挡。exact-key 下不同键落同块
//   逐件点名 merged-keys(键没起分块作用);其余方法允许
//   异键同块(那正是近似分块的本意),不点名。
// - 块大小有界:单块件数超 maxBlockSize(可配)逐块点名
//   oversized-block;未注入不判定。最大块如实点名
//   largestBlockId,空批恒 null。未分块(blockId 空)逐件
//   点名 unassigned——没进任何块的记录永远不会被比较。
// - 比较量如实报:块内候选对 = Σ n(n-1)/2,全对 =
//   N(N-1)/2,削减率 = 1 - 候选对/全对,分母零恒 null。
//   候选对占比超 maxComparisonRatio(可配)判
//   comparison-excess——分了块还几乎全比,分块没起作用;
//   单件块占比超 maxSingletonRatio(可配)判
//   singleton-excess——块切太碎,多半真匹配被切散;
//   门槛未注入不判定。
// - 声称对版:claimedBlockSize 注入时与重算块大小逐件
//   对版,不等点名 claim-mismatch。声明单位数/块数注入
//   时逐数对版,不等点名 total-mismatch,未注入恒 null。
// - 摘要实查:blockKeyDigest/contentDigest 须 64 位十六
//   进制,坏形直接抛;observedContentDigest 不符判
//   compromised 优先一切。blockedAt 未来时刻直接抛;
//   最新分块距 now 超 staleMs(可配)判 stale。单位数
//   低于 minUnits(可配)或空批判 insufficient-data。
//   异源混入/重复 unitId 直接抛——一件记录只许进一块,
//   重复登记冒充分块覆盖恒挡。
// - 默认关 fail-closed:enabled 默认 false,关着只读判读
//   照常(切散/超大/比较量照常点名)但 fetchAllowed 恒
//   false、passed 恒 false、断言恒抛。
// - 本片只判读分块不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数
//   未翻。220/221/222 为指挥官报数,明标未独立核验,
//   不进分块账冒充实测。

export type SourceBlockingMethod = 'exact-key' | 'phonetic' | 'ngram' | 'sorted-neighborhood';

export interface SourceBlockingUnit {
  unitId: string;
  sourceId: string;
  /** 分块键摘要,同键必须同块。 */
  blockKeyDigest: string;
  contentDigest: string;
  observedContentDigest?: string;
  /** 落入的块;空串 = 未分块。 */
  blockId: string;
  /** 声称所在块大小;注入时与重算对版。 */
  claimedBlockSize?: number;
  blockedAt: string;
  evidenceRef: string;
}

export interface SourceBlockingInput {
  sourceId: string;
  units: SourceBlockingUnit[];
  method: SourceBlockingMethod;
  /** ngram 方法必填 n 元长度;未注入不判定。 */
  ngramSize?: number;
  /** sorted-neighborhood 方法必填邻域窗宽;未注入不判定。 */
  windowSize?: number;
  declaredUnitTotal?: number;
  declaredBlockTotal?: number;
  now: string;
}

export interface SourceBlockingConfig {
  /** 单块件数上限,可配;未注入不判定。 */
  maxBlockSize?: number;
  /** 候选对占全对比例上限 0..1,可配;未注入不判定。 */
  maxComparisonRatio?: number;
  /** 单件块占块数比例上限 0..1,可配;未注入不判定。 */
  maxSingletonRatio?: number;
  /** 最新分块陈旧线 ms,可配;未注入不判定 stale。 */
  staleMs?: number;
  /** 最少单位数,可配;默认 2。 */
  minUnits?: number;
  enabled?: boolean;
}

export type SourceBlockingVerdict =
  | 'compromised'
  | 'insufficient-data'
  | 'unassigned'
  | 'split-key'
  | 'merged-keys'
  | 'oversized-block'
  | 'claim-mismatch'
  | 'comparison-excess'
  | 'singleton-excess'
  | 'total-mismatch'
  | 'stale'
  | 'clean';

export interface SourceBlockingUnitFinding {
  unitId: string;
  blockId: string;
  blockSize: number;
  issues: string[];
}

export interface SourceBlockingReport {
  sourceId: string;
  method: SourceBlockingMethod;
  verdict: SourceBlockingVerdict;
  unitCount: number;
  blockCount: number;
  singletonBlockCount: number;
  singletonRatio: number | null;
  largestBlockId: string | null;
  largestBlockSize: number;
  candidatePairs: number;
  allPairs: number;
  comparisonRatio: number | null;
  reductionRatio: number | null;
  unassignedCount: number;
  findings: SourceBlockingUnitFinding[];
  declaredUnitTotalMatches: boolean | null;
  declaredBlockTotalMatches: boolean | null;
  fetchAllowed: false;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/i;
const METHODS: SourceBlockingMethod[] = ['exact-key', 'phonetic', 'ngram', 'sorted-neighborhood'];

export function assessSourceBlocking(
  input: SourceBlockingInput,
  config: SourceBlockingConfig = {},
): SourceBlockingReport {
  if (!METHODS.includes(input.method)) throw new Error(`unknown blocking method: ${input.method}`);
  if (input.ngramSize !== undefined && !(Number.isInteger(input.ngramSize) && input.ngramSize >= 1)) {
    throw new Error('ngramSize must be a positive integer');
  }
  if (input.windowSize !== undefined && !(Number.isInteger(input.windowSize) && input.windowSize >= 1)) {
    throw new Error('windowSize must be a positive integer');
  }
  for (const [name, v] of [
    ['maxComparisonRatio', config.maxComparisonRatio],
    ['maxSingletonRatio', config.maxSingletonRatio],
  ] as const) {
    if (v !== undefined && !(v >= 0 && v <= 1)) throw new Error(`${name} must be in [0,1]`);
  }
  if (config.maxBlockSize !== undefined && !(Number.isInteger(config.maxBlockSize) && config.maxBlockSize >= 1)) {
    throw new Error('maxBlockSize must be a positive integer');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) throw new Error('now must be a valid timestamp');
  const seen = new Set<string>();
  let compromised = false;
  let latestMs = -Infinity;
  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) throw new Error(`foreign source unit: ${u.unitId}`);
    if (seen.has(u.unitId)) throw new Error(`duplicate unitId: ${u.unitId}`);
    seen.add(u.unitId);
    if (!DIGEST_RE.test(u.blockKeyDigest) || !DIGEST_RE.test(u.contentDigest)) {
      throw new Error(`bad digest shape: ${u.unitId}`);
    }
    if (u.observedContentDigest !== undefined) {
      if (!DIGEST_RE.test(u.observedContentDigest)) throw new Error(`bad observed digest: ${u.unitId}`);
      if (u.observedContentDigest.toLowerCase() !== u.contentDigest.toLowerCase()) compromised = true;
    }
    const t = Date.parse(u.blockedAt);
    if (!Number.isFinite(t)) throw new Error(`bad blockedAt: ${u.unitId}`);
    if (t > nowMs) throw new Error(`blockedAt in future: ${u.unitId}`);
    if (t > latestMs) latestMs = t;
  }

  const assigned = input.units.filter((u) => u.blockId !== '');
  const blocks = new Map<string, SourceBlockingUnit[]>();
  for (const u of assigned) {
    const b = blocks.get(u.blockId) ?? [];
    b.push(u);
    blocks.set(u.blockId, b);
  }
  const keyToBlocks = new Map<string, Set<string>>();
  for (const u of assigned) {
    const key = u.blockKeyDigest.toLowerCase();
    const s = keyToBlocks.get(key) ?? new Set<string>();
    s.add(u.blockId);
    keyToBlocks.set(key, s);
  }

  const flags = { unassigned: false, splitKey: false, mergedKeys: false, oversized: false, claimMismatch: false };
  let singletonBlockCount = 0;
  let largestBlockId: string | null = null;
  let largestBlockSize = 0;
  let candidatePairs = 0;
  for (const [blockId, group] of blocks) {
    if (group.length === 1) singletonBlockCount += 1;
    candidatePairs += (group.length * (group.length - 1)) / 2;
    if (group.length > largestBlockSize) {
      largestBlockSize = group.length;
      largestBlockId = blockId;
    }
  }

  const findings: SourceBlockingUnitFinding[] = input.units.map((u) => {
    const issues: string[] = [];
    const group = u.blockId === '' ? [] : (blocks.get(u.blockId) ?? []);
    if (u.blockId === '') {
      issues.push('unassigned');
      flags.unassigned = true;
    } else {
      if ((keyToBlocks.get(u.blockKeyDigest.toLowerCase())?.size ?? 0) > 1) {
        issues.push('split-key');
        flags.splitKey = true;
      }
      if (
        input.method === 'exact-key' &&
        group.some((g) => g.blockKeyDigest.toLowerCase() !== u.blockKeyDigest.toLowerCase())
      ) {
        issues.push('merged-keys');
        flags.mergedKeys = true;
      }
      if (config.maxBlockSize !== undefined && group.length > config.maxBlockSize) {
        issues.push('oversized-block');
        flags.oversized = true;
      }
    }
    if (u.claimedBlockSize !== undefined && u.claimedBlockSize !== group.length) {
      issues.push('claim-mismatch');
      flags.claimMismatch = true;
    }
    return { unitId: u.unitId, blockId: u.blockId, blockSize: group.length, issues };
  });

  const unitCount = input.units.length;
  const blockCount = blocks.size;
  const allPairs = (unitCount * (unitCount - 1)) / 2;
  const comparisonRatio = allPairs === 0 ? null : candidatePairs / allPairs;
  const singletonRatio = blockCount === 0 ? null : singletonBlockCount / blockCount;
  const declaredUnitTotalMatches =
    input.declaredUnitTotal === undefined ? null : input.declaredUnitTotal === unitCount;
  const declaredBlockTotalMatches =
    input.declaredBlockTotal === undefined ? null : input.declaredBlockTotal === blockCount;
  const minUnits = config.minUnits ?? 2;
  const insufficient =
    unitCount < minUnits ||
    (input.method === 'ngram' && input.ngramSize === undefined) ||
    (input.method === 'sorted-neighborhood' && input.windowSize === undefined);
  const comparisonExcess =
    config.maxComparisonRatio !== undefined &&
    comparisonRatio !== null &&
    comparisonRatio > config.maxComparisonRatio;
  const singletonExcess =
    config.maxSingletonRatio !== undefined &&
    singletonRatio !== null &&
    singletonRatio > config.maxSingletonRatio;
  const stale = config.staleMs !== undefined && unitCount > 0 && nowMs - latestMs > config.staleMs;

  let verdict: SourceBlockingVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (flags.unassigned) verdict = 'unassigned';
  else if (flags.splitKey) verdict = 'split-key';
  else if (flags.mergedKeys) verdict = 'merged-keys';
  else if (flags.oversized) verdict = 'oversized-block';
  else if (flags.claimMismatch) verdict = 'claim-mismatch';
  else if (comparisonExcess) verdict = 'comparison-excess';
  else if (singletonExcess) verdict = 'singleton-excess';
  else if (declaredUnitTotalMatches === false || declaredBlockTotalMatches === false) verdict = 'total-mismatch';
  else if (stale) verdict = 'stale';

  const enabled = config.enabled === true;
  return {
    sourceId: input.sourceId,
    method: input.method,
    verdict,
    unitCount,
    blockCount,
    singletonBlockCount,
    singletonRatio,
    largestBlockId,
    largestBlockSize,
    candidatePairs,
    allPairs,
    comparisonRatio,
    reductionRatio: comparisonRatio === null ? null : 1 - comparisonRatio,
    unassignedCount: unitCount - assigned.length,
    findings,
    declaredUnitTotalMatches,
    declaredBlockTotalMatches,
    fetchAllowed: false,
    passed: enabled && verdict === 'clean',
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceBlockingClean(report: SourceBlockingReport): void {
  if (!report.passed) throw new Error(`source blocking not clean: ${report.verdict}`);
}
