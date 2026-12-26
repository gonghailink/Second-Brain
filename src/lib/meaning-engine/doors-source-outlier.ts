// 意义引擎源离群口径 · 真接线新功能片 (liudi-new-s2w136-1225, 2026-12-25)
//
// 管"一个源的数值离群判定本身凭什么成立、判出的离群件
// 怎样处置、处置后结论漂了多少":与修剪分工——修剪管极端
// 权重怎么压,本片管数值离不离群怎么判;与插补分工——
// 插补管缺失怎么填,本片管已有极端值是不是离群;与校准
// 分工——校准管概率对不对,本片管单件数值偏不偏。
// 不拿离群判定冒充删数据许可,更不拿删后平滑冒充真值。
// - 方法先行:method 只认 z-score(均值/标准差)/
//   iqr(四分位距围栏)/mad(中位数绝对偏差修正分),
//   unknown 直接抛。阈值 threshold 必须注入(z-score/
//   mad 为分界分,iqr 为围栏倍数),未注入判
//   insufficient-data 不垫判定——没阈值的"离群"是
//   凭感觉挑刺。threshold 须 >0。
// - 逐件重算对版:每件 value 有限数,声称 outlier
//   布尔必填;按方法重算分数与判定,声称与重算不符
//   逐件点名 claim-mismatch(漏判/误判分开数)。
//   z-score 标准差为零、mad 为零时分数恒 null 明标
//   degenerate,不垫判定不冒充无离群;iqr 四分位
//   用线性插值(与常见 type-7 一致)如实报 Q1/Q3/IQR。
// - 处置有账:disposition 只认 kept/flagged/removed/
//   investigated。重算离群件 disposition=kept 且无
//   investigateRef 逐件点名 unhandled-outlier——判出
//   离群装没看见恒挡;removed 须带 removalRef 留痕,
//   无指针直接抛;非离群件被 removed 逐件点名
//   removed-inlier(拿离群名义删正常件恒挡)。
//   离群占比超 maxOutlierRatio(可配)判
//   outlier-excess——大面积离群多半是分布/口径变了,
//   不是逐件坏数据;未注入不判定。
// - 影响如实报:全样本均值/中位数、剔除 removed 后
//   均值分开报;均值相对漂移=|after-before|/|before|
//   (before 为零或无 removed 恒 null 不垫),超
//   maxMeanShift(可配)判 mean-shift——删到结论都
//   变了必须点名;未注入不判定。分数最高件如实点名
//   topScoredUnitId,无可算分数恒 null。
// - 摘要实查:每件 digest 须 64 位十六进制,坏形直接
//   抛;observedDigest 注入且不符判 compromised 优先
//   一切。detectedAt 未来时刻直接抛;最新判定距 now
//   超 staleMs(可配)判 stale。单位数低于 minUnits
//   (可配)或空批判 insufficient-data。异源混入/重复
//   unitId/非有限数直接抛。声明单位数/离群数注入时
//   逐数对版,不等点名 total-mismatch,未注入恒 null。
// - 默认关 fail-closed:enabled 默认 false,关着只读
//   判读照常(重算/处置/漂移照常点名)但
//   fetchAllowed 恒 false、passed 恒 false、断言恒抛。
// - 本片只判读离群不真抓、不碰 D1;delivered=false
//   accepted=false price=null chainClosed=false,真数
//   未翻。220/221/222 为指挥官报数,明标未独立核验,
//   不进离群账冒充实测。

export type SourceOutlierMethod = 'z-score' | 'iqr' | 'mad';
export type SourceOutlierDisposition = 'kept' | 'flagged' | 'removed' | 'investigated';

export interface SourceOutlierUnit {
  unitId: string;
  sourceId: string;
  value: number;
  /** 声称是否离群;与重算对版。 */
  claimedOutlier: boolean;
  disposition: SourceOutlierDisposition;
  /** removed 必填留痕指针。 */
  removalRef?: string;
  /** 离群 kept 时必填调查指针。 */
  investigateRef?: string;
  digest: string;
  observedDigest?: string;
  detectedAt: string;
  evidenceRef: string;
}

export interface SourceOutlierInput {
  sourceId: string;
  units: SourceOutlierUnit[];
  method: SourceOutlierMethod;
  /** 判定阈值;未注入不判定。 */
  threshold?: number;
  declaredUnitTotal?: number;
  declaredOutlierTotal?: number;
  now: string;
}

export interface SourceOutlierConfig {
  /** 离群占比上限 0..1,可配;未注入不判定。 */
  maxOutlierRatio?: number;
  /** 剔除后均值相对漂移上限 >=0,可配;未注入不判定。 */
  maxMeanShift?: number;
  /** 最新判定陈旧线 ms,可配;未注入不判定 stale。 */
  staleMs?: number;
  /** 最少单位数,可配;默认 4。 */
  minUnits?: number;
  enabled?: boolean;
}

