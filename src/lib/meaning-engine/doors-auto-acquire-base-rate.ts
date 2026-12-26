// 意义引擎自动化基率口径 · 真接线新功能片 (liudi-new-s5w232-1225, 2026-12-25)
//
// 管"先验有多常见":与可得性/锚定/期望值分工——可得性管凭回忆
// 估频率偏没偏,锚定管起点拖没拖住终估,期望值管概率加权平均;
// 本片管基率(base rate)本身:信号再强,后验也必须乘先验,
// 拿灵敏度当后验、拿五五开先验冒充真实先验,就是基率忽视。
// - 先验必须有分母与证据:阳性件数/总件数两件注入重算先验,
//   或注入先验率并带证据引用;两者都给须对版。缺先验判
//   prior-missing 不垫五五开,无证据判 prior-unproven 不采信,
//   阳性超总数/率越界[0,1]直接抛。先验样本下限注入才判
//   thin-prior,未注入只登记不判定。
// - 后验逐件重算:后验=灵敏度·先验/(灵敏度·先验+误报率·
//   (1-先验)),先验赔率/似然比/后验赔率一并重算登记;误报率
//   为零似然比恒 null 不冒充无穷。灵敏度/误报率缺一判
//   likelihood-missing,不拿信号强度冒充后验。先验为 0/1 或
//   分母为零判 degenerate-prior,极端先验不冒充已更新。
// - 基率忽视识别:声明后验与重算后验差超容忍带、却与五五开
//   先验的朴素后验对版,判 base-rate-neglected——算式里根本
//   没放真实先验;差超带又不对版朴素值判 posterior-mismatch。
//   容忍带必须注入,未注入判 tolerance-not-injected 不拿默认
//   容忍冒充已定;无声明后验只报重算后验不冒充已核对。
// - 参考类对版:先验参考类与应用参考类两件注入且全等才算同
//   类先验,异类判 reference-class-mismatch——拿别的人群基率
//   套本资产不采信;缺一判 incomplete 不垫同类。
// - 先验时效:先验时刻在未来直接抛;最大先验年龄注入才判
//   prior-stale,未注入只登记年龄不判定,旧基率不冒充现行。
// - 破例唯指挥官:忽视/不符/异类/薄样本/过期仍要采用后验须
//   指挥官批准并露出 override-used,自批不采信。运行须会员
//   开关;法律保留恒 held-legal。摘要变更 compromised 优先
//   一切;覆盖分母未注入恒 null。一律抽象占比,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   posteriorAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireBaseRateCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  priorPositiveCount?: number;
  priorTotalCount?: number;
  priorRate?: number;
  priorEvidenceRef?: string;
  priorReferenceClassRef?: string;
  appliedReferenceClassRef?: string;
  priorAsOf?: string;
  sensitivity?: number;
  falsePositiveRate?: number;
  claimedPosterior?: number;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireBaseRateConfig {
  toleranceShare?: number;
  minPriorTotalCount?: number;
  maxPriorAgeSeconds?: number;
  expectedJobs?: number;
}

export type AutoAcquireBaseRateVerdict =
  | 'base-rate-applied'
  | 'base-rate-neglected'
  | 'posterior-mismatch'
  | 'prior-mismatch'
  | 'prior-missing'
  | 'prior-unproven'
  | 'thin-prior'
  | 'prior-stale'
  | 'likelihood-missing'
  | 'reference-class-mismatch'
  | 'degenerate-prior'
  | 'tolerance-not-injected'
  | 'incomplete'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised';

