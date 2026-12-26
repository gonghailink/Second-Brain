// 意义引擎源候选对口径 · 真接线新功能片 (liudi-new-s2w140-1225, 2026-12-25)
//
// 管"一个源的候选对生成凭什么成立、该生成的对有没有
// 漏、不该生成的对有没有混进来":与记录连接分工——连接
// 管候选对逐对判是不是同一件,本片管判之前那一步对子
// 生成得全不全;与去重分工——去重管重复件怎么退,本片
// 管重复判定要看的对子有没有先漏掉;与抽样分工——抽样
// 管样本怎么抽,本片管分块(blocking)把比较空间砍到
// 多少、砍错了没有。不拿候选对少冒充算得快,更不拿
// 漏对冒充无重复——漏掉的对永远判不出重复。
// - 分块先行:每件带 blockKeyDigest(64 位),同块才
//   互为候选;期望候选集 = 各块内全部无序对,逐对
//   重算对版。声称的对不在期望集内逐对点名:跨块对
//   cross-block(分块口径与生成口径打架恒挡)、
//   自对 self-pair、同一对正反重复登记 duplicate-pair
//   (对子重复计数恒挡)。期望集里没被声称的对逐数
//   点名 missed-pair——漏对是候选生成的头号事故,
//   漏了多少如实报 missedCount,不垫。
// - 规模如实报:块数/最大块/期望对数/声称对数/全部
//   可能对数分开报;候选占比 = 期望对/全部可能对,
//   单位 <2 恒 null;削减比 = 1-候选占比同口径。
//   候选占比超 maxCandidateRatio(可配)判
//   candidate-excess——分块没砍动比较空间,多半是
//   块键选错;未注入不判定。单件候选对数超
//   maxPairsPerUnit(可配)逐件点名 pair-overload,
//   未注入不判定。
// - 摘要实查:每件 blockKeyDigest/contentDigest 须
//   64 位十六进制,坏形直接抛;observedContentDigest
//   注入且不符判 compromised 优先一切。generatedAt
//   未来时刻直接抛;最新生成距 now 超 staleMs(可配)
//   判 stale。单位数低于 minUnits(可配)或空批判
//   insufficient-data。异源混入/重复 unitId/重复
//   pairId/对子指向未知单位直接抛。声明单位数/对数
//   注入时逐数对版,不等点名 total-mismatch,未注入
//   恒 null。
// - 默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常(期望集/漏对/规模照常点名)但
//   fetchAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读候选对不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数
//   未翻。220/221/222 为指挥官报数,明标未独立核验,
//   不进候选账冒充实测。

export interface SourceCandidateUnit {
  unitId: string;
  sourceId: string;
  /** 分块键摘要,同块互为候选。 */
  blockKeyDigest: string;
  contentDigest: string;
  observedContentDigest?: string;
  evidenceRef: string;
}

export interface SourceCandidatePair {
  pairId: string;
  leftId: string;
  rightId: string;
  generatedAt: string;
  evidenceRef: string;
}

export interface SourceCandidateInput {
  sourceId: string;
  units: SourceCandidateUnit[];
  pairs: SourceCandidatePair[];
  declaredUnitTotal?: number;
  declaredPairTotal?: number;
  now: string;
}

export interface SourceCandidateConfig {
  /** 候选对占全部可能对比例上限 0..1,可配;未注入不判定。 */
  maxCandidateRatio?: number;
  /** 单件候选对数上限,可配;未注入不判定。 */
  maxPairsPerUnit?: number;
  /** 最新生成陈旧线 ms,可配;未注入不判定 stale。 */
  staleMs?: number;
  /** 最少单位数,可配;默认 2。 */
  minUnits?: number;
  enabled?: boolean;
}

export type SourceCandidateVerdict =
  | 'compromised'
  | 'insufficient-data'
  | 'missed-pair'
  | 'cross-block'
  | 'duplicate-pair'
  | 'self-pair'
  | 'pair-overload'
  | 'candidate-excess'
  | 'total-mismatch'
  | 'stale'
  | 'clean';

export interface SourceCandidatePairFinding {
  pairId: string;
  inExpectedSet: boolean;
  issues: string[];
}

