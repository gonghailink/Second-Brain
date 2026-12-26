// 意义引擎自动化过度自信口径 · 真接线新功能片 (liudi-new-s5w239-1225, 2026-12-25)
//
// 管"自信不许冒充准确":与确认偏差/事后偏差/基率分工——
// 确认偏差管证据挑拣,事后偏差管回忆挪移,基率管先验多常见;
// 本片管过度自信(overconfidence)本身,三张脸分开记账:
// 过高估计(overestimation:自评水平高于实测)、过高定位
// (overplacement:自评名次高于实测名次)、过度精确
// (overprecision:自报区间太窄,真实值落入率远低于名义水平)。
// 自信高不是问题,自信与命中对不上才是:校准好的高自信照常
// 有效,校准差的高自信把风险估小、把把握估大。
// - 校准逐件重算:每条预测带自报置信度(0..1)与事后对错,
//   平均置信度-实际命中率=校准间隙;间隙超注入容忍带判
//   overconfident 并报间隙,低于负带判 underconfident(过度
//   谨慎同样登记不藏),带内判 calibrated。容忍带必须注入,
//   未注入判 tolerance-not-injected,不垫默认。
// - 样本门必须注入:预测条数低于注入下限判
//   insufficient-sample——几条全对不冒充校准良好;下限未注入
//   同样不判定。无预测判 unknown-no-evidence;预测无证据引用
//   判 forecast-unproven,自报命中不冒充实测命中。
// - 过度精确单列:自报区间名义水平(如90%)与真实落入率
//   重算对版,名义-落入超容忍带判 overprecision;区间条数
//   同受样本门约束,未报区间只登记不判定,不拿校准账冒充
//   精确账,也不拿精确账冲抵校准账。
// - 过高定位单列:自评百分位与实测百分位逐件登记,差超
//   容忍带(百分位口径0..1)判 overplacement;未报只登记。
// - Brier 分逐件重算登记(置信度与对错的均方差),越小越
//   好;声明命中率/Brier 与重算不符判 claim-mismatch,
//   不许挑好看的数报。极端自信(全报1.0)而有错,间隙照常
//   露出不截断。
// - 破例唯指挥官:校准差仍要采用须指挥官批准并露出
//   override-used,自批不采信。运行须会员开关;法律保留恒
//   held-legal。摘要变更 compromised 优先一切;覆盖分母未注入
//   恒 null。一律抽象量,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   estimateAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireOverconfidenceForecast {
  confidence: number;
  correct: boolean;
  evidenceRef?: string;
}

export interface AutoAcquireOverconfidenceInterval {
  nominalLevel: number;
  contained: boolean;
  evidenceRef?: string;
}

export interface AutoAcquireOverconfidenceCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  forecasts?: AutoAcquireOverconfidenceForecast[];
  intervals?: AutoAcquireOverconfidenceInterval[];
  claimedAccuracy?: number;
  claimedBrier?: number;
  selfRatedPercentile?: number;
  measuredPercentile?: number;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireOverconfidenceConfig {
  tolerance?: number;
  minForecasts?: number;
  expectedJobs?: number;
}

export type AutoAcquireOverconfidenceVerdict =
  | 'calibrated'
  | 'overconfident'
  | 'underconfident'
  | 'overprecision'
  | 'overplacement'
  | 'claim-mismatch'
  | 'forecast-unproven'
  | 'insufficient-sample'
  | 'tolerance-not-injected'
  | 'unknown-no-evidence'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised';

