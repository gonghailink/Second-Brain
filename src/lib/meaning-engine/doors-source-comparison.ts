// 意义引擎源比较口径 · 真接线新功能片 (liudi-new-s2w141-1225, 2026-12-25)
//
// 管"两个源对同一批键的数值比较凭什么成立、比出分歧
// 怎样处置、谁在系统性偏":与连接分工——连接管两边记录
// 是不是同一件,本片管配上对的数值比得对不对;与去重
// 分工——去重管一件是不是重复,本片管两源同键差多少;
// 与排序分工——排序管源与源谁靠前,本片管逐键差与偏。
// 不拿"两源一致"冒充真值(可能同错),更不拿平均掉分歧
// 冒充对平。
// - 配对先行:每对 keyId 唯一,sourceA 与 sourceB 必须
//   是两个不同源,自比直接抛——自己跟自己比永远一致,
//   不算比较。valueA/valueB 任一为 null 即未配上,
//   声称关系必须明标 unmatched,拿缺一边冒充一致恒挡。
// - 容差必须注入:absoluteTolerance 与 relativeTolerance
//   至少注入其一,都没注入判 insufficient-data 不垫
//   判定——没容差的"一致"是凭感觉。容差须 >=0。
//   允许差 = max(绝对容差, 相对容差×max(|A|,|B|)),
//   未注入项按 0 计;|A-B| <= 允许差判 agree,否则按
//   大小判 a-higher/b-higher。
// - 逐对重算对版:声称关系与重算不符逐对点名
//   claim-mismatch(漏报分歧/误报分歧分开数)。
// - 处置有账:disposition 只认 kept/flagged/excluded。
//   重算分歧对 kept 且无 investigateRef 逐对点名
//   unhandled-disagreement——比出分歧装没看见恒挡;
//   excluded 须带 exclusionRef 留痕,无指针直接抛;
//   一致对被 excluded 逐对点名 excluded-agreeing
//   (拿分歧名义排除一致件恒挡)。
// - 偏与散如实报:平均带符号差(A-B)、平均相对差
//   (分母 (A+B)/2,为零该对不计并点名数)、分歧中
//   A 偏高占比、Pearson 相关(任一侧标准差为零恒
//   null 明标不垫)、最大绝对差对点名。|平均相对差|
//   超 maxBias(可配)判 systematic-bias——一边系统性
//   偏高不是随机噪声;分歧占比超 maxDisagreementRatio
//   (可配)判 disagreement-excess;未配上占比超
//   maxUnmatchedRatio(可配)判 unmatched-excess;
//   相关低于 minCorrelation(可配)判 weak-correlation。
//   门槛未注入一律不判定,不垫结论。
// - 摘要实查:每对 digest 须 64 位十六进制,坏形直接
//   抛;observedDigest 注入且不符判 compromised 优先
//   一切。comparedAt 未来时刻直接抛;最新比较距 now
//   超 staleMs(可配)判 stale。对数低于 minPairs
//   (可配)或空批判 insufficient-data。重复 keyId/
//   非有限数/未知关系未知处置直接抛。声明对数/分歧数
//   注入时逐数对版,不等点名 total-mismatch,未注入
//   恒 null。
// - 默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常(重算/处置/偏差照常点名)但
//   fetchAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读比较不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数
//   未翻。220/221/222 为指挥官报数,明标未独立核验,
//   不进比较账冒充实测。

export type SourceComparisonRelation = 'agree' | 'a-higher' | 'b-higher' | 'unmatched';
export type SourceComparisonDisposition = 'kept' | 'flagged' | 'excluded';

export interface SourceComparisonPair {
  keyId: string;
  /** A 源数值;null = A 侧缺该键。 */
  valueA: number | null;
  /** B 源数值;null = B 侧缺该键。 */
  valueB: number | null;
  /** 声称关系;与重算对版。 */
  claimedRelation: SourceComparisonRelation;
  disposition: SourceComparisonDisposition;
  /** excluded 必填留痕指针。 */
  exclusionRef?: string;
  /** 分歧 kept 时必填调查指针。 */
  investigateRef?: string;
  digest: string;
  observedDigest?: string;
  comparedAt: string;
  evidenceRef: string;
}