export type SourceOutlierVerdict =
  | 'compromised'
  | 'insufficient-data'
  | 'degenerate'
  | 'claim-mismatch'
  | 'unhandled-outlier'
  | 'removed-inlier'
  | 'outlier-excess'
  | 'mean-shift'
  | 'total-mismatch'
  | 'stale'
  | 'clean';

export interface SourceOutlierUnitFinding {
  unitId: string;
  score: number | null;
  recomputedOutlier: boolean | null;
  issues: string[];
}

export interface SourceOutlierReport {
  sourceId: string;
  method: SourceOutlierMethod;
  verdict: SourceOutlierVerdict;
  unitCount: number;
  outlierCount: number | null;
  outlierRatio: number | null;
  missedCount: number;
  falseAlarmCount: number;
  removedCount: number;
  mean: number | null;
  median: number | null;
  meanAfterRemoval: number | null;
  meanShift: number | null;
  q1: number | null;
  q3: number | null;
  iqr: number | null;
  topScoredUnitId: string | null;
  findings: SourceOutlierUnitFinding[];
  declaredUnitTotalMatches: boolean | null;
  declaredOutlierTotalMatches: boolean | null;
  fetchAllowed: false;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST_RE = /^[0-9a-f]{64}$/i;
const METHODS: SourceOutlierMethod[] = ['z-score', 'iqr', 'mad'];
const DISPOSITIONS: SourceOutlierDisposition[] = ['kept', 'flagged', 'removed', 'investigated'];

function quantile(sorted: number[], p: number): number {
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export function assessSourceOutliers(
  input: SourceOutlierInput,
  config: SourceOutlierConfig = {},
): SourceOutlierReport {
  if (!METHODS.includes(input.method)) throw new Error(`unknown outlier method: ${input.method}`);
  if (input.threshold !== undefined && !(input.threshold > 0)) throw new Error('threshold must be > 0');
  if (config.maxOutlierRatio !== undefined && (config.maxOutlierRatio < 0 || config.maxOutlierRatio > 1))
    throw new Error('maxOutlierRatio must be in 0..1');
  if (config.maxMeanShift !== undefined && config.maxMeanShift < 0) throw new Error('maxMeanShift must be >= 0');
  const nowMs = Date.parse(input.now);
  if (!Number.isFinite(nowMs)) throw new Error('now must be a valid timestamp');
  const minUnits = config.minUnits ?? 4;

  const seen = new Set<string>();
  let compromised = false;
  let latestMs = -Infinity;
  for (const u of input.units) {
    if (u.sourceId !== input.sourceId) throw new Error(`foreign source unit: ${u.unitId}`);
    if (seen.has(u.unitId)) throw new Error(`duplicate unitId: ${u.unitId}`);
    seen.add(u.unitId);
    if (!Number.isFinite(u.value)) throw new Error(`non-finite value: ${u.unitId}`);
    if (!DISPOSITIONS.includes(u.disposition)) throw new Error(`unknown disposition: ${u.unitId}`);
    if (u.disposition === 'removed' && !u.removalRef) throw new Error(`removed without removalRef: ${u.unitId}`);
    if (!DIGEST_RE.test(u.digest)) throw new Error(`bad digest: ${u.unitId}`);
    if (u.observedDigest !== undefined && u.observedDigest.toLowerCase() !== u.digest.toLowerCase())
      compromised = true;
    const t = Date.parse(u.detectedAt);
    if (!Number.isFinite(t)) throw new Error(`bad detectedAt: ${u.unitId}`);
    if (t > nowMs) throw new Error(`future detectedAt: ${u.unitId}`);
    if (t > latestMs) latestMs = t;
  }

  const values = input.units.map((u) => u.value);
  const n = values.length;
  const sorted = [...values].sort((a, b) => a - b);
  const mean = n ? values.reduce((s, v) => s + v, 0) / n : null;
  const median = n ? quantile(sorted, 0.5) : null;
  const q1 = n ? quantile(sorted, 0.25) : null;
  const q3 = n ? quantile(sorted, 0.75) : null;
  const iqr = q1 !== null && q3 !== null ? q3 - q1 : null;

  const insufficient = n < minUnits || input.threshold === undefined;
  let degenerate = false;
  const scores: (number | null)[] = values.map(() => null);
  const recomputed: (boolean | null)[] = values.map(() => null);

  if (!insufficient && mean !== null && median !== null) {
    const thr = input.threshold as number;
    if (input.method === 'z-score') {
      const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / n;
      const sd = Math.sqrt(variance);
      if (sd === 0) degenerate = true;
      else values.forEach((v, i) => { scores[i] = Math.abs(v - mean) / sd; recomputed[i] = (scores[i] as number) > thr; });
    } else if (input.method === 'mad') {
      const deviations = values.map((v) => Math.abs(v - median)).sort((a, b) => a - b);
      const mad = quantile(deviations, 0.5);
      if (mad === 0) degenerate = true;
      else values.forEach((v, i) => { scores[i] = (0.6745 * Math.abs(v - median)) / mad; recomputed[i] = (scores[i] as number) > thr; });
    } else {
      if (iqr === null || q1 === null || q3 === null) degenerate = true;
      else {
        const lo = q1 - thr * iqr;
        const hi = q3 + thr * iqr;
        values.forEach((v, i) => {
          scores[i] = iqr === 0 ? (v < lo || v > hi ? Infinity : 0) : Math.max(lo - v, v - hi, 0) / iqr;
          recomputed[i] = v < lo || v > hi;
        });
        if (iqr === 0 && recomputed.every((r) => r === false)) degenerate = true;
      }
    }
  }

  let missed = 0;
  let falseAlarm = 0;
  let unhandled = 0;
  let removedInlier = 0;
  let outlierCount: number | null = null;
  let topScoredUnitId: string | null = null;
  let topScore = -Infinity;
  const findings: SourceOutlierUnitFinding[] = input.units.map((u, i) => {
    const issues: string[] = [];
    const r = recomputed[i];
    if (r !== null) {
      if (r && !u.claimedOutlier) { missed++; issues.push('missed-outlier'); }
      if (!r && u.claimedOutlier) { falseAlarm++; issues.push('false-alarm'); }
      if (r && u.disposition === 'kept' && !u.investigateRef) { unhandled++; issues.push('unhandled-outlier'); }
      if (!r && u.disposition === 'removed') { removedInlier++; issues.push('removed-inlier'); }
    }
    const s = scores[i];
    if (s !== null && s > topScore) { topScore = s; topScoredUnitId = u.unitId; }
    return { unitId: u.unitId, score: s, recomputedOutlier: r, issues };
  });
  if (!insufficient && !degenerate) outlierCount = recomputed.filter(Boolean).length;
  const outlierRatio = outlierCount !== null && n ? outlierCount / n : null;

  const removed = input.units.filter((u) => u.disposition === 'removed');
  const keptValues = input.units.filter((u) => u.disposition !== 'removed').map((u) => u.value);
  const meanAfterRemoval = removed.length && keptValues.length
    ? keptValues.reduce((s, v) => s + v, 0) / keptValues.length : null;
  const meanShift = mean !== null && mean !== 0 && meanAfterRemoval !== null
    ? Math.abs(meanAfterRemoval - mean) / Math.abs(mean) : null;

  const declaredUnitTotalMatches = input.declaredUnitTotal === undefined ? null : input.declaredUnitTotal === n;
  const declaredOutlierTotalMatches = input.declaredOutlierTotal === undefined || outlierCount === null
    ? null : input.declaredOutlierTotal === outlierCount;

  let verdict: SourceOutlierVerdict;
  if (compromised) verdict = 'compromised';
  else if (insufficient) verdict = 'insufficient-data';
  else if (degenerate) verdict = 'degenerate';
  else if (missed + falseAlarm > 0) verdict = 'claim-mismatch';
  else if (unhandled > 0) verdict = 'unhandled-outlier';
  else if (removedInlier > 0) verdict = 'removed-inlier';
  else if (config.maxOutlierRatio !== undefined && outlierRatio !== null && outlierRatio > config.maxOutlierRatio)
    verdict = 'outlier-excess';
  else if (config.maxMeanShift !== undefined && meanShift !== null && meanShift > config.maxMeanShift)
    verdict = 'mean-shift';
  else if (declaredUnitTotalMatches === false || declaredOutlierTotalMatches === false) verdict = 'total-mismatch';
  else if (config.staleMs !== undefined && n && nowMs - latestMs > config.staleMs) verdict = 'stale';
  else verdict = 'clean';

  const enabled = config.enabled === true;
  return {
    sourceId: input.sourceId,
    method: input.method,
    verdict,
    unitCount: n,
    outlierCount,
    outlierRatio,
    missedCount: missed,
    falseAlarmCount: falseAlarm,
    removedCount: removed.length,
    mean,
    median,
    meanAfterRemoval,
    meanShift,
    q1,
    q3,
    iqr,
    topScoredUnitId,
    findings,
    declaredUnitTotalMatches,
    declaredOutlierTotalMatches,
    fetchAllowed: false,
    passed: enabled && verdict === 'clean',
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export function assertSourceOutliersClean(report: SourceOutlierReport, config: SourceOutlierConfig = {}): void {
  if (config.enabled !== true) throw new Error('source outlier gate is disabled (default off)');
  if (report.verdict !== 'clean') throw new Error(`source outliers not clean: ${report.verdict}`);
}

export function summarizeSourceOutlierBatch(reports: SourceOutlierReport[]): {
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
