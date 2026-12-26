// 意义引擎自动化对比偏差口径 · 真接线新功能片 (liudi-new-s5w248-1225, 2026-12-25)
//
// 管"紧挨着极端样本看,普通样本被看偏":与锚定/框架效应/近因
// 分工——锚定管起点数值拖住终估,框架管同一事实换说法,近因管
// 最近观测权重过高;本片管对比效应(contrast effect)本身——同一
// 目标紧跟高值语境后被评得更低、紧跟低值语境后被评得更高,
// 评分被语境推离而非贴向,采集层拿极端邻居衬托冒充目标本身变了。
// - 基线先行:同一目标须有高语境/低语境/中性三组评分,中性组
//   是唯一基线;缺中性判 no-baseline(只有高低差分不清是对比
//   还是目标真不同),缺任一极性判 single-context,无评分判
//   unknown-no-evidence,评分无证据引用判 evidence-unproven。
// - 语境须真对比:高语境值均值须高于目标实际值、低语境值均值
//   须低于目标实际值,否则判 context-invalid——语境根本不极端
//   不许拿来诊对比;目标实际值三组恒同一数,由登记字段钉死。
// - 偏移逐件重算:三组评分均值分开登记,高语境偏移=中性均值
//   −高组均值、低语境偏移=低组均值−中性均值,对比指数=低组
//   均值−高组均值=两偏移之和,逐件对版不互冒充。两偏移同超
//   注入容忍带判 contrast-effect;指数超带但只有一侧偏移超带
//   同判并点名 one-sided(单侧推离也是对比,不藏);指数反向
//   超带判 assimilation(评分贴向语境,是同化不是对比,分开记
//   不许混报);带内判 calibrated。容忍带未注入判
//   tolerance-not-injected,不垫默认;每组样本门未注入或不足
//   判 insufficient-sample。
// - 声明对版:声明对比指数与重算差超容忍带判 claim-mismatch,
//   不许挑好看的偏移报。
// - 破例唯指挥官:明知对比敏感仍用极端邻居排序呈现须指挥官
//   批准并露出 override-used,自批不采信。运行须会员开关;法律
//   保留恒 held-legal。摘要变更 compromised 优先一切;覆盖分母
//   未注入恒 null。一律抽象量,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   estimateAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireContrastRating {
  context: 'high' | 'low' | 'neutral';
  contextValue: number;
  rating: number;
  evidenceRef?: string;
}

export interface AutoAcquireContrastCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  targetActualValue: number;
  ratings?: AutoAcquireContrastRating[];
  claimedContrastIndex?: number;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireContrastConfig {
  tolerance?: number;
  minPerContext?: number;
  expectedJobs?: number;
}

export type AutoAcquireContrastVerdict =
  | 'calibrated'
  | 'contrast-effect'
  | 'assimilation'
  | 'claim-mismatch'
  | 'context-invalid'
  | 'no-baseline'
  | 'single-context'
  | 'evidence-unproven'
  | 'insufficient-sample'
  | 'tolerance-not-injected'
  | 'unknown-no-evidence'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised';

