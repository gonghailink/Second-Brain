// 意义引擎自动化显著性偏差口径 · 真接线新功能片 (liudi-new-s5w249-1225, 2026-12-25)
//
// 管"醒目的个案被当成常态":与可得性/基率忽视/近因分工——
// 可得性管想起来的难易,基率忽视管先验占比被丢掉,近因管最近
// 观测权重过高;本片管显著性偏差(salience bias)本身——生动、
// 醒目、情绪强的个案在估计里权重远超其真实占比,采集层拿几个
// 扎眼样本冒充整类常态,普通样本明明占大头却被估计挤没。
// - 全账与显著账分开重算:每类登记真实件数 actualCount 与其中
//   显著件数 salientCount(显著是真实的子集,逐类恒 salient≤
//   actual,超了直接抛不许把显著样本另算一份),目标类真实占比
//   =目标真实/全账真实,显著占比=目标显著/全账显著,两占比逐件
//   登记不互冒充;显著富集倍数=显著占比/真实占比一并露出。
// - 隐含显著权重 w 解 claimed=w·显著占比+(1−w)·真实占比,逐件
//   露出不截断(w≈1 表示照显著账报,w>1 表示连显著账都 overshoot
//   过头,w<0 表示反向拖,都如实登记);显著占比=真实占比时无
//   显著性可诊,w 恒 null 不垫。
// - 判定:声明占比偏离真实占比超注入容忍带、且被往显著占比方向
//   拖、且 w 超注入显著权重门槛,判 salience-bias 并报 w/偏离/
//   富集倍数;偏离超带但不往显著方向拖或 w 不超门槛,判
//   claim-mismatch 不赖显著性;显著账根本没富集(显著占比≤真实
//   占比)时偏离同样只判 claim-mismatch,不许拿不醒目的账诊显著;
//   带内判 calibrated。容忍带/权重门槛未注入判
//   threshold-not-injected,不垫默认;全账样本门未注入或不足判
//   insufficient-sample。
// - 证据先行:无类别账判 unknown-no-evidence,类别无证据引用判
//   evidence-unproven,目标类不在账里/声明占比出 [0,1] 直接抛,
//   全账显著为零判 unknown-no-evidence(没有显著账无从诊起)。
// - 破例唯指挥官:明知显著敏感仍用醒目个案打头呈现须指挥官批准
//   并露出 override-used,自批不采信。运行须会员开关;法律保留
//   恒 held-legal。摘要变更 compromised 优先一切;覆盖分母未注入
//   恒 null。一律抽象量,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   estimateAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireSalienceCategory {
  categoryId: string;
  actualCount: number;
  salientCount: number;
  evidenceRef?: string;
}

export interface AutoAcquireSalienceCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  targetCategoryId: string;
  claimedShare: number;
  categories?: AutoAcquireSalienceCategory[];
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireSalienceConfig {
  tolerance?: number;
  minTotalActual?: number;
  minSalienceWeight?: number;
  expectedJobs?: number;
}

export type AutoAcquireSalienceVerdict =
  | 'calibrated'
  | 'salience-bias'
  | 'claim-mismatch'
  | 'evidence-unproven'
  | 'insufficient-sample'
  | 'threshold-not-injected'
  | 'unknown-no-evidence'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised';

