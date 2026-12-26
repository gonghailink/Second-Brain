// 意义引擎自动化选择偏差口径 · 真接线新功能片 (liudi-new-s5w236-1225, 2026-12-25)
//
// 管"样本怎样选进来的,不许冒充全体":与幸存者偏差/基率/可得性
// 分工——幸存者偏差管初始队列中途退出者被剔除,基率管先验多
// 常见,可得性管凭回忆估频率;本片管选择偏差(selection bias)
// 本身:入样概率与被测指标相关时,样本构成偏离总体构成,不加权
// 的样本均值系统性偏离总体均值。只调查愿意答的人、只抓容易抓
// 的源,结论先被"谁进得来"污染。
// - 分层账必须齐:每层总体件数/样本件数/样本均值逐件重算总体
//   占比、样本占比、代表比(样本占比/总体占比)、入样率(样本/
//   总体)。无分层判 unknown-no-evidence;层缺均值判 incomplete;
//   总体有而样本为零判 stratum-unsampled——没采到的层不许用
//   其他层冒充,加权均值恒 null;总体为零而有样本直接抛(样本
//   来自总体之外)。重复 stratumId、件数非非负整数、总体总和
//   或样本总和为零直接抛。
// - 加权与不加权分开重算:总体加权均值 = Σ(总体占比×层样本
//   均值)(事后分层),不加权样本均值 = Σ(样本件数×层均值)/
//   样本总件数,选择偏差量 = 不加权-加权。声明总体均值与加权
//   重算差超容忍带判 selection-bias——声明恰等于不加权均值而
//   加权不同,即拿方便样本冒充全体,逐件点名。容忍带必须注入,
//   未注入判 tolerance-not-injected;无声明只报重算不冒充已核对。
// - 代表性门槛注入才判定:maxRepresentationDeviation 注入时任一
//   层 |代表比-1| 超限判 representation-skew 并点名最偏层;
//   maxInclusionRateRatio 注入时入样率最高/最低比超限同判——
//   入样概率差太远,不加权比较先被选择污染。未注入只登记代表
//   比与入样率比,不垫门槛。
// - 破例唯指挥官:偏差/偏斜仍要采用声明须指挥官批准并露出
//   override-used,自批不采信。运行须会员开关;法律保留恒
//   held-legal。摘要变更 compromised 优先一切;覆盖分母未注入
//   恒 null。一律抽象量,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   estimateAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireSelectionStratum {
  stratumId: string;
  populationCount: number;
  sampleCount: number;
  sampleMean?: number;
}

export interface AutoAcquireSelectionBiasCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  strata?: AutoAcquireSelectionStratum[];
  claimedOverallMean?: number;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireSelectionBiasConfig {
  toleranceAbs?: number;
  maxRepresentationDeviation?: number;
  maxInclusionRateRatio?: number;
  expectedJobs?: number;
}

export type AutoAcquireSelectionBiasVerdict =
  | 'selection-valid'
  | 'selection-bias'
  | 'stratum-unsampled'
  | 'representation-skew'
  | 'tolerance-not-injected'
  | 'incomplete'
  | 'unknown-no-evidence'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised';

export interface AutoAcquireSelectionStratumResult {
  stratumId: string;
  populationShare: number;
  sampleShare: number;
  representationRatio: number | null;
  inclusionRate: number | null;
}