export interface AutoAcquireContrastResult {
  jobId: string;
  verdict: AutoAcquireContrastVerdict;
  ratingCount: number;
  highMean: number | null;
  lowMean: number | null;
  neutralMean: number | null;
  highShift: number | null;
  lowShift: number | null;
  contrastIndex: number | null;
  overrideUsed: boolean;
  estimateAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireContrastSummary {
  jobs: number;
  valid: number;
  contrastEffect: number;
  coverageRatio: number | null;
  fingerprint: string;
  fingerprintMatches: boolean | null;
  duplicateAssets: string[];
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const DIGEST = /^[0-9a-f]{64}$/i;
const FORBIDDEN = /credential|secret|password|api[_-]?key|token/i;

function bad(msg: string): never { throw new Error(msg); }
function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}
function mean(xs: number[]): number { return xs.reduce((a, x) => a + x, 0) / xs.length; }

export function evaluateAutoAcquireContrast(
  c: AutoAcquireContrastCase,
  config: AutoAcquireContrastConfig = {},
  enabled = false,
): AutoAcquireContrastResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  if (!Number.isFinite(c.targetActualValue)) bad('targetActualValue 非有限');
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  if (config.tolerance !== undefined && (!Number.isFinite(config.tolerance) || config.tolerance < 0)) bad('tolerance 非法');
  if (config.minPerContext !== undefined &&
      (!Number.isInteger(config.minPerContext) || config.minPerContext < 1)) bad('minPerContext 非法');
  if (c.claimedContrastIndex !== undefined && !Number.isFinite(c.claimedContrastIndex)) bad('claimedContrastIndex 非法');
  const ratings = c.ratings ?? [];
  for (const r of ratings) {
    if (r.context !== 'high' && r.context !== 'low' && r.context !== 'neutral') bad('context 未知');
    if (!Number.isFinite(r.contextValue) || !Number.isFinite(r.rating)) bad('评分/语境值非有限');
  }
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  const base = {
    jobId: c.jobId, ratingCount: ratings.length, overrideUsed,
    estimateAllowed: false, passed: false,
    delivered: false as const, accepted: false as const, price: null, chainClosed: false as const,
  };
  const done = (verdict: AutoAcquireContrastVerdict, reasons: string[],
    extra: Partial<AutoAcquireContrastResult> = {}): AutoAcquireContrastResult => ({
    ...base, verdict, highMean: null, lowMean: null, neutralMean: null,
    highShift: null, lowShift: null, contrastIndex: null, reasons, ...extra,
    estimateAllowed: enabled && verdict === 'calibrated',
    passed: enabled && verdict === 'calibrated',
  });
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) return done('compromised', ['摘要变更']);
  if (c.legalHold) return done('held-legal', ['法律保留']);
  if (!c.membershipSwitchRef) return done('membership-switch-missing', ['运行须会员开关']);
  if (ratings.length === 0) return done('unknown-no-evidence', ['无评分不许说目标被看偏或没被看偏']);
  if (ratings.some((r) => !r.evidenceRef)) return done('evidence-unproven', ['评分无证据引用']);
  const groups = {
    high: ratings.filter((r) => r.context === 'high'),
    low: ratings.filter((r) => r.context === 'low'),
    neutral: ratings.filter((r) => r.context === 'neutral'),
  };
  if (groups.neutral.length === 0) return done('no-baseline', ['缺中性基线,高低差分不清对比与目标真不同']);
  if (groups.high.length === 0 || groups.low.length === 0) {
    return done('single-context', ['只有单极性语境,对比无从诊起']);
  }
  const highMean = mean(groups.high.map((r) => r.rating));
  const lowMean = mean(groups.low.map((r) => r.rating));
  const neutralMean = mean(groups.neutral.map((r) => r.rating));
  const highShift = neutralMean - highMean;
  const lowShift = lowMean - neutralMean;
  const contrastIndex = lowMean - highMean;
  const extra = { highMean, lowMean, neutralMean, highShift, lowShift, contrastIndex };
  const highContext = mean(groups.high.map((r) => r.contextValue));
  const lowContext = mean(groups.low.map((r) => r.contextValue));
  if (!(highContext > c.targetActualValue && lowContext < c.targetActualValue)) {
    return done('context-invalid',
      [`语境不极端:高语境${highContext}/目标${c.targetActualValue}/低语境${lowContext},不许诊对比`], extra);
  }
  if (config.minPerContext === undefined ||
      Math.min(groups.high.length, groups.low.length, groups.neutral.length) < config.minPerContext) {
    return done('insufficient-sample', ['每组样本门未注入或不足'], extra);
  }
  if (config.tolerance === undefined) return done('tolerance-not-injected', ['容忍带未注入不垫默认'], extra);
  const tol = config.tolerance;
  if (c.claimedContrastIndex !== undefined && Math.abs(c.claimedContrastIndex - contrastIndex) > tol) {
    return done('claim-mismatch',
      [`声明对比指数${c.claimedContrastIndex}与重算${contrastIndex}不符`], extra);
  }
  if (contrastIndex > tol) {
    const oneSided = !(highShift > tol && lowShift > tol);
    return done('contrast-effect',
      [`同一目标高语境后评${highMean}、中性${neutralMean}、低语境后评${lowMean},对比指数${contrastIndex}`,
       ...(oneSided ? ['one-sided'] : []),
       ...(overrideUsed ? ['override-used'] : [])], extra);
  }
  if (contrastIndex < -tol) {
    return done('assimilation',
      [`评分贴向语境而非推离,对比指数${contrastIndex},是同化不是对比分开记`], extra);
  }
  return done('calibrated', ['三组评分贴中性基线,不被极端邻居衬偏'], extra);
}

export function assertAutoAcquireContrastAllowed(r: AutoAcquireContrastResult): void {
  if (!r.estimateAllowed) bad(`对比偏差口径未放行:${r.verdict}`);
}

export function summarizeAutoAcquireContrast(
  cases: AutoAcquireContrastCase[],
  config: AutoAcquireContrastConfig = {},
  enabled = false,
): AutoAcquireContrastSummary {
  const results = cases.map((c) => evaluateAutoAcquireContrast(c, config, enabled));
  const seen = new Map<string, number>();
  for (const c of cases) seen.set(c.assetRef, (seen.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...seen.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}`).join('|'));
  const declared = cases.find((c) => c.declaredFingerprint)?.declaredFingerprint;
  const valid = results.filter((r) => r.verdict === 'calibrated').length;
  return {
    jobs: cases.length, valid,
    contrastEffect: results.filter((r) => r.verdict === 'contrast-effect').length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint, fingerprintMatches: declared ? declared === fingerprint : null,
    duplicateAssets,
    passed: enabled && cases.length > 0 && valid === cases.length && duplicateAssets.length === 0,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}
