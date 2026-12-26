// 意义引擎自动化确认偏差口径 · 真接线新功能片 (liudi-new-s5w237-1225, 2026-12-25)
//
// 管"只找支持自己的证据,不许冒充检验过":与选择偏差/可得性/
// 基率分工——选择偏差管样本怎样选进来,可得性管凭回忆估频率,
// 基率管先验多常见;本片管确认偏差(confirmation bias)本身:
// 搜集、纳入、解读证据时系统性偏向支持既有假设的一边,反证
// 被少搜、被排除、被降权,结论强度被自己喂出来的证据撑高。
// - 证据账必须齐:每件证据方向 supports/opposes/neutral、权重、
//   是否纳入结论逐件登记。无证据判 unknown-no-evidence;只有
//   支持证据、没有一件反证在册判 one-sided-evidence——没找过
//   反证不许说假设经受住了检验。重复 evidenceId、权重非正、
//   未知方向直接抛;无证据引用判 evidence-unproven 不计有效。
// - 全账与纳入账分开重算:全账支持比 = 支持权重/(支持+反对
//   权重)(中性不进分母),纳入账支持比只算 included 件,挑拣
//   溢价 = 纳入账-全账。声明支持比与全账重算差超容忍带判
//   confirmation-bias——声明恰等于纳入账支持比而全账更低,即
//   把反证排除在外再报高支持,逐件点名。容忍带必须注入,未
//   注入判 tolerance-not-injected;无声明只报重算不冒充已核对。
// - 反证排除率单独算账:被排除反证件数/反证总件数逐件重算,
//   注入上限超限判 disconfirming-excluded;支持证据全纳入而
//   反证被排除,排除不对称如实登记。搜索账 soughtConfirming/
//   soughtDisconfirming 注入时,搜支持远多于搜反证(比值超注
//   入上限)判 search-asymmetry,只搜支持不搜反证恒点名;未
//   注入只登记不垫门槛。
// - 破例唯指挥官:偏差/排除/不对称仍要采用声明须指挥官批准
//   并露出 override-used,自批不采信。运行须会员开关;法律保
//   留恒 held-legal。摘要变更 compromised 优先一切;覆盖分母
//   未注入恒 null。一律抽象量,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   estimateAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireConfirmationEvidence {
  evidenceId: string;
  direction: 'supports' | 'opposes' | 'neutral';
  weight: number;
  included: boolean;
  evidenceRef?: string;
}

export interface AutoAcquireConfirmationBiasCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  hypothesisRef?: string;
  evidence?: AutoAcquireConfirmationEvidence[];
  soughtConfirming?: number;
  soughtDisconfirming?: number;
  claimedSupportRatio?: number;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireConfirmationBiasConfig {
  toleranceAbs?: number;
  maxDisconfirmingExclusionRate?: number;
  maxSearchAsymmetryRatio?: number;
  expectedJobs?: number;
}

export type AutoAcquireConfirmationBiasVerdict =
  | 'confirmation-valid'
  | 'confirmation-bias'
  | 'one-sided-evidence'
  | 'disconfirming-excluded'
  | 'search-asymmetry'
  | 'evidence-unproven'
  | 'tolerance-not-injected'
  | 'unknown-no-evidence'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised';

