// 意义引擎源记录连接口径 · 真接线新功能片 (liudi-new-s2w138-1225, 2026-12-25)
//
// 管"一个源两批记录之间连接判定本身凭什么成立、判出
// 的连接对怎样处置、连完还剩多少没连上":与去重分工——
// 去重管同一批里两件是不是同一件,本片管左右两批记录
// 哪件对哪件;与抽样分工——抽样管样本怎么抽,本片管
// 抽回来的记录和另一批记录对不对得上;与插补分工——
// 插补管缺失怎么填,本片管填之前先把人对上。不拿
// 连接冒充合并许可,更不拿连上率冒充真覆盖。
// - 方法先行:method 只认 deterministic(键摘要全等)/
//   probabilistic(匹配分数),unknown 直接抛。
//   probabilistic 必须注入 matchThreshold 与
//   reviewThreshold(0<=review<match<=1),缺一判
//   insufficient-data 不垫判定——没门槛的"像同一个人"
//   是凭感觉合并。deterministic 下分数只认 0/1,
//   中间分数逐对点名 score-not-binary。
// - 分块先行:每件记录带 blockDigest(64 位),候选对
//   左右分块摘要不一致逐对点名 block-mismatch——
//   不在同一块里硬连是跨块误连。记录摘要实查不符
//   判 compromised 优先一切。
// - 判定重算对版:probabilistic 分数>=match 判 linked、
//   >=review 判 review、其余 rejected;deterministic
//   分数 1 判 linked、0 判 rejected。声称与重算不符
//   逐对点名 claim-mismatch,误连(声称连、重算不连)
//   与漏连(声称不连、重算连)分开数——误连是把两个
//   人并成一个,比漏连伤得多,不许混报。
// - 人工复核有账:重算 review 的对须 clericalRef,
//   无指针点名 unhandled-review;声称 linked 落在
//   复核带且无复核指针同样点名——擦边对不许自动
//   放行。复核结论 clericalDecision 注入时以它为准
//   对版声称,不注入只认重算。
// - 一对一约束:同一左件连上多个右件、或同一右件被
//   多个左件连上,逐件点名 many-to-one——一对多默认
//   是误连信号;config.allowManyToOne 明标才放行且
//   照样计数露出,不藏。
// - 规模如实报:候选对/连上对/复核对/拒绝/左未连/
//   右未连分开报;连上率分母为左件数,左件为零恒
//   null。连上率低于 minLinkRate(可配)判
//   link-rate-low,未注入不判定——连不上多半是键
//   口径或分块出了问题,不是逐对坏数据。
// - 未来时刻直接抛;最新判定距 now 超 staleMs(可配)
//   判 stale。候选对低于 minPairs(可配)或任一侧
//   为空判 insufficient-data。异源混入/重复 id/候选对
//   指向不存在记录/同一左右对重复申报直接抛。声明
//   候选对数/连上对数注入时逐数对版,不等点名
//   total-mismatch,未注入恒 null。
// - 默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常(重算/复核/一对一照常点名)但
//   fetchAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读连接不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数
//   未翻。220/221/222 为指挥官报数,明标未独立核验,
//   不进连接账冒充实测。

export type SourceLinkageMethod = 'deterministic' | 'probabilistic';
export type SourceLinkageDecision = 'linked' | 'review' | 'rejected';

export interface SourceLinkageRecord {
  recordId: string;
  sourceId: string;
  /** 分块摘要,候选对左右须同块。 */
  blockDigest: string;
  contentDigest: string;
  observedContentDigest?: string;
}

export interface SourceLinkagePair {
  pairId: string;
  leftId: string;
  rightId: string;
  /** 匹配分数 0..1;deterministic 只认 0/1。 */
  score: number;
  claimedDecision: SourceLinkageDecision;
  /** 复核带必填人工复核指针。 */
  clericalRef?: string;
  /** 人工复核结论;注入时以它为准对版声称。 */
  clericalDecision?: 'linked' | 'rejected';
  decidedAt: string;
  evidenceRef: string;
}