export interface SourceComparisonInput {
  sourceAId: string;
  sourceBId: string;
  pairs: SourceComparisonPair[];
  /** 绝对容差;与相对容差至少注入其一。 */
  absoluteTolerance?: number;
  /** 相对容差 0..1;与绝对容差至少注入其一。 */
  relativeTolerance?: number;
  declaredPairTotal?: number;
  declaredDisagreementTotal?: number;
  now: string;
}

export interface SourceComparisonConfig {
  /** |平均相对差| 上限 >=0,可配;未注入不判定。 */
  maxBias?: number;
  /** 分歧占比上限 0..1,可配;未注入不判定。 */
  maxDisagreementRatio?: number;
  /** 未配上占比上限 0..1,可配;未注入不判定。 */
  maxUnmatchedRatio?: number;
  /** Pearson 相关下限 -1..1,可配;未注入不判定。 */
  minCorrelation?: number;
  /** 最新比较陈旧线 ms,可配;未注入不判定 stale。 */
  staleMs?: number;
  /** 最少对数,可配;默认 4。 */
  minPairs?: number;
  enabled?: boolean;
}

export type SourceComparisonVerdict =
  | 'compromised'
  | 'insufficient-data'
  | 'claim-mismatch'
  | 'unhandled-disagreement'
  | 'excluded-agreeing'
  | 'systematic-bias'
  | 'disagreement-excess'
  | 'unmatched-excess'
  | 'weak-correlation'
  | 'total-mismatch'
  | 'stale'
  | 'clean';

export interface SourceComparisonPairFinding {
  keyId: string;
  diff: number | null;
  recomputedRelation: SourceComparisonRelation | null;
  issues: string[];
}

export interface SourceComparisonReport {
  sourceAId: string;
  sourceBId: string;
  verdict: SourceComparisonVerdict;
  pairCount: number;
  matchedCount: number;
  unmatchedCount: number;
  unmatchedRatio: number | null;
  agreeCount: number | null;
  disagreementCount: number | null;
  disagreementRatio: number | null;
  aHigherCount: number;
  bHigherCount: number;
  missedDisagreementCount: number;
  falseDisagreementCount: number;
  excludedCount: number;
  meanSignedDiff: number | null;
  meanRelativeDiff: number | null;
  relativeDiffSkippedCount: number;
  correlation: number | null;
  topDiffKeyId: string | null;
  findings: SourceComparisonPairFinding[];
  declaredPairTotalMatches: boolean | null;
  declaredDisagreementTotalMatches: boolean | null;
  fetchAllowed: false;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/i;
const RELATIONS: SourceComparisonRelation[] = ['agree', 'a-higher', 'b-higher', 'unmatched'];
const DISPOSITIONS: SourceComparisonDisposition[] = ['kept', 'flagged', 'excluded'];

export function assessSourceComparison(
  input: SourceComparisonInput,
  config: SourceComparisonConfig = {},
): SourceComparisonReport {
  if (input.sourceAId === input.sourceBId) throw new Error('source comparison requires two distinct sources');
  if (input.absoluteTolerance !== undefined && !(input.absoluteTolerance >= 0))
    throw new Error('absoluteTolerance must be >= 0');
  if (input.relativeTolerance !== undefined && (input.relativeTolerance < 0 || input.relativeTolerance > 1))
    throw new Error('relativeTolerance must be in 0..1');
  if (config.maxBias !== undefined && config.maxBias < 0) throw new Error('maxBias must be >= 0');
  if (config.maxDisagreementRatio !== undefined && (config.maxDisagreementRatio < 0 || config.maxDisagreementRatio > 1))
    throw new Error('maxDisagreementRatio must be in 0..1');
  if (config.maxUnmatchedRatio !== undefined && (config.maxUnmatchedRatio < 0 || config.maxUnmatchedRatio > 1))
    throw new Error('maxUnmatchedRatio must be in 0..1');
  if (config.minCorrelation !== undefined && (config.minCorrelation < -1 || config.minCorrelation > 1))
    throw new Error('minCorrelation must be in -1..1');
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) throw new Error('now must be a valid timestamp');
  const minPairs = config.minPairs ?? 4;