export interface AutoAcquireConfirmationBiasResult {
  jobId: string;
  verdict: AutoAcquireConfirmationBiasVerdict;
  evidenceTotal: number;
  supportingCount: number;
  opposingCount: number;
  neutralCount: number;
  includedCount: number;
  excludedOpposingCount: number;
  disconfirmingExclusionRate: number | null;
  fullSupportRatio: number | null;
  includedSupportRatio: number | null;
  cherryPickPremium: number | null;
  claimedSupportRatio: number | null;
  claimedDeviation: number | null;
  searchAsymmetryRatio: number | null;
  overrideUsed: boolean;
  estimateAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireConfirmationBiasSummary {
  jobs: number;
  valid: number;
  biased: number;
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

export function evaluateAutoAcquireConfirmationBias(
  c: AutoAcquireConfirmationBiasCase,
  config: AutoAcquireConfirmationBiasConfig = {},
  enabled = false,
): AutoAcquireConfirmationBiasResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  for (const [k, v] of Object.entries(config)) if (v !== undefined) num(v, k);
  if (config.toleranceAbs !== undefined && config.toleranceAbs < 0) bad('toleranceAbs 不得为负');
  if (config.maxDisconfirmingExclusionRate !== undefined
    && (config.maxDisconfirmingExclusionRate < 0 || config.maxDisconfirmingExclusionRate > 1)) {
    bad('maxDisconfirmingExclusionRate 须在[0,1]');
  }
  if (config.maxSearchAsymmetryRatio !== undefined && config.maxSearchAsymmetryRatio < 1) {
    bad('maxSearchAsymmetryRatio 不得小于1');
  }
  if (c.claimedSupportRatio !== undefined) {
    num(c.claimedSupportRatio, 'claimedSupportRatio');
    if (c.claimedSupportRatio < 0 || c.claimedSupportRatio > 1) bad('claimedSupportRatio 须在[0,1]');
  }
  for (const [name, v] of [['soughtConfirming', c.soughtConfirming],
    ['soughtDisconfirming', c.soughtDisconfirming]] as const) {
    if (v !== undefined) {
      num(v, name);
      if (!Number.isInteger(v) || v < 0) bad(`${name} 须非负整数`);
    }
  }

  const evidence = c.evidence ?? [];
  const seen = new Set<string>();
  for (const e of evidence) {
    if (!e.evidenceId) bad('evidenceId 必填');
    if (seen.has(e.evidenceId)) bad(`重复 evidenceId ${e.evidenceId}`);
    seen.add(e.evidenceId);
    if (!['supports', 'opposes', 'neutral'].includes(e.direction)) bad(`未知方向 ${e.direction}`);
    num(e.weight, 'weight');
    if (e.weight <= 0) bad('weight 须为正');
    if (typeof e.included !== 'boolean') bad('included 须布尔');
  }
  const supporting = evidence.filter((e) => e.direction === 'supports');
  const opposing = evidence.filter((e) => e.direction === 'opposes');
  const neutral = evidence.filter((e) => e.direction === 'neutral');
  const included = evidence.filter((e) => e.included);
  const excludedOpposing = opposing.filter((e) => !e.included);
  const unproven = evidence.filter((e) => !e.evidenceRef);
  const w = (list: AutoAcquireConfirmationEvidence[]) => list.reduce((a, e) => a + e.weight, 0);
  const fullDen = w(supporting) + w(opposing);
  const fullSupportRatio = fullDen > 0 ? w(supporting) / fullDen : null;
  const incSup = included.filter((e) => e.direction === 'supports');
  const incOpp = included.filter((e) => e.direction === 'opposes');
  const incDen = w(incSup) + w(incOpp);
  const includedSupportRatio = incDen > 0 ? w(incSup) / incDen : null;
  const cherryPickPremium = fullSupportRatio !== null && includedSupportRatio !== null
    ? includedSupportRatio - fullSupportRatio : null;
  const disconfirmingExclusionRate = opposing.length > 0
    ? excludedOpposing.length / opposing.length : null;
  const claimedDeviation = c.claimedSupportRatio !== undefined && fullSupportRatio !== null
    ? c.claimedSupportRatio - fullSupportRatio : null;
  const searchAsymmetryRatio = c.soughtConfirming !== undefined
    && c.soughtDisconfirming !== undefined && c.soughtDisconfirming > 0
    ? c.soughtConfirming / c.soughtDisconfirming : null;
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  const reasons: string[] = [];
  if (c.overrideApprovalRef && !overrideUsed) reasons.push('自批/他人批准不采信');
  const tol = config.toleranceAbs;
  const bias = claimedDeviation !== null && tol !== undefined && claimedDeviation > tol;
  const excludedOver = disconfirmingExclusionRate !== null
    && config.maxDisconfirmingExclusionRate !== undefined
    && disconfirmingExclusionRate > config.maxDisconfirmingExclusionRate;
  const searchOver = (searchAsymmetryRatio !== null
    && config.maxSearchAsymmetryRatio !== undefined
    && searchAsymmetryRatio > config.maxSearchAsymmetryRatio)
    || (c.soughtConfirming !== undefined && c.soughtConfirming > 0
      && c.soughtDisconfirming === 0);

  let verdict: AutoAcquireConfirmationBiasVerdict;
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) {
    verdict = 'compromised'; reasons.push('摘要变更 compromised 优先');
  } else if (c.legalHold) {
    verdict = 'held-legal'; reasons.push('法律保留恒挡');
  } else if (!c.membershipSwitchRef) {
    verdict = 'membership-switch-missing'; reasons.push('运行须会员开关引用');
  } else if (evidence.length === 0) {
    verdict = 'unknown-no-evidence';
    reasons.push('无证据账,假设有没有被检验过无从核对,不拿信念冒充检验');
  } else if (unproven.length > 0) {
    verdict = 'evidence-unproven';
    reasons.push(`证据 ${unproven.map((e) => e.evidenceId).join('/')} 无引用,不计有效`);
  } else if (opposing.length === 0) {
    verdict = 'one-sided-evidence';
    reasons.push(`在册证据支持 ${supporting.length} 件、中性 ${neutral.length} 件、反证 0 件,没找过反证不许说假设经受住了检验`);
  } else if (c.claimedSupportRatio !== undefined && tol === undefined) {
    verdict = 'tolerance-not-injected';
    reasons.push('容忍带未注入,不拿默认容忍冒充已定');
  } else if (bias && !overrideUsed) {
    verdict = 'confirmation-bias';
    const impersonates = includedSupportRatio !== null
      && Math.abs(c.claimedSupportRatio! - includedSupportRatio) < 1e-12
      && cherryPickPremium !== null && cherryPickPremium > 0;
    reasons.push(`声明支持比 ${c.claimedSupportRatio} 与全账重算 ${fullSupportRatio} 差 ${claimedDeviation} 超容忍带 ${tol}${impersonates ? ',声明恰等于纳入账支持比,把反证排除在外再报高支持' : ''};挑拣溢价 ${cherryPickPremium},反证排除 ${excludedOpposing.length}/${opposing.length} 件`);
  } else if (excludedOver && !overrideUsed) {
    verdict = 'disconfirming-excluded';
    reasons.push(`反证排除率 ${disconfirmingExclusionRate} 超上限 ${config.maxDisconfirmingExclusionRate},被排除反证 ${excludedOpposing.map((e) => e.evidenceId).join('/')},支持纳入 ${incSup.length}/${supporting.length} 件如实登记`);
  } else if (searchOver && !overrideUsed) {
    verdict = 'search-asymmetry';
    reasons.push(c.soughtDisconfirming === 0
      ? `只搜支持 ${c.soughtConfirming} 次、不搜反证 0 次,搜索本身先偏向假设`
      : `搜索不对称比 ${searchAsymmetryRatio} 超上限 ${config.maxSearchAsymmetryRatio}(搜支持 ${c.soughtConfirming}/搜反证 ${c.soughtDisconfirming}),证据池先被搜索喂偏`);
  } else {
    verdict = 'confirmation-valid';
    reasons.push(overrideUsed && (bias || excludedOver || searchOver)
      ? '经指挥官破例采用声明,不冒充确认判定已合规'
      : `证据 ${evidence.length} 件(支持 ${supporting.length}/反对 ${opposing.length}/中性 ${neutral.length}),全账支持比 ${fullSupportRatio},纳入账 ${includedSupportRatio},挑拣溢价 ${cherryPickPremium}${c.claimedSupportRatio === undefined ? ',无声明只报重算' : ',声明与全账重算在容忍带内'}`);
    if (disconfirmingExclusionRate !== null) {
      reasons.push(`反证排除率 ${disconfirmingExclusionRate}、搜索不对称比 ${searchAsymmetryRatio} 如实登记`);
    }
    if (overrideUsed) reasons.push('override-used 指挥官破例露出');
  }
  const passed = enabled && verdict === 'confirmation-valid';
  return {
    jobId: c.jobId, verdict,
    evidenceTotal: evidence.length,
    supportingCount: supporting.length,
    opposingCount: opposing.length,
    neutralCount: neutral.length,
    includedCount: included.length,
    excludedOpposingCount: excludedOpposing.length,
    disconfirmingExclusionRate, fullSupportRatio, includedSupportRatio,
    cherryPickPremium,
    claimedSupportRatio: c.claimedSupportRatio ?? null, claimedDeviation,
    searchAsymmetryRatio,
    overrideUsed, estimateAllowed: passed, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
    reasons,
  };
}

