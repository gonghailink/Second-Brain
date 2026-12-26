// 意义引擎自动化可得性口径 · 真接线新功能片 (liudi-new-s5w231-1225, 2026-12-25)
//
// 管"想得起就觉得常见":与期望值/后悔/满意化分工——期望值管
// 概率加权平均,后悔管差最好备选多少,满意化管够好就停;本片管
// 可得性启发(availability heuristic)本身:凭回忆容易程度估频率,
// 鲜活/近期例子被高估、分母被忽略时,估计系统性偏离真实基率。
// - 基率必须有分母:目标件数与总件数两件注入才算真实占比,
//   缺一判 denominator-missing 不垫判定,不拿想起的例子数冒充
//   频率;目标超总数/负数直接抛。
// - 逐件重算偏差:估计占比对真实占比重算偏差(估计-真实),
//   声明偏差与重算不符判 estimate-mismatch;容忍带必须注入,
//   未注入判 tolerance-not-injected 不拿默认容忍冒充已定。
// - 高估低估分账:偏差超容忍带判 availability-inflated(想得起
//   就报高),低于负容忍带判 availability-deflated;带内判
//   calibrated,估计与基率对版才算校准。
// - 鲜活/近期偏斜单列:回忆例子中鲜活占比、近期占比逐件重算,
//   上限注入才判 vividness-skew/recency-skew 并露出偏斜来源,
//   未注入只登记不判定;无证据例子逐件点名排除不计入回忆集。
// - 回忆集过门:无回忆例子判 unknown-no-evidence;重复例子/
//   估计越界[0,1]/凭证字段直接抛。
// - 破例唯指挥官:高估/低估/偏斜仍要采用估计须指挥官批准并
//   露出 override-used,自批不采信。运行须会员开关;法律保留
//   恒 held-legal。摘要变更 compromised 优先一切;覆盖分母未
//   注入恒 null。一律抽象占比,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   estimateAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireAvailabilityRecalled {
  ref: string;
  vivid?: boolean;
  recent?: boolean;
  evidenceRef?: string;
}

export interface AutoAcquireAvailabilityCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  estimatedShare?: number;
  targetCount?: number;
  totalCount?: number;
  recalled?: AutoAcquireAvailabilityRecalled[];
  declaredDeviation?: number;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireAvailabilityConfig {
  toleranceShare?: number;
  maxVividShare?: number;
  maxRecentShare?: number;
  expectedJobs?: number;
}

export type AutoAcquireAvailabilityVerdict =
  | 'calibrated'
  | 'availability-inflated'
  | 'availability-deflated'
  | 'vividness-skew'
  | 'recency-skew'
  | 'denominator-missing'
  | 'tolerance-not-injected'
  | 'estimate-mismatch'
  | 'incomplete'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised'
  | 'unknown-no-evidence';

export interface AutoAcquireAvailabilityResult {
  jobId: string;
  verdict: AutoAcquireAvailabilityVerdict;
  estimatedShare: number | null;
  actualShare: number | null;
  deviation: number | null;
  recalledCount: number;
  vividShare: number | null;
  recentShare: number | null;
  excludedRecalled: string[];
  overrideUsed: boolean;
  estimateAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireAvailabilitySummary {
  jobs: number;
  calibrated: number;
  inflated: number;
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
function num(v: unknown, name: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) bad(`${name} 非有限数`);
  return v;
}
function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

export function evaluateAutoAcquireAvailabilityHeuristic(
  c: AutoAcquireAvailabilityCase,
  config: AutoAcquireAvailabilityConfig = {},
  enabled = false,
): AutoAcquireAvailabilityResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  for (const [k, v] of Object.entries(config)) if (v !== undefined) num(v, k);
  if (config.toleranceShare !== undefined && config.toleranceShare < 0) bad('toleranceShare 不得为负');
  if (c.estimatedShare !== undefined) {
    num(c.estimatedShare, 'estimatedShare');
    if (c.estimatedShare < 0 || c.estimatedShare > 1) bad('estimatedShare 越界[0,1]');
  }
  if (c.targetCount !== undefined && (!Number.isInteger(c.targetCount) || c.targetCount < 0)) bad('targetCount 须非负整数');
  if (c.totalCount !== undefined && (!Number.isInteger(c.totalCount) || c.totalCount < 0)) bad('totalCount 须非负整数');
  if (c.targetCount !== undefined && c.totalCount !== undefined && c.targetCount > c.totalCount) bad('目标件数超总件数');
  if (c.declaredDeviation !== undefined) num(c.declaredDeviation, 'declaredDeviation');