export interface SourceLinkageInput {
  sourceId: string;
  left: SourceLinkageRecord[];
  right: SourceLinkageRecord[];
  pairs: SourceLinkagePair[];
  method: SourceLinkageMethod;
  /** probabilistic 连上门槛 (0,1];未注入不判定。 */
  matchThreshold?: number;
  /** probabilistic 复核下限 [0,match);未注入不判定。 */
  reviewThreshold?: number;
  declaredPairTotal?: number;
  declaredLinkedTotal?: number;
  now: string;
}

export interface SourceLinkageConfig {
  /** 连上率下限 0..1(分母左件数),可配;未注入不判定。 */
  minLinkRate?: number;
  /** 明标放行一对多;默认挡。 */
  allowManyToOne?: boolean;
  /** 最新判定陈旧线 ms,可配;未注入不判定 stale。 */
  staleMs?: number;
  /** 最少候选对,可配;默认 1。 */
  minPairs?: number;
  enabled?: boolean;
}

export type SourceLinkageVerdict =
  | 'compromised'
  | 'insufficient-data'
  | 'block-mismatch'
  | 'claim-mismatch'
  | 'unhandled-review'
  | 'many-to-one'
  | 'score-not-binary'
  | 'link-rate-low'
  | 'total-mismatch'
  | 'stale'
  | 'clean';

export interface SourceLinkagePairFinding {
  pairId: string;
  leftId: string;
  rightId: string;
  recomputedDecision: SourceLinkageDecision;
  issues: string[];
}

export interface SourceLinkageReport {
  sourceId: string;
  method: SourceLinkageMethod;
  verdict: SourceLinkageVerdict;
  leftCount: number;
  rightCount: number;
  pairCount: number;
  linkedCount: number;
  reviewCount: number;
  rejectedCount: number;
  linkedLeftCount: number;
  linkedRightCount: number;
  unlinkedLeftCount: number;
  unlinkedRightCount: number;
  linkRate: number | null;
  falseLinkCount: number;
  missedLinkCount: number;
  manyToOneCount: number;
  findings: SourceLinkagePairFinding[];
  declaredPairTotalMatches: boolean | null;
  declaredLinkedTotalMatches: boolean | null;
  fetchAllowed: false;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/i;
const METHODS: SourceLinkageMethod[] = ['deterministic', 'probabilistic'];
const DECISIONS: SourceLinkageDecision[] = ['linked', 'review', 'rejected'];

export function assessSourceLinkage(
  input: SourceLinkageInput,
  config: SourceLinkageConfig = {},
): SourceLinkageReport {
  if (!METHODS.includes(input.method)) throw new Error(`unknown linkage method: ${input.method}`);
  if (
    input.matchThreshold !== undefined &&
    !(input.matchThreshold > 0 && input.matchThreshold <= 1)
  ) {
    throw new Error('matchThreshold must be in (0,1]');
  }
  if (
    input.reviewThreshold !== undefined &&
    !(input.reviewThreshold >= 0 && input.reviewThreshold < 1)
  ) {
    throw new Error('reviewThreshold must be in [0,1)');
  }
  if (
    input.matchThreshold !== undefined &&
    input.reviewThreshold !== undefined &&
    !(input.reviewThreshold < input.matchThreshold)
  ) {
    throw new Error('reviewThreshold must be below matchThreshold');
  }
  if (
    config.minLinkRate !== undefined &&
    !(config.minLinkRate >= 0 && config.minLinkRate <= 1)
  ) {
    throw new Error('minLinkRate must be in [0,1]');
  }
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) throw new Error('now must be a valid timestamp');