export interface AutoAcquireBaseRateResult {
  jobId: string;
  verdict: AutoAcquireBaseRateVerdict;
  priorRate: number | null;
  priorOdds: number | null;
  likelihoodRatio: number | null;
  posterior: number | null;
  naivePosterior: number | null;
  posteriorOdds: number | null;
  claimedPosterior: number | null;
  posteriorDeviation: number | null;
  priorAgeSeconds: number | null;
  overrideUsed: boolean;
  posteriorAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireBaseRateSummary {
  jobs: number;
  applied: number;
  neglected: number;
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
function rate(v: number | undefined, name: string): void {
  if (v === undefined) return;
  num(v, name);
  if (v < 0 || v > 1) bad(`${name} 越界[0,1]`);
}
function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

export function evaluateAutoAcquireBaseRate(
  c: AutoAcquireBaseRateCase,
  config: AutoAcquireBaseRateConfig = {},
  enabled = false,
): AutoAcquireBaseRateResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  const nowMs = Date.parse(c.now);
  if (!Number.isFinite(nowMs)) bad('now 非法');
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  if (c.priorEvidenceRef && FORBIDDEN.test(c.priorEvidenceRef)) bad('凭证字段恒挡');
  for (const [k, v] of Object.entries(config)) if (v !== undefined) num(v, k);
  if (config.toleranceShare !== undefined && config.toleranceShare < 0) bad('toleranceShare 不得为负');
  if (config.minPriorTotalCount !== undefined
    && (!Number.isInteger(config.minPriorTotalCount) || config.minPriorTotalCount < 0)) {
    bad('minPriorTotalCount 须非负整数');
  }
  if (config.maxPriorAgeSeconds !== undefined && config.maxPriorAgeSeconds < 0) bad('maxPriorAgeSeconds 不得为负');
  rate(c.priorRate, 'priorRate');
  rate(c.sensitivity, 'sensitivity');
  rate(c.falsePositiveRate, 'falsePositiveRate');
  rate(c.claimedPosterior, 'claimedPosterior');
  if (c.priorPositiveCount !== undefined
    && (!Number.isInteger(c.priorPositiveCount) || c.priorPositiveCount < 0)) bad('priorPositiveCount 须非负整数');
  if (c.priorTotalCount !== undefined
    && (!Number.isInteger(c.priorTotalCount) || c.priorTotalCount < 0)) bad('priorTotalCount 须非负整数');
  if (c.priorPositiveCount !== undefined && c.priorTotalCount !== undefined
    && c.priorPositiveCount > c.priorTotalCount) bad('先验阳性件数超总件数');
  let priorAgeSeconds: number | null = null;
  if (c.priorAsOf !== undefined) {
    const asOfMs = Date.parse(c.priorAsOf);
    if (!Number.isFinite(asOfMs)) bad('priorAsOf 非法');
    if (asOfMs > nowMs) bad('priorAsOf 在未来');
    priorAgeSeconds = (nowMs - asOfMs) / 1000;
  }

  const reasons: string[] = [];
  const countPrior = c.priorPositiveCount !== undefined && c.priorTotalCount !== undefined
    && c.priorTotalCount > 0 ? c.priorPositiveCount / c.priorTotalCount : null;
  const prior = countPrior ?? c.priorRate ?? null;
  const priorConflict = countPrior !== null && c.priorRate !== undefined
    && Math.abs(countPrior - c.priorRate) > 1e-9;
  const priorOdds = prior !== null && prior > 0 && prior < 1 ? prior / (1 - prior) : null;
  const likelihoodRatio = c.sensitivity !== undefined && c.falsePositiveRate !== undefined
    && c.falsePositiveRate > 0 ? c.sensitivity / c.falsePositiveRate : null;
  let posterior: number | null = null;
  let naivePosterior: number | null = null;
  if (prior !== null && c.sensitivity !== undefined && c.falsePositiveRate !== undefined) {
    const denom = c.sensitivity * prior + c.falsePositiveRate * (1 - prior);
    posterior = denom > 0 ? (c.sensitivity * prior) / denom : null;
    const naiveDenom = c.sensitivity + c.falsePositiveRate;
    naivePosterior = naiveDenom > 0 ? c.sensitivity / naiveDenom : null;
  }
  const posteriorOdds = posterior !== null && posterior > 0 && posterior < 1
    ? posterior / (1 - posterior) : null;
  const deviation = c.claimedPosterior !== undefined && posterior !== null
    ? c.claimedPosterior - posterior : null;
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  if (c.overrideApprovalRef && !overrideUsed) reasons.push('自批/他人批准不采信');
  const tol = config.toleranceShare;
  const neglected = deviation !== null && tol !== undefined && Math.abs(deviation) > tol
    && naivePosterior !== null && c.claimedPosterior !== undefined
    && Math.abs(c.claimedPosterior - naivePosterior) <= tol;
  const mismatch = deviation !== null && tol !== undefined && Math.abs(deviation) > tol && !neglected;
  const referenceMismatch = Boolean(c.priorReferenceClassRef && c.appliedReferenceClassRef
    && c.priorReferenceClassRef !== c.appliedReferenceClassRef);
  const thin = config.minPriorTotalCount !== undefined && c.priorTotalCount !== undefined
    && c.priorTotalCount < config.minPriorTotalCount;
  const stale = priorAgeSeconds !== null && config.maxPriorAgeSeconds !== undefined
    && priorAgeSeconds > config.maxPriorAgeSeconds;

  let verdict: AutoAcquireBaseRateVerdict;
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) {
    verdict = 'compromised'; reasons.push('摘要变更 compromised 优先');
  } else if (c.legalHold) {
    verdict = 'held-legal'; reasons.push('法律保留恒挡');
  } else if (!c.membershipSwitchRef) {
    verdict = 'membership-switch-missing'; reasons.push('运行须会员开关引用');
  } else if (prior === null) {
    verdict = 'prior-missing';
    reasons.push('先验阳性/总件数未齐且先验率未注入,不垫五五开先验');
  } else if (priorConflict) {
    verdict = 'prior-mismatch';
    reasons.push(`计数先验 ${countPrior} 与注入先验率 ${c.priorRate} 对不上`);
  } else if (!c.priorEvidenceRef) {
    verdict = 'prior-unproven'; reasons.push('先验无证据引用,不采信');
  } else if (!c.priorReferenceClassRef || !c.appliedReferenceClassRef) {
    verdict = 'incomplete'; reasons.push('先验/应用参考类未齐,不垫同类');
  } else if (c.sensitivity === undefined || c.falsePositiveRate === undefined) {
    verdict = 'likelihood-missing';
    reasons.push('灵敏度/误报率未齐,不拿信号强度冒充后验');
  } else if (prior === 0 || prior === 1 || posterior === null) {
    verdict = 'degenerate-prior';
    reasons.push(`先验 ${prior} 极端或后验分母为零,信号更新无从谈起`);
  } else if (c.claimedPosterior !== undefined && tol === undefined) {
    verdict = 'tolerance-not-injected';
    reasons.push('容忍带未注入,不拿默认容忍冒充已定');
  } else if (referenceMismatch && !overrideUsed) {
    verdict = 'reference-class-mismatch';
    reasons.push(`先验参考类 ${c.priorReferenceClassRef} 与应用参考类 ${c.appliedReferenceClassRef} 异类,别的人群基率不套本资产`);
  } else if (neglected && !overrideUsed) {
    verdict = 'base-rate-neglected';
    reasons.push(`声明后验 ${c.claimedPosterior} 对版五五开朴素后验 ${naivePosterior},真实先验 ${prior} 下后验应为 ${posterior},算式没放基率`);
  } else if (mismatch && !overrideUsed) {
    verdict = 'posterior-mismatch';
    reasons.push(`声明后验 ${c.claimedPosterior} 与重算后验 ${posterior} 差 ${deviation} 超容忍带 ${tol}`);
  } else if (thin && !overrideUsed) {
    verdict = 'thin-prior';
    reasons.push(`先验总件数 ${c.priorTotalCount} 低于注入下限 ${config.minPriorTotalCount},薄样本基率不稳`);
  } else if (stale && !overrideUsed) {
    verdict = 'prior-stale';
    reasons.push(`先验年龄 ${priorAgeSeconds}s 超注入上限 ${config.maxPriorAgeSeconds}s,旧基率不冒充现行`);
  } else {
    verdict = 'base-rate-applied';
    reasons.push(overrideUsed && (referenceMismatch || neglected || mismatch || thin || stale)
      ? '经指挥官破例采用后验,不冒充基率已正确应用'
      : c.claimedPosterior === undefined
        ? `先验 ${prior} 经信号更新后验 ${posterior},无声明后验只报重算不冒充已核对`
        : `声明后验与重算后验 ${posterior} 差 ${deviation} 在容忍带 ${tol} 内,基率已进入算式`);
    if (overrideUsed) reasons.push('override-used 指挥官破例露出');
  }
  const passed = enabled && verdict === 'base-rate-applied';
  return {
    jobId: c.jobId, verdict,
    priorRate: prior, priorOdds, likelihoodRatio,
    posterior, naivePosterior, posteriorOdds,
    claimedPosterior: c.claimedPosterior ?? null,
    posteriorDeviation: deviation,
    priorAgeSeconds,
    overrideUsed, posteriorAllowed: passed, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
    reasons,
  };
}