  const seen = new Set<string>();
  let compromised = false;
  let latestMs = -Infinity;
  for (const p of input.pairs) {
    if (seen.has(p.keyId)) throw new Error(`duplicate keyId: ${p.keyId}`);
    seen.add(p.keyId);
    if (p.valueA !== null && !Number.isFinite(p.valueA)) throw new Error(`non-finite valueA: ${p.keyId}`);
    if (p.valueB !== null && !Number.isFinite(p.valueB)) throw new Error(`non-finite valueB: ${p.keyId}`);
    if (!RELATIONS.includes(p.claimedRelation)) throw new Error(`unknown relation: ${p.keyId}`);
    if (!DISPOSITIONS.includes(p.disposition)) throw new Error(`unknown disposition: ${p.keyId}`);
    if (p.disposition === 'excluded' && !p.exclusionRef) throw new Error(`excluded without exclusionRef: ${p.keyId}`);
    if (!DIGEST_RE.test(p.digest)) throw new Error(`bad digest: ${p.keyId}`);
    if (p.observedDigest !== undefined && p.observedDigest.toLowerCase() !== p.digest.toLowerCase())
      compromised = true;
    const t = Date.parse(p.comparedAt);
    if (!Number.isFinite(t)) throw new Error(`bad comparedAt: ${p.keyId}`);
    if (t > nowMs) throw new Error(`future comparedAt: ${p.keyId}`);
    if (t > latestMs) latestMs = t;
  }

  const n = input.pairs.length;
  const hasTolerance = input.absoluteTolerance !== undefined || input.relativeTolerance !== undefined;
  const insufficient = n < minPairs || !hasTolerance;

  const matched = input.pairs.filter((p) => p.valueA !== null && p.valueB !== null);
  const unmatchedCount = n - matched.length;
  const unmatchedRatio = n ? unmatchedCount / n : null;

  let missedDisagreement = 0;
  let falseDisagreement = 0;
  let unhandled = 0;
  let excludedAgreeing = 0;
  let aHigher = 0;
  let bHigher = 0;
  let agreeCount: number | null = null;
  let disagreementCount: number | null = null;
  let topDiffKeyId: string | null = null;
  let topAbsDiff = -Infinity;

  const findings: SourceComparisonPairFinding[] = input.pairs.map((p) => {
    const issues: string[] = [];
    let diff: number | null = null;
    let recomputed: SourceComparisonRelation | null = null;
    if (p.valueA === null || p.valueB === null) {
      recomputed = 'unmatched';
      if (p.claimedRelation !== 'unmatched') {
        falseDisagreement++;
        issues.push('unmatched-claimed-matched');
      }
    } else {
      diff = p.valueA - p.valueB;
      if (Math.abs(diff) > topAbsDiff) { topAbsDiff = Math.abs(diff); topDiffKeyId = p.keyId; }
      if (!insufficient) {
        const allowed = Math.max(
          input.absoluteTolerance ?? 0,
          (input.relativeTolerance ?? 0) * Math.max(Math.abs(p.valueA), Math.abs(p.valueB)),
        );
        recomputed = Math.abs(diff) <= allowed ? 'agree' : diff > 0 ? 'a-higher' : 'b-higher';
        if (recomputed === 'a-higher') aHigher++;
        if (recomputed === 'b-higher') bHigher++;
        if (recomputed !== 'agree' && p.claimedRelation === 'agree') {
          missedDisagreement++;
          issues.push('missed-disagreement');
        } else if (recomputed === 'agree' && p.claimedRelation !== 'agree') {
          falseDisagreement++;
          issues.push('false-disagreement');
        } else if (recomputed !== p.claimedRelation) {
          falseDisagreement++;
          issues.push('relation-mismatch');
        }
        if (recomputed !== 'agree' && p.disposition === 'kept' && !p.investigateRef) {
          unhandled++;
          issues.push('unhandled-disagreement');
        }
        if (recomputed === 'agree' && p.disposition === 'excluded') {
          excludedAgreeing++;
          issues.push('excluded-agreeing');
        }
      }
    }
    return { keyId: p.keyId, diff, recomputedRelation: recomputed, issues };
  });

  if (!insufficient) {
    disagreementCount = aHigher + bHigher;
    agreeCount = matched.length - disagreementCount;
  }
  const disagreementRatio = disagreementCount !== null && matched.length
    ? disagreementCount / matched.length : null;