export interface AutoAcquireOverconfidenceResult {
  jobId: string;
  verdict: AutoAcquireOverconfidenceVerdict;
  forecasts: number;
  meanConfidence: number | null;
  accuracy: number | null;
  calibrationGap: number | null;
  brier: number | null;
  intervalCount: number;
  nominalLevel: number | null;
  coverageRate: number | null;
  precisionGap: number | null;
  placementGap: number | null;
  overrideUsed: boolean;
  estimateAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireOverconfidenceSummary {
  jobs: number;
  valid: number;
  overconfident: number;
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
function unit(v: number, name: string): number {
  num(v, name);
  if (v < 0 || v > 1) bad(`${name} 须在0..1`);
  return v;
}
function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

export function evaluateAutoAcquireOverconfidence(
  c: AutoAcquireOverconfidenceCase,
  config: AutoAcquireOverconfidenceConfig = {},
  enabled = false,
): AutoAcquireOverconfidenceResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  if (config.tolerance !== undefined) {
    num(config.tolerance, 'tolerance');
    if (config.tolerance < 0 || config.tolerance > 1) bad('tolerance 须在0..1');
  }
  if (config.minForecasts !== undefined) {
    num(config.minForecasts, 'minForecasts');
    if (!Number.isInteger(config.minForecasts) || config.minForecasts < 1) bad('minForecasts 须正整数');
  }
  if (config.expectedJobs !== undefined) num(config.expectedJobs, 'expectedJobs');
  const forecasts = c.forecasts ?? [];
  const intervals = c.intervals ?? [];
  for (const f of forecasts) {
    unit(f.confidence, 'confidence');
    if (typeof f.correct !== 'boolean') bad('correct 须布尔');
    if (f.evidenceRef && FORBIDDEN.test(f.evidenceRef)) bad('凭证字段恒挡');
  }
  for (const iv of intervals) {
    unit(iv.nominalLevel, 'nominalLevel');
    if (typeof iv.contained !== 'boolean') bad('contained 须布尔');
    if (iv.evidenceRef && FORBIDDEN.test(iv.evidenceRef)) bad('凭证字段恒挡');
  }
  if (c.claimedAccuracy !== undefined) unit(c.claimedAccuracy, 'claimedAccuracy');
  if (c.claimedBrier !== undefined) unit(c.claimedBrier, 'claimedBrier');
  if (c.selfRatedPercentile !== undefined) unit(c.selfRatedPercentile, 'selfRatedPercentile');
  if (c.measuredPercentile !== undefined) unit(c.measuredPercentile, 'measuredPercentile');

  const reasons: string[] = [];
  const n = forecasts.length;
  const meanConfidence = n ? forecasts.reduce((s, f) => s + f.confidence, 0) / n : null;
  const accuracy = n ? forecasts.filter((f) => f.correct).length / n : null;
  const calibrationGap = n ? meanConfidence! - accuracy! : null;
  const brier = n
    ? forecasts.reduce((s, f) => s + (f.confidence - (f.correct ? 1 : 0)) ** 2, 0) / n
    : null;
  const m = intervals.length;
  const nominalLevel = m ? intervals.reduce((s, iv) => s + iv.nominalLevel, 0) / m : null;
  const coverageRate = m ? intervals.filter((iv) => iv.contained).length / m : null;
  const precisionGap = m ? nominalLevel! - coverageRate! : null;
  const placementGap = c.selfRatedPercentile !== undefined && c.measuredPercentile !== undefined
    ? c.selfRatedPercentile - c.measuredPercentile
    : null;
  const unproven = forecasts.some((f) => !f.evidenceRef)
    || intervals.some((iv) => !iv.evidenceRef);
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  if (c.overrideApprovalRef && !overrideUsed) reasons.push('自批/他人批准不采信');
  const tol = config.tolerance;
  const claimMismatch = tol !== undefined && (
    (c.claimedAccuracy !== undefined && accuracy !== null
      && Math.abs(c.claimedAccuracy - accuracy) > tol)
    || (c.claimedBrier !== undefined && brier !== null
      && Math.abs(c.claimedBrier - brier) > tol));

  let verdict: AutoAcquireOverconfidenceVerdict;
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) {
    verdict = 'compromised'; reasons.push('摘要变更 compromised 优先');
  } else if (c.legalHold) {
    verdict = 'held-legal'; reasons.push('法律保留恒挡');
  } else if (!c.membershipSwitchRef) {
    verdict = 'membership-switch-missing'; reasons.push('运行须会员开关引用');
  } else if (n === 0 && m === 0 && placementGap === null) {
    verdict = 'unknown-no-evidence';
    reasons.push('预测/区间/定位全无,过度自信无从判读,不垫数');
  } else if (unproven) {
    verdict = 'forecast-unproven';
    reasons.push('预测或区间缺证据引用,自报命中不冒充实测命中');
  } else if (tol === undefined || config.minForecasts === undefined) {
    verdict = 'tolerance-not-injected';
    reasons.push('容忍带或样本下限未注入,不拿默认门槛冒充已定');
  } else if ((n > 0 && n < config.minForecasts) || (m > 0 && m < config.minForecasts)) {
    verdict = 'insufficient-sample';
    reasons.push(`预测 ${n} 条/区间 ${m} 条低于样本下限 ${config.minForecasts},几条全对不冒充校准良好`);
  } else if (claimMismatch && !overrideUsed) {
    verdict = 'claim-mismatch';
    reasons.push(`声明命中率/Brier 与重算(命中率 ${accuracy},Brier ${brier})差超容忍带 ${tol},不许挑好看的数报`);
  } else if (calibrationGap !== null && calibrationGap > tol && !overrideUsed) {
    verdict = 'overconfident';
    reasons.push(`平均置信度 ${meanConfidence} 高于实际命中率 ${accuracy},校准间隙 ${calibrationGap} 超容忍带 ${tol},自信不冒充准确`);
  } else if (precisionGap !== null && precisionGap > tol && !overrideUsed) {
    verdict = 'overprecision';
    reasons.push(`区间名义水平 ${nominalLevel} 而真实落入率 ${coverageRate},精确间隙 ${precisionGap} 超容忍带 ${tol},区间太窄冒充把握大`);
  } else if (placementGap !== null && placementGap > tol && !overrideUsed) {
    verdict = 'overplacement';
    reasons.push(`自评百分位 ${c.selfRatedPercentile} 高于实测 ${c.measuredPercentile},定位间隙 ${placementGap} 超容忍带 ${tol}`);
  } else if (calibrationGap !== null && calibrationGap < -tol && !overrideUsed) {
    verdict = 'underconfident';
    reasons.push(`平均置信度 ${meanConfidence} 低于实际命中率 ${accuracy},校准间隙 ${calibrationGap} 低于负容忍带,过度谨慎如实登记`);
  } else {
    verdict = 'calibrated';
    reasons.push(overrideUsed
      ? '经指挥官破例采用,不冒充校准判定已合规'
      : `校准间隙 ${calibrationGap} 在容忍带 ${tol} 内,Brier ${brier}`);
    if (precisionGap !== null) reasons.push(`区间精确间隙 ${precisionGap} 如实登记`);
    if (placementGap !== null) reasons.push(`定位间隙 ${placementGap} 如实登记`);
    if (overrideUsed) reasons.push('override-used 指挥官破例露出');
  }
  const passed = enabled && verdict === 'calibrated';
  return {
    jobId: c.jobId, verdict, forecasts: n, meanConfidence, accuracy,
    calibrationGap, brier, intervalCount: m, nominalLevel, coverageRate,
    precisionGap, placementGap, overrideUsed,
    estimateAllowed: passed, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
    reasons,
  };
}