  let compromised = false;
  const indexSide = (records: SourceLinkageRecord[], side: string) => {
    const map = new Map<string, SourceLinkageRecord>();
    for (const r of records) {
      if (r.sourceId !== input.sourceId) throw new Error(`foreign source ${side} record: ${r.recordId}`);
      if (map.has(r.recordId)) throw new Error(`duplicate ${side} recordId: ${r.recordId}`);
      if (!DIGEST_RE.test(r.blockDigest) || !DIGEST_RE.test(r.contentDigest)) {
        throw new Error(`bad digest shape: ${r.recordId}`);
      }
      if (r.observedContentDigest !== undefined) {
        if (!DIGEST_RE.test(r.observedContentDigest)) throw new Error(`bad observed digest: ${r.recordId}`);
        if (r.observedContentDigest.toLowerCase() !== r.contentDigest.toLowerCase()) compromised = true;
      }
      map.set(r.recordId, r);
    }
    return map;
  };
  const leftById = indexSide(input.left, 'left');
  const rightById = indexSide(input.right, 'right');

  const seenPairs = new Set<string>();
  const seenCombos = new Set<string>();
  let latestMs = -Infinity;
  for (const p of input.pairs) {
    if (seenPairs.has(p.pairId)) throw new Error(`duplicate pairId: ${p.pairId}`);
    seenPairs.add(p.pairId);
    const combo = `${p.leftId} ${p.rightId}`;
    if (seenCombos.has(combo)) throw new Error(`duplicate candidate pair: ${p.pairId}`);
    seenCombos.add(combo);
    if (!leftById.has(p.leftId)) throw new Error(`pair points at unknown left record: ${p.pairId}`);
    if (!rightById.has(p.rightId)) throw new Error(`pair points at unknown right record: ${p.pairId}`);
    if (!(p.score >= 0 && p.score <= 1)) throw new Error(`score out of range: ${p.pairId}`);
    if (!DECISIONS.includes(p.claimedDecision)) throw new Error(`unknown claimedDecision: ${p.pairId}`);
    if (
      p.clericalDecision !== undefined &&
      p.clericalDecision !== 'linked' &&
      p.clericalDecision !== 'rejected'
    ) {
      throw new Error(`unknown clericalDecision: ${p.pairId}`);
    }
    const t = Date.parse(p.decidedAt);
    if (!Number.isFinite(t)) throw new Error(`bad decidedAt: ${p.pairId}`);
    if (t > nowMs) throw new Error(`decidedAt in future: ${p.pairId}`);
    if (t > latestMs) latestMs = t;
  }

  const thresholdsMissing =
    input.method === 'probabilistic' &&
    (input.matchThreshold === undefined || input.reviewThreshold === undefined);

  const recompute = (p: SourceLinkagePair): SourceLinkageDecision => {
    if (p.clericalDecision !== undefined) return p.clericalDecision;
    if (input.method === 'deterministic') return p.score === 1 ? 'linked' : 'rejected';
    if (thresholdsMissing) return 'review';
    if (p.score >= (input.matchThreshold as number)) return 'linked';
    if (p.score >= (input.reviewThreshold as number)) return 'review';
    return 'rejected';
  };

  let linkedCount = 0;
  let reviewCount = 0;
  let rejectedCount = 0;
  let falseLinkCount = 0;
  let missedLinkCount = 0;
  const flags = {
    blockMismatch: false,
    claimMismatch: false,
    unhandledReview: false,
    scoreNotBinary: false,
  };
  const findings: SourceLinkagePairFinding[] = [];
  const linkedLeft = new Map<string, number>();
  const linkedRight = new Map<string, number>();