export interface SourceCandidateReport {
  sourceId: string;
  verdict: SourceCandidateVerdict;
  unitCount: number;
  blockCount: number;
  largestBlockSize: number;
  expectedPairCount: number;
  claimedPairCount: number;
  possiblePairCount: number;
  candidateRatio: number | null;
  reductionRatio: number | null;
  missedCount: number;
  crossBlockCount: number;
  duplicatePairCount: number;
  overloadedUnitIds: string[];
  findings: SourceCandidatePairFinding[];
  declaredUnitTotalMatches: boolean | null;
  declaredPairTotalMatches: boolean | null;
  fetchAllowed: false;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/i;

function pairKey(a: string, b: string): string {
  return a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`;
}

export function assessSourceCandidate(
  input: SourceCandidateInput,
  config: SourceCandidateConfig = {},
): SourceCandidateReport {
  if (
    config.maxCandidateRatio !== undefined &&
    !(config.maxCandidateRatio >= 0 && config.maxCandidateRatio <= 1)
  ) {
    throw new Error('maxCandidateRatio must be in [0,1]');
  }
  if (
    config.maxPairsPerUnit !== undefined &&
    !(Number.isInteger(config.maxPairsPerUnit) && config.maxPairsPerUnit >= 0)
  ) {
    throw new Error('maxPairsPerUnit must be a non-negative integer');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) throw new Error('now must be a valid timestamp');

  const byId = new Map<string, SourceCandidateUnit>();
  let compromised = false;
  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) throw new Error(`foreign source unit: ${u.unitId}`);
    if (byId.has(u.unitId)) throw new Error(`duplicate unitId: ${u.unitId}`);
    byId.set(u.unitId, u);
    if (!DIGEST_RE.test(u.blockKeyDigest) || !DIGEST_RE.test(u.contentDigest)) {
      throw new Error(`bad digest shape: ${u.unitId}`);
    }
    if (u.observedContentDigest !== undefined) {
      if (!DIGEST_RE.test(u.observedContentDigest)) throw new Error(`bad observed digest: ${u.unitId}`);
      if (u.observedContentDigest.toLowerCase() !== u.contentDigest.toLowerCase()) compromised = true;
    }
  }

  const blocks = new Map<string, string[]>();
  for (const u of input.units) {
    const key = u.blockKeyDigest.toLowerCase();
    const g = blocks.get(key) ?? [];
    g.push(u.unitId);
    blocks.set(key, g);
  }
  const expected = new Set<string>();
  let largestBlockSize = 0;
  for (const ids of blocks.values()) {
    if (ids.length > largestBlockSize) largestBlockSize = ids.length;
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) expected.add(pairKey(ids[i], ids[j]));
    }
  }

  const seenPairIds = new Set<string>();
  const claimedKeys = new Set<string>();
  const perUnit = new Map<string, number>();
  let latestMs = -Infinity;
  let crossBlockCount = 0;
  let duplicatePairCount = 0;
  const flags = { crossBlock: false, duplicatePair: false, selfPair: false };
  const findings: SourceCandidatePairFinding[] = [];

  for (const p of input.pairs) {
    if (seenPairIds.has(p.pairId)) throw new Error(`duplicate pairId: ${p.pairId}`);
    seenPairIds.add(p.pairId);
    const left = byId.get(p.leftId);
    const right = byId.get(p.rightId);
    if (!left || !right) throw new Error(`pair points at unknown unit: ${p.pairId}`);
    const t = Date.parse(p.generatedAt);
    if (!Number.isFinite(t)) throw new Error(`bad generatedAt: ${p.pairId}`);
    if (t > nowMs) throw new Error(`generatedAt in future: ${p.pairId}`);
    if (t > latestMs) latestMs = t;

    const issues: string[] = [];
    const key = pairKey(p.leftId, p.rightId);
    const inExpectedSet = expected.has(key);
    if (p.leftId === p.rightId) {
      issues.push('self-pair');
      flags.selfPair = true;
    } else if (!inExpectedSet) {
      issues.push('cross-block');
      flags.crossBlock = true;
      crossBlockCount += 1;
    }
    if (claimedKeys.has(key)) {
      issues.push('duplicate-pair');
      flags.duplicatePair = true;
      duplicatePairCount += 1;
    }
    claimedKeys.add(key);
    if (p.leftId !== p.rightId) {
      perUnit.set(p.leftId, (perUnit.get(p.leftId) ?? 0) + 1);
      perUnit.set(p.rightId, (perUnit.get(p.rightId) ?? 0) + 1);
    }
    findings.push({ pairId: p.pairId, inExpectedSet, issues });
  }

  let missedCount = 0;
  for (const key of expected) if (!claimedKeys.has(key)) missedCount += 1;

  const unitCount = input.units.length;
  const possiblePairCount = unitCount < 2 ? 0 : (unitCount * (unitCount - 1)) / 2;
  const candidateRatio = possiblePairCount === 0 ? null : expected.size / possiblePairCount;
  const reductionRatio = candidateRatio === null ? null : 1 - candidateRatio;
  const overloadedUnitIds =
    config.maxPairsPerUnit === undefined
      ? []
      : [...perUnit.entries()].filter(([, n]) => n > config.maxPairsPerUnit!).map(([id]) => id).sort();
  const declaredUnitTotalMatches =
    input.declaredUnitTotal === undefined ? null : input.declaredUnitTotal === unitCount;
  const declaredPairTotalMatches =
    input.declaredPairTotal === undefined ? null : input.declaredPairTotal === input.pairs.length;
  const minUnits = config.minUnits ?? 2;
  const insufficient = unitCount < minUnits;
  const excess =
    config.maxCandidateRatio !== undefined &&
    candidateRatio !== null &&
    candidateRatio > config.maxCandidateRatio;
  const stale =
    config.staleMs !== undefined && input.pairs.length > 0 && nowMs - latestMs > config.staleMs;

  let verdict: SourceCandidateVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (missedCount > 0) verdict = 'missed-pair';
  else if (flags.crossBlock) verdict = 'cross-block';
  else if (flags.duplicatePair) verdict = 'duplicate-pair';
  else if (flags.selfPair) verdict = 'self-pair';
  else if (overloadedUnitIds.length > 0) verdict = 'pair-overload';
  else if (excess) verdict = 'candidate-excess';
  else if (declaredUnitTotalMatches === false || declaredPairTotalMatches === false) {
    verdict = 'total-mismatch';
  } else if (stale) verdict = 'stale';

  const enabled = config.enabled === true;
  return {
    sourceId: input.sourceId,
    verdict,
    unitCount,
    blockCount: blocks.size,
    largestBlockSize,
    expectedPairCount: expected.size,
    claimedPairCount: input.pairs.length,
    possiblePairCount,
    candidateRatio,
    reductionRatio,
    missedCount,
    crossBlockCount,
    duplicatePairCount,
    overloadedUnitIds,
    findings,
    declaredUnitTotalMatches,
    declaredPairTotalMatches,
    fetchAllowed: false,
    passed: enabled && verdict === 'clean',
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceCandidateClean(report: SourceCandidateReport): void {
  if (!report.passed) throw new Error(`source candidate not clean: ${report.verdict}`);
}