export function summarizeAutoAcquireOverconfidence(
  cases: AutoAcquireOverconfidenceCase[],
  config: AutoAcquireOverconfidenceConfig = {},
  enabled = false,
): AutoAcquireOverconfidenceSummary {
  if (cases.length === 0) bad('空批不通过');
  const results = cases.map((c) => evaluateAutoAcquireOverconfidence(c, config, enabled));
  const assets = new Map<string, number>();
  for (const c of cases) assets.set(c.assetRef, (assets.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...assets.entries()].filter(([, k]) => k > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}:${r.calibrationGap}`).join('|'));
  const declared = cases[0].declaredFingerprint;
  return {
    jobs: cases.length,
    valid: results.filter((r) => r.verdict === 'calibrated').length,
    overconfident: results.filter((r) => r.verdict === 'overconfident').length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint,
    fingerprintMatches: declared === undefined ? null : declared === fingerprint,
    duplicateAssets,
    passed: enabled && duplicateAssets.length === 0 && results.every((r) => r.passed),
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireOverconfidenceEstimateAllowed(
  c: AutoAcquireOverconfidenceCase,
  config: AutoAcquireOverconfidenceConfig = {},
  enabled = false,
): AutoAcquireOverconfidenceResult {
  const r = evaluateAutoAcquireOverconfidence(c, config, enabled);
  if (!r.estimateAllowed) bad(`过度自信判定 ${r.verdict} 不许采用估计`);
  return r;
}