  for (const p of input.pairs) {
    const issues: string[] = [];
    const left = leftById.get(p.leftId) as SourceLinkageRecord;
    const right = rightById.get(p.rightId) as SourceLinkageRecord;
    if (left.blockDigest.toLowerCase() !== right.blockDigest.toLowerCase()) {
      issues.push('block-mismatch');
      flags.blockMismatch = true;
    }
    if (input.method === 'deterministic' && p.score !== 0 && p.score !== 1) {
      issues.push('score-not-binary');
      flags.scoreNotBinary = true;
    }
    const recomputed = recompute(p);
    if (!thresholdsMissing && p.claimedDecision !== recomputed) {
      issues.push('claim-mismatch');
      flags.claimMismatch = true;
      if (p.claimedDecision === 'linked' && recomputed !== 'linked') falseLinkCount += 1;
      if (p.claimedDecision !== 'linked' && recomputed === 'linked') missedLinkCount += 1;
    }
    const inReviewBand =
      input.method === 'probabilistic' &&
      !thresholdsMissing &&
      p.score >= (input.reviewThreshold as number) &&
      p.score < (input.matchThreshold as number);
    if ((recomputed === 'review' || (inReviewBand && p.claimedDecision === 'linked')) && !p.clericalRef) {
      issues.push('unhandled-review');
      flags.unhandledReview = true;
    }
    if (recomputed === 'linked') {
      linkedCount += 1;
      linkedLeft.set(p.leftId, (linkedLeft.get(p.leftId) ?? 0) + 1);
      linkedRight.set(p.rightId, (linkedRight.get(p.rightId) ?? 0) + 1);
    } else if (recomputed === 'review') {
      reviewCount += 1;
    } else {
      rejectedCount += 1;
    }
    findings.push({
      pairId: p.pairId,
      leftId: p.leftId,
      rightId: p.rightId,
      recomputedDecision: recomputed,
      issues,
    });
  }

  let manyToOneCount = 0;
  for (const n of linkedLeft.values()) if (n > 1) manyToOneCount += n - 1;
  for (const n of linkedRight.values()) if (n > 1) manyToOneCount += n - 1;
  const manyToOne = manyToOneCount > 0 && config.allowManyToOne !== true;
  if (manyToOne) {
    for (const f of findings) {
      if (
        f.recomputedDecision === 'linked' &&
        ((linkedLeft.get(f.leftId) ?? 0) > 1 || (linkedRight.get(f.rightId) ?? 0) > 1)
      ) {
        f.issues.push('many-to-one');
      }
    }
  }

  const leftCount = input.left.length;
  const rightCount = input.right.length;
  const pairCount = input.pairs.length;
  const linkedLeftCount = linkedLeft.size;
  const linkedRightCount = linkedRight.size;
  const linkRate = leftCount === 0 ? null : linkedLeftCount / leftCount;
  const declaredPairTotalMatches =
    input.declaredPairTotal === undefined ? null : input.declaredPairTotal === pairCount;
  const declaredLinkedTotalMatches =
    input.declaredLinkedTotal === undefined ? null : input.declaredLinkedTotal === linkedCount;
  const minPairs = config.minPairs ?? 1;
  const insufficient =
    thresholdsMissing || pairCount < minPairs || leftCount === 0 || rightCount === 0;
  const linkRateLow =
    config.minLinkRate !== undefined && linkRate !== null && linkRate < config.minLinkRate;
  const stale =
    config.staleMs !== undefined && pairCount > 0 && nowMs - latestMs > config.staleMs;

  let verdict: SourceLinkageVerdict = 'clean';
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (flags.blockMismatch) verdict = 'block-mismatch';
  else if (flags.claimMismatch) verdict = 'claim-mismatch';
  else if (flags.unhandledReview) verdict = 'unhandled-review';
  else if (manyToOne) verdict = 'many-to-one';
  else if (flags.scoreNotBinary) verdict = 'score-not-binary';
  else if (linkRateLow) verdict = 'link-rate-low';
  else if (declaredPairTotalMatches === false || declaredLinkedTotalMatches === false) {
    verdict = 'total-mismatch';
  } else if (stale) verdict = 'stale';

  const enabled = config.enabled === true;
  return {
    sourceId: input.sourceId,
    method: input.method,
    verdict,
    leftCount,
    rightCount,
    pairCount,
    linkedCount,
    reviewCount,
    rejectedCount,
    linkedLeftCount,
    linkedRightCount,
    unlinkedLeftCount: leftCount - linkedLeftCount,
    unlinkedRightCount: rightCount - linkedRightCount,
    linkRate,
    falseLinkCount,
    missedLinkCount,
    manyToOneCount,
    findings,
    declaredPairTotalMatches,
    declaredLinkedTotalMatches,
    fetchAllowed: false,
    passed: enabled && verdict === 'clean',
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceLinkageClean(report: SourceLinkageReport): void {
  if (!report.passed) throw new Error(`source linkage not clean: ${report.verdict}`);
}