export function summarizeAutoAcquireConfirmationBias(
  cases: AutoAcquireConfirmationBiasCase[],
  config: AutoAcquireConfirmationBiasConfig = {},
  enabled = false,
): AutoAcquireConfirmationBiasSummary {
  if (cases.length === 0) bad('空批不通过');
  const results = cases.map((c) => evaluateAutoAcquireConfirmationBias(c, config, enabled));
  const assets = new Map<string, number>();
  for (const c of cases) assets.set(c.assetRef, (assets.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...assets.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}:${r.fullSupportRatio}`).join('|'));
  const declared = cases[0].declaredFingerprint;
  return {
    jobs: cases.length,
    valid: results.filter((r) => r.verdict === 'confirmation-valid').length,
    biased: results.filter((r) => r.verdict === 'confirmation-bias').length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint,
    fingerprintMatches: declared === undefined ? null : declared === fingerprint,
    duplicateAssets,
    passed: enabled && duplicateAssets.length === 0 && results.every((r) => r.passed),
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireConfirmationBiasEstimateAllowed(
  c: AutoAcquireConfirmationBiasCase,
  config: AutoAcquireConfirmationBiasConfig = {},
  enabled = false,
): AutoAcquireConfirmationBiasResult {
  const r = evaluateAutoAcquireConfirmationBias(c, config, enabled);
  if (!r.estimateAllowed) bad(`确认偏差判定 ${r.verdict} 不许采用声明`);
  return r;
}