export interface AutoAcquireSalienceResult {
  jobId: string;
  verdict: AutoAcquireSalienceVerdict;
  categoryCount: number;
  totalActual: number;
  totalSalient: number;
  actualShare: number | null;
  salientShare: number | null;
  enrichmentRatio: number | null;
  claimedShare: number;
  deviation: number | null;
  impliedSalienceWeight: number | null;
  overrideUsed: boolean;
  estimateAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireSalienceSummary {
  jobs: number;
  valid: number;
  salienceBias: number;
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

export function evaluateAutoAcquireSalience(
  c: AutoAcquireSalienceCase,
  config: AutoAcquireSalienceConfig = {},
  enabled = false,
): AutoAcquireSalienceResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  if (!c.targetCategoryId) bad('targetCategoryId 必填');
  if (!Number.isFinite(c.claimedShare) || c.claimedShare < 0 || c.claimedShare > 1) {
    bad('claimedShare 须在[0,1]');
  }
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  if (config.tolerance !== undefined && (!Number.isFinite(config.tolerance) || config.tolerance < 0)) bad('tolerance 非法');
  if (config.minTotalActual !== undefined &&
      (!Number.isInteger(config.minTotalActual) || config.minTotalActual < 1)) bad('minTotalActual 非法');
  if (config.minSalienceWeight !== undefined &&
      (!Number.isFinite(config.minSalienceWeight) || config.minSalienceWeight < 0 || config.minSalienceWeight > 1)) {
    bad('minSalienceWeight 须在[0,1]');
  }
  const categories = c.categories ?? [];
  const seen = new Set<string>();
  for (const cat of categories) {
    if (!cat.categoryId) bad('categoryId 必填');
    if (seen.has(cat.categoryId)) bad(`类别重名:${cat.categoryId}`);
    seen.add(cat.categoryId);
    if (!Number.isInteger(cat.actualCount) || cat.actualCount < 0) bad('actualCount 须非负整数');
    if (!Number.isInteger(cat.salientCount) || cat.salientCount < 0) bad('salientCount 须非负整数');
    if (cat.salientCount > cat.actualCount) bad(`显著是真实子集,${cat.categoryId} 显著超真实`);
  }
  const totalActual = categories.reduce((a, x) => a + x.actualCount, 0);
  const totalSalient = categories.reduce((a, x) => a + x.salientCount, 0);
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  const base = {
    jobId: c.jobId, categoryCount: categories.length, totalActual, totalSalient,
    claimedShare: c.claimedShare, overrideUsed,
    estimateAllowed: false, passed: false,
    delivered: false as const, accepted: false as const, price: null, chainClosed: false as const,
  };
  const done = (verdict: AutoAcquireSalienceVerdict, reasons: string[],
    extra: Partial<AutoAcquireSalienceResult> = {}): AutoAcquireSalienceResult => ({
    ...base, verdict, actualShare: null, salientShare: null, enrichmentRatio: null,
    deviation: null, impliedSalienceWeight: null, reasons, ...extra,
    estimateAllowed: enabled && verdict === 'calibrated',
    passed: enabled && verdict === 'calibrated',
  });
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) return done('compromised', ['摘要变更']);
  if (c.legalHold) return done('held-legal', ['法律保留']);
  if (!c.membershipSwitchRef) return done('membership-switch-missing', ['运行须会员开关']);
  if (categories.length === 0 || totalActual === 0) {
    return done('unknown-no-evidence', ['无类别账不许说目标被醒目个案带偏或没被带偏']);
  }
  if (categories.some((x) => !x.evidenceRef)) return done('evidence-unproven', ['类别账无证据引用']);
  const target = categories.find((x) => x.categoryId === c.targetCategoryId);
  if (!target) bad(`目标类不在账里:${c.targetCategoryId}`);
  if (totalSalient === 0) return done('unknown-no-evidence', ['全账显著为零,没有显著账无从诊起']);
  const actualShare = target.actualCount / totalActual;
  const salientShare = target.salientCount / totalSalient;
  const enrichmentRatio = actualShare > 0 ? salientShare / actualShare : null;
  const deviation = c.claimedShare - actualShare;
  const gap = salientShare - actualShare;
  const impliedSalienceWeight = gap !== 0 ? deviation / gap : null;
  const extra = { actualShare, salientShare, enrichmentRatio, deviation, impliedSalienceWeight };
  if (config.minTotalActual === undefined || totalActual < config.minTotalActual) {
    return done('insufficient-sample', ['全账样本门未注入或不足'], extra);
  }
  if (config.tolerance === undefined || config.minSalienceWeight === undefined) {
    return done('threshold-not-injected', ['容忍带/显著权重门槛未注入不垫默认'], extra);
  }
  if (Math.abs(deviation) <= config.tolerance) {
    return done('calibrated', ['声明占比贴真实占比,不被醒目个案带偏'], extra);
  }
  const pulledTowardSalient = gap > 0 && deviation > 0;
  if (pulledTowardSalient && impliedSalienceWeight !== null &&
      impliedSalienceWeight >= config.minSalienceWeight) {
    return done('salience-bias',
      [`目标真实占比${actualShare}、显著占比${salientShare}(富集${enrichmentRatio}倍),声明${c.claimedShare}被醒目个案拖偏,隐含显著权重${impliedSalienceWeight}`,
       ...(impliedSalienceWeight > 1 ? ['overshoot-beyond-salient'] : []),
       ...(overrideUsed ? ['override-used'] : [])], extra);
  }
  return done('claim-mismatch',
    [`声明占比${c.claimedShare}偏离真实占比${actualShare},但不往显著方向拖或权重不超门槛,不赖显著性`], extra);
}

export function assertAutoAcquireSalienceAllowed(r: AutoAcquireSalienceResult): void {
  if (!r.estimateAllowed) bad(`显著性偏差口径未放行:${r.verdict}`);
}

export function summarizeAutoAcquireSalience(
  cases: AutoAcquireSalienceCase[],
  config: AutoAcquireSalienceConfig = {},
  enabled = false,
): AutoAcquireSalienceSummary {
  const results = cases.map((c) => evaluateAutoAcquireSalience(c, config, enabled));
  const seen = new Map<string, number>();
  for (const c of cases) seen.set(c.assetRef, (seen.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...seen.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}`).join('|'));
  const declared = cases.find((c) => c.declaredFingerprint)?.declaredFingerprint;
  const valid = results.filter((r) => r.verdict === 'calibrated').length;
  return {
    jobs: cases.length, valid,
    salienceBias: results.filter((r) => r.verdict === 'salience-bias').length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint, fingerprintMatches: declared ? declared === fingerprint : null,
    duplicateAssets,
    passed: enabled && cases.length > 0 && valid === cases.length && duplicateAssets.length === 0,
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}