  const recalled = c.recalled ?? [];
  const seen = new Set<string>();
  for (const r of recalled) {
    if (!r.ref) bad('回忆例子 ref 必填');
    if (seen.has(r.ref)) bad(`重复回忆例子 ${r.ref}`);
    seen.add(r.ref);
    if (r.evidenceRef && FORBIDDEN.test(r.evidenceRef)) bad('凭证字段恒挡');
  }
  const reasons: string[] = [];
  const excluded: string[] = [];
  const usable: AutoAcquireAvailabilityRecalled[] = [];
  for (const r of recalled) {
    if (!r.evidenceRef) {
      excluded.push(r.ref);
      reasons.push(`unproven-excluded ${r.ref} 无证据例子不计入回忆集`);
      continue;
    }
    usable.push(r);
  }
  const actualShare = c.targetCount !== undefined && c.totalCount !== undefined && c.totalCount > 0
    ? c.targetCount / c.totalCount : null;
  const deviation = c.estimatedShare !== undefined && actualShare !== null
    ? c.estimatedShare - actualShare : null;
  const vividShare = usable.length > 0
    ? usable.filter((r) => r.vivid).length / usable.length : null;
  const recentShare = usable.length > 0
    ? usable.filter((r) => r.recent).length / usable.length : null;
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  if (c.overrideApprovalRef && !overrideUsed) reasons.push('自批/他人批准不采信');
  const tol = config.toleranceShare;
  const inflated = deviation !== null && tol !== undefined && deviation > tol;
  const deflated = deviation !== null && tol !== undefined && deviation < -tol;
  const vividSkew = vividShare !== null && config.maxVividShare !== undefined
    && vividShare > config.maxVividShare;
  const recentSkew = recentShare !== null && config.maxRecentShare !== undefined
    && recentShare > config.maxRecentShare;

  let verdict: AutoAcquireAvailabilityVerdict;
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) {
    verdict = 'compromised'; reasons.push('摘要变更 compromised 优先');
  } else if (c.legalHold) {
    verdict = 'held-legal'; reasons.push('法律保留恒挡');
  } else if (!c.membershipSwitchRef) {
    verdict = 'membership-switch-missing'; reasons.push('运行须会员开关引用');
  } else if (usable.length === 0) {
    verdict = 'unknown-no-evidence'; reasons.push('无有证据回忆例子,不垫判定');
  } else if (c.estimatedShare === undefined) {
    verdict = 'incomplete'; reasons.push('估计占比未注入,不垫判定');
  } else if (actualShare === null) {
    verdict = 'denominator-missing';
    reasons.push('目标/总件数未齐或分母为零,不拿想起的例子数冒充频率');
  } else if (c.declaredDeviation !== undefined
    && Math.abs(c.declaredDeviation - deviation!) > 1e-9) {
    verdict = 'estimate-mismatch'; reasons.push('声明偏差与估计减基率重算不符');
  } else if (tol === undefined) {
    verdict = 'tolerance-not-injected';
    reasons.push('容忍带未注入,不拿默认容忍冒充已定');
  } else if (inflated && !overrideUsed) {
    verdict = 'availability-inflated';
    reasons.push(`估计 ${c.estimatedShare} 高于基率 ${actualShare} 偏差 ${deviation} 超容忍带 ${tol},想得起不等于常见`);
  } else if (deflated && !overrideUsed) {
    verdict = 'availability-deflated';
    reasons.push(`估计 ${c.estimatedShare} 低于基率 ${actualShare} 偏差 ${deviation} 超容忍带 ${tol},想不起不等于罕见`);
  } else if (vividSkew && !overrideUsed) {
    verdict = 'vividness-skew';
    reasons.push(`回忆集鲜活占比 ${vividShare} 超注入上限 ${config.maxVividShare},鲜活例子在抬估计`);
  } else if (recentSkew && !overrideUsed) {
    verdict = 'recency-skew';
    reasons.push(`回忆集近期占比 ${recentShare} 超注入上限 ${config.maxRecentShare},近期例子在抬估计`);
  } else {
    verdict = 'calibrated';
    reasons.push(overrideUsed && (inflated || deflated || vividSkew || recentSkew)
      ? '经指挥官破例采用估计,不冒充已校准'
      : `估计与基率偏差 ${deviation} 在容忍带 ${tol} 内,回忆未带偏频率判断`);
    if (overrideUsed) reasons.push('override-used 指挥官破例露出');
  }
  const passed = enabled && verdict === 'calibrated';
  return {
    jobId: c.jobId, verdict,
    estimatedShare: c.estimatedShare ?? null,
    actualShare, deviation,
    recalledCount: usable.length,
    vividShare, recentShare,
    excludedRecalled: excluded,
    overrideUsed, estimateAllowed: passed, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
    reasons,
  };
}

export function summarizeAutoAcquireAvailabilityHeuristic(
  cases: AutoAcquireAvailabilityCase[],
  config: AutoAcquireAvailabilityConfig = {},
  enabled = false,
): AutoAcquireAvailabilitySummary {
  if (cases.length === 0) bad('空批不通过');
  const results = cases.map((c) => evaluateAutoAcquireAvailabilityHeuristic(c, config, enabled));
  const assets = new Map<string, number>();
  for (const c of cases) assets.set(c.assetRef, (assets.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...assets.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}:${r.deviation}`).join('|'));
  const declared = cases[0].declaredFingerprint;
  return {
    jobs: cases.length,
    calibrated: results.filter((r) => r.verdict === 'calibrated').length,
    inflated: results.filter((r) => r.verdict === 'availability-inflated').length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint,
    fingerprintMatches: declared === undefined ? null : declared === fingerprint,
    duplicateAssets,
    passed: enabled && duplicateAssets.length === 0 && results.every((r) => r.passed),
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireAvailabilityEstimateAllowed(
  c: AutoAcquireAvailabilityCase,
  config: AutoAcquireAvailabilityConfig = {},
  enabled = false,
): AutoAcquireAvailabilityResult {
  const r = evaluateAutoAcquireAvailabilityHeuristic(c, config, enabled);
  if (!r.estimateAllowed) bad(`可得性判定 ${r.verdict} 不许采用估计`);
  return r;
}