export function summarizeAutoAcquireBaseRate(
  cases: AutoAcquireBaseRateCase[],
  config: AutoAcquireBaseRateConfig = {},
  enabled = false,
): AutoAcquireBaseRateSummary {
  if (cases.length === 0) bad('空批不通过');
  const results = cases.map((c) => evaluateAutoAcquireBaseRate(c, config, enabled));
  const assets = new Map<string, number>();
  for (const c of cases) assets.set(c.assetRef, (assets.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...assets.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}:${r.posterior}`).join('|'));
  const declared = cases[0].declaredFingerprint;
  return {
    jobs: cases.length,
    applied: results.filter((r) => r.verdict === 'base-rate-applied').length,
    neglected: results.filter((r) => r.verdict === 'base-rate-neglected').length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint,
    fingerprintMatches: declared === undefined ? null : declared === fingerprint,
    duplicateAssets,
    passed: enabled && duplicateAssets.length === 0 && results.every((r) => r.passed),
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireBaseRatePosteriorAllowed(
  c: AutoAcquireBaseRateCase,
  config: AutoAcquireBaseRateConfig = {},
  enabled = false,
): AutoAcquireBaseRateResult {
  const r = evaluateAutoAcquireBaseRate(c, config, enabled);
  if (!r.posteriorAllowed) bad(`基率判定 ${r.verdict} 不许采用后验`);
  return r;
}