  const meanSignedDiff = matched.length
    ? matched.reduce((s, p) => s + ((p.valueA as number) - (p.valueB as number)), 0) / matched.length
    : null;
  let relativeDiffSkippedCount = 0;
  const relativeDiffs: number[] = [];
  for (const p of matched) {
    const a = p.valueA as number;
    const b = p.valueB as number;
    const denom = (a + b) / 2;
    if (denom === 0) relativeDiffSkippedCount++;
    else relativeDiffs.push((a - b) / denom);
  }
  const meanRelativeDiff = relativeDiffs.length
    ? relativeDiffs.reduce((s, v) => s + v, 0) / relativeDiffs.length : null;

  let correlation: number | null = null;
  if (matched.length >= 2) {
    const meanA = matched.reduce((s, p) => s + (p.valueA as number), 0) / matched.length;
    const meanB = matched.reduce((s, p) => s + (p.valueB as number), 0) / matched.length;
    let cov = 0;
    let varA = 0;
    let varB = 0;
    for (const p of matched) {
      const da = (p.valueA as number) - meanA;
      const db = (p.valueB as number) - meanB;
      cov += da * db;
      varA += da * da;
      varB += db * db;
    }
    correlation = varA === 0 || varB === 0 ? null : cov / Math.sqrt(varA * varB);
  }

  const declaredPairTotalMatches = input.declaredPairTotal === undefined ? null : input.declaredPairTotal === n;
  const declaredDisagreementTotalMatches =
    input.declaredDisagreementTotal === undefined || disagreementCount === null
      ? null : input.declaredDisagreementTotal === disagreementCount;

  let verdict: SourceComparisonVerdict;
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (missedDisagreement + falseDisagreement > 0) verdict = 'claim-mismatch';
  else if (unhandled > 0) verdict = 'unhandled-disagreement';
  else if (excludedAgreeing > 0) verdict = 'excluded-agreeing';
  else if (config.maxBias !== undefined && meanRelativeDiff !== null && Math.abs(meanRelativeDiff) > config.maxBias)
    verdict = 'systematic-bias';
  else if (config.maxDisagreementRatio !== undefined && disagreementRatio !== null
    && disagreementRatio > config.maxDisagreementRatio)
    verdict = 'disagreement-excess';
  else if (config.maxUnmatchedRatio !== undefined && unmatchedRatio !== null
    && unmatchedRatio > config.maxUnmatchedRatio)
    verdict = 'unmatched-excess';
  else if (config.minCorrelation !== undefined && correlation !== null && correlation < config.minCorrelation)
    verdict = 'weak-correlation';
  else if (declaredPairTotalMatches === false || declaredDisagreementTotalMatches === false)
    verdict = 'total-mismatch';
  else if (config.staleMs !== undefined && n && nowMs - latestMs > config.staleMs) verdict = 'stale';
  else verdict = 'clean';

  const enabled = config.enabled === true;
  return {
    sourceAId: input.sourceAId,
    sourceBId: input.sourceBId,
    verdict,
    pairCount: n,
    matchedCount: matched.length,
    unmatchedCount,
    unmatchedRatio,
    agreeCount,
    disagreementCount,
    disagreementRatio,
    aHigherCount: aHigher,
    bHigherCount: bHigher,
    missedDisagreementCount: missedDisagreement,
    falseDisagreementCount: falseDisagreement,
    excludedCount: input.pairs.filter((p) => p.disposition === 'excluded').length,
    meanSignedDiff,
    meanRelativeDiff,
    relativeDiffSkippedCount,
    correlation,
    topDiffKeyId,
    findings,
    declaredPairTotalMatches,
    declaredDisagreementTotalMatches,
    fetchAllowed: false,
    passed: enabled && verdict === 'clean',
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceComparisonClean(
  report: SourceComparisonReport,
  config: SourceComparisonConfig = {},
): void {
  if (config.enabled !== true) throw new Error('source comparison gate is disabled (default off)');
  if (report.verdict !== 'clean') throw new Error(`source comparison not clean: ${report.verdict}`);
}

export function summarizeSourceComparisonBatch(reports: SourceComparisonReport[]): {
  total: number;
  clean: number;
  byVerdict: Record<string, number>;
  passed: boolean;
} {
  const byVerdict: Record<string, number> = {};
  for (const r of reports) byVerdict[r.verdict] = (byVerdict[r.verdict] ?? 0) + 1;
  const clean = byVerdict['clean'] ?? 0;
  return { total: reports.length, clean, byVerdict, passed: reports.length > 0 && clean === reports.length };
}