export interface AutoAcquireSelectionBiasResult {
  jobId: string;
  verdict: AutoAcquireSelectionBiasVerdict;
  populationTotal: number | null;
  sampleTotal: number | null;
  weightedMean: number | null;
  unweightedMean: number | null;
  selectionBiasAmount: number | null;
  claimedOverallMean: number | null;
  claimedDeviation: number | null;
  maxRepresentationDeviationObserved: number | null;
  mostSkewedStratum: string | null;
  inclusionRateRatio: number | null;
  unsampledStrata: string[];
  strata: AutoAcquireSelectionStratumResult[];
  overrideUsed: boolean;
  estimateAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireSelectionBiasSummary {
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

export function evaluateAutoAcquireSelectionBias(
  c: AutoAcquireSelectionBiasCase,
  config: AutoAcquireSelectionBiasConfig = {},
  enabled = false,
): AutoAcquireSelectionBiasResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  for (const [k, v] of Object.entries(config)) if (v !== undefined) num(v, k);
  if (config.toleranceAbs !== undefined && config.toleranceAbs < 0) bad('toleranceAbs 不得为负');
  if (config.maxRepresentationDeviation !== undefined && config.maxRepresentationDeviation < 0) {
    bad('maxRepresentationDeviation 不得为负');
  }
  if (config.maxInclusionRateRatio !== undefined && config.maxInclusionRateRatio < 1) {
    bad('maxInclusionRateRatio 不得小于1');
  }
  if (c.claimedOverallMean !== undefined) num(c.claimedOverallMean, 'claimedOverallMean');

  const strata = c.strata ?? [];
  const seen = new Set<string>();
  for (const s of strata) {
    if (!s.stratumId) bad('stratumId 必填');
    if (seen.has(s.stratumId)) bad(`重复 stratumId ${s.stratumId}`);
    seen.add(s.stratumId);
    for (const [name, v] of [['populationCount', s.populationCount], ['sampleCount', s.sampleCount]] as const) {
      num(v, name);
      if (!Number.isInteger(v) || v < 0) bad(`${name} 须非负整数`);
    }
    if (s.sampleMean !== undefined) num(s.sampleMean, 'sampleMean');
    if (s.populationCount === 0 && s.sampleCount > 0) bad(`层 ${s.stratumId} 总体为零而有样本,样本来自总体之外`);
    if (s.sampleCount > s.populationCount) bad(`层 ${s.stratumId} 样本数不得超总体数`);
  }
  const hasStrata = strata.length > 0;
  const populationTotal = hasStrata ? strata.reduce((a, s) => a + s.populationCount, 0) : null;
  const sampleTotal = hasStrata ? strata.reduce((a, s) => a + s.sampleCount, 0) : null;
  if (hasStrata && populationTotal === 0) bad('总体总和为零无分母');
  if (hasStrata && sampleTotal === 0) bad('样本总和为零无样本');

  const reasons: string[] = [];
  const unsampledStrata = strata.filter((s) => s.populationCount > 0 && s.sampleCount === 0)
    .map((s) => s.stratumId);
  const missingMean = strata.some((s) => s.sampleCount > 0 && s.sampleMean === undefined);
  const stratumResults: AutoAcquireSelectionStratumResult[] = hasStrata
    ? strata.map((s) => {
      const populationShare = s.populationCount / populationTotal!;
      const sampleShare = s.sampleCount / sampleTotal!;
      return {
        stratumId: s.stratumId,
        populationShare,
        sampleShare,
        representationRatio: populationShare > 0 ? sampleShare / populationShare : null,
        inclusionRate: s.populationCount > 0 ? s.sampleCount / s.populationCount : null,
      };
    })
    : [];
  const deviations = stratumResults
    .filter((r) => r.representationRatio !== null)
    .map((r) => ({ id: r.stratumId, dev: Math.abs(r.representationRatio! - 1) }));
  const maxDev = deviations.length ? Math.max(...deviations.map((d) => d.dev)) : null;
  const mostSkewed = deviations.length
    ? deviations.reduce((a, b) => (b.dev > a.dev ? b : a)).id : null;
  const inclusionRates = stratumResults.map((r) => r.inclusionRate).filter((v): v is number => v !== null && v > 0);
  const inclusionRateRatio = inclusionRates.length >= 2
    ? Math.max(...inclusionRates) / Math.min(...inclusionRates) : null;
  const canWeight = hasStrata && unsampledStrata.length === 0 && !missingMean;
  const weightedMean = canWeight
    ? strata.reduce((a, s) => a + (s.populationCount / populationTotal!) * s.sampleMean!, 0)
    : null;
  const unweightedMean = hasStrata && !missingMean
    ? strata.reduce((a, s) => a + s.sampleCount * (s.sampleMean ?? 0), 0) / sampleTotal!
    : null;
  const selectionBiasAmount = weightedMean !== null && unweightedMean !== null
    ? unweightedMean - weightedMean : null;
  const claimedDeviation = c.claimedOverallMean !== undefined && weightedMean !== null
    ? c.claimedOverallMean - weightedMean : null;
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  if (c.overrideApprovalRef && !overrideUsed) reasons.push('自批/他人批准不采信');
  const tol = config.toleranceAbs;
  const bias = claimedDeviation !== null && tol !== undefined && Math.abs(claimedDeviation) > tol;
  const skew = (maxDev !== null && config.maxRepresentationDeviation !== undefined
    && maxDev > config.maxRepresentationDeviation)
    || (inclusionRateRatio !== null && config.maxInclusionRateRatio !== undefined
      && inclusionRateRatio > config.maxInclusionRateRatio);

  let verdict: AutoAcquireSelectionBiasVerdict;
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) {
    verdict = 'compromised'; reasons.push('摘要变更 compromised 优先');
  } else if (c.legalHold) {
    verdict = 'held-legal'; reasons.push('法律保留恒挡');
  } else if (!c.membershipSwitchRef) {
    verdict = 'membership-switch-missing'; reasons.push('运行须会员开关引用');
  } else if (!hasStrata) {
    verdict = 'unknown-no-evidence';
    reasons.push('无分层账,样本怎样选进来无从核对,不拿样本均值冒充全体');
  } else if (missingMean) {
    verdict = 'incomplete';
    reasons.push('有样本的层缺样本均值,加权/不加权均无从重算');
  } else if (c.claimedOverallMean !== undefined && tol === undefined) {
    verdict = 'tolerance-not-injected';
    reasons.push('容忍带未注入,不拿默认容忍冒充已定');
  } else if (unsampledStrata.length > 0 && !overrideUsed) {
    verdict = 'stratum-unsampled';
    reasons.push(`层 ${unsampledStrata.join('/')} 总体在册而样本为零,加权均值恒 null,不许用其他层冒充没采到的层;不加权均值 ${unweightedMean} 只代表采到的部分`);
  } else if (bias && !overrideUsed) {
    verdict = 'selection-bias';
    const impersonates = c.claimedOverallMean === unweightedMean
      && selectionBiasAmount !== null && selectionBiasAmount !== 0;
    reasons.push(`声明总体均值 ${c.claimedOverallMean} 与总体加权重算 ${weightedMean} 差 ${claimedDeviation} 超容忍带 ${tol}${impersonates ? ',声明恰等于不加权样本均值,拿方便样本冒充全体' : ''};选择偏差量 ${selectionBiasAmount},最偏层 ${mostSkewed} 代表偏差 ${maxDev}`);
  } else if (skew && !overrideUsed) {
    verdict = 'representation-skew';
    reasons.push(`样本构成偏离总体:最偏层 ${mostSkewed} 代表偏差 ${maxDev}(上限 ${config.maxRepresentationDeviation ?? '未注入'}),入样率比 ${inclusionRateRatio}(上限 ${config.maxInclusionRateRatio ?? '未注入'}),不加权比较先被选择污染`);
  } else {
    verdict = 'selection-valid';
    reasons.push(overrideUsed && (unsampledStrata.length > 0 || bias || skew)
      ? '经指挥官破例采用声明,不冒充选择判定已合规'
      : `总体 ${populationTotal} 样本 ${sampleTotal},加权均值 ${weightedMean},不加权 ${unweightedMean},选择偏差量 ${selectionBiasAmount}${c.claimedOverallMean === undefined ? ',无声明只报重算' : ',声明与加权重算在容忍带内'}`);
    if (maxDev !== null) reasons.push(`最大代表偏差 ${maxDev}(层 ${mostSkewed}),入样率比 ${inclusionRateRatio} 如实登记`);
    if (overrideUsed) reasons.push('override-used 指挥官破例露出');
  }
  const passed = enabled && verdict === 'selection-valid';
  return {
    jobId: c.jobId, verdict, populationTotal, sampleTotal,
    weightedMean, unweightedMean, selectionBiasAmount,
    claimedOverallMean: c.claimedOverallMean ?? null, claimedDeviation,
    maxRepresentationDeviationObserved: maxDev, mostSkewedStratum: mostSkewed,
    inclusionRateRatio, unsampledStrata, strata: stratumResults,
    overrideUsed, estimateAllowed: passed, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
    reasons,
  };
}

export function summarizeAutoAcquireSelectionBias(
  cases: AutoAcquireSelectionBiasCase[],
  config: AutoAcquireSelectionBiasConfig = {},
  enabled = false,
): AutoAcquireSelectionBiasSummary {
  if (cases.length === 0) bad('空批不通过');
  const results = cases.map((c) => evaluateAutoAcquireSelectionBias(c, config, enabled));
  const assets = new Map<string, number>();
  for (const c of cases) assets.set(c.assetRef, (assets.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...assets.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}:${r.weightedMean}`).join('|'));
  const declared = cases[0].declaredFingerprint;
  return {
    jobs: cases.length,
    valid: results.filter((r) => r.verdict === 'selection-valid').length,
    biased: results.filter((r) => r.verdict === 'selection-bias').length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint,
    fingerprintMatches: declared === undefined ? null : declared === fingerprint,
    duplicateAssets,
    passed: enabled && duplicateAssets.length === 0 && results.every((r) => r.passed),
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireSelectionBiasEstimateAllowed(
  c: AutoAcquireSelectionBiasCase,
  config: AutoAcquireSelectionBiasConfig = {},
  enabled = false,
): AutoAcquireSelectionBiasResult {
  const r = evaluateAutoAcquireSelectionBias(c, config, enabled);
  if (!r.estimateAllowed) bad(`选择偏差判定 ${r.verdict} 不许采用声明`);
  return r;
}
