// 意义引擎自动化风险调整口径 · 真接线新功能片 (liudi-new-s5w224-1225, 2026-12-25)
//
// 管"扣掉风险后这条路还值多少":与期望值分工——期望值管
// 概率加权平均本身;机会成本管放弃的最好备选;边际管再跑
// 一轮增量;本片管风险调整:同样的期望值,散布越大、亏损
// 尾巴越重,扣掉风险溢价后剩下的确定性等值越低。
// - 情景逐件过门:无证据情景排除点名,排除后概率和不足一
//   判 prob-sum-mismatch,不把剩余冒充全集;概率须 [0,1],
//   缺概率/缺净收益判 incomplete 不垫。
// - 风险厌恶系数 λ 与基准收益必须注入:未注入判 incomplete,
//   不拿默认 λ 冒充已定风险偏好。确定性等值 CE = EV − λ·σ,
//   风险溢价 = λ·σ 逐件重算;λ 负数直接抛(爱风险不冒充
//   风险调整),λ=0 时 CE=EV 必须露出 risk-neutral 明标。
// - 比值分账:风险调整比 = (EV − 基准)/σ,σ=0 恒 null 不冒充
//   无穷好;下行偏差只算低于基准的情景,下行比同理分母零
//   恒 null。声明 CE/比值与重算不符判 mismatch 不采信。
// - 门槛注入才判:CE 下限、风险调整比下限、风险溢价占
//   |EV| 比上限、亏损概率上限,未注入不判定不垫;CE 非正
//   判 negative-certainty-equivalent,破例唯指挥官并露出
//   override-used,自批不采信。
// - 运行须会员开关;法律保留恒 held-legal;摘要变更
//   compromised 优先;覆盖分母未注入恒 null;重复情景/
//   凭证字段/坏配置直接抛。抽象单位 price=null,不写死
//   价格;概率与 λ 是注入估计不冒充真频率/真偏好。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   runAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireRiskAdjustedScenario {
  ref: string;
  probability?: number | null;
  netUnits?: number | null;
  evidenceRef?: string;
}

export interface AutoAcquireRiskAdjustedCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  scenarios?: AutoAcquireRiskAdjustedScenario[];
  declaredCertaintyEquivalentUnits?: number | null;
  declaredRiskAdjustedRatio?: number | null;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireRiskAdjustedConfig {
  riskAversionLambda?: number;
  benchmarkUnits?: number;
  minCertaintyEquivalentUnits?: number;
  minRiskAdjustedRatio?: number;
  maxRiskPremiumShare?: number;
  maxDownsideProbability?: number;
  probabilityTolerance?: number;
  expectedJobs?: number;
}

export type AutoAcquireRiskAdjustedVerdict =
  | 'risk-adjusted-positive'
  | 'negative-certainty-equivalent'
  | 'thin-certainty-equivalent'
  | 'thin-risk-adjusted-ratio'
  | 'risk-premium-heavy'
  | 'downside-heavy'
  | 'certainty-equivalent-mismatch'
  | 'ratio-mismatch'
  | 'prob-sum-mismatch'
  | 'incomplete'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised'
  | 'unknown-no-evidence';

export interface AutoAcquireRiskAdjustedResult {
  jobId: string;
  verdict: AutoAcquireRiskAdjustedVerdict;
  expectedValueUnits: number | null;
  stdDevUnits: number | null;
  downsideDeviationUnits: number | null;
  riskPremiumUnits: number | null;
  certaintyEquivalentUnits: number | null;
  riskAdjustedRatio: number | null;
  downsideRatio: number | null;
  riskPremiumShare: number | null;
  downsideProbability: number | null;
  worstScenarioRef: string | null;
  worstNetUnits: number | null;
  riskNeutral: boolean;
  excludedScenarios: string[];
  overrideUsed: boolean;
  runAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireRiskAdjustedSummary {
  jobs: number;
  riskAdjustedPositive: number;
  negativeCertaintyEquivalent: number;
  totalCertaintyEquivalentUnits: number;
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
const EPS = 1e-9;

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

export function evaluateAutoAcquireRiskAdjusted(
  c: AutoAcquireRiskAdjustedCase,
  config: AutoAcquireRiskAdjustedConfig = {},
  enabled = false,
): AutoAcquireRiskAdjustedResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  for (const [k, v] of Object.entries(config)) if (v !== undefined) num(v, k);
  if (config.riskAversionLambda !== undefined && config.riskAversionLambda < 0) {
    bad('riskAversionLambda 负数不冒充风险调整');
  }
  const scenarios = c.scenarios ?? [];
  const seen = new Set<string>();
  for (const s of scenarios) {
    if (!s.ref) bad('情景 ref 必填');
    if (seen.has(s.ref)) bad(`重复情景引用 ${s.ref}`);
    seen.add(s.ref);
    if (s.evidenceRef && FORBIDDEN.test(s.evidenceRef)) bad('凭证字段恒挡');
    if (s.probability != null) {
      num(s.probability, 'probability');
      if (s.probability < 0 || s.probability > 1) bad('probability 须在[0,1]');
    }
    if (s.netUnits != null) num(s.netUnits, 'netUnits');
  }
  const reasons: string[] = [];
  const excluded: string[] = [];
  const usable: { ref: string; p: number; net: number }[] = [];
  let incomplete = false;
  for (const s of scenarios) {
    if (!s.evidenceRef) {
      excluded.push(s.ref);
      reasons.push(`unproven-excluded ${s.ref} 无证据情景不计入,不拿幻想情景抬期望`);
      continue;
    }
    if (s.probability == null || s.netUnits == null) { incomplete = true; continue; }
    usable.push({ ref: s.ref, p: s.probability, net: s.netUnits });
  }
  const lambda = config.riskAversionLambda;
  const benchmark = config.benchmarkUnits;
  const paramsMissing = lambda === undefined || benchmark === undefined;
  const probSum = usable.length ? usable.reduce((a, u) => a + u.p, 0) : null;
  const tolerance = config.probabilityTolerance ?? 1e-6;
  const probOk = probSum !== null && Math.abs(probSum - 1) <= tolerance;
  const ev = usable.length && probOk
    ? usable.reduce((a, u) => a + u.p * u.net, 0) : null;
  const variance = ev !== null
    ? usable.reduce((a, u) => a + u.p * (u.net - ev) ** 2, 0) : null;
  const stdDev = variance !== null ? Math.sqrt(variance) : null;
  const downsideDeviation = ev !== null && benchmark !== undefined
    ? Math.sqrt(usable.reduce(
      (a, u) => a + u.p * Math.min(0, u.net - benchmark) ** 2, 0)) : null;
  const riskPremium = lambda !== undefined && stdDev !== null ? lambda * stdDev : null;
  const certaintyEquivalent = ev !== null && riskPremium !== null
    ? ev - riskPremium : null;
  const riskAdjustedRatio = ev !== null && benchmark !== undefined
    && stdDev !== null && stdDev > EPS
    ? (ev - benchmark) / stdDev : null;
  const downsideRatio = ev !== null && benchmark !== undefined
    && downsideDeviation !== null && downsideDeviation > EPS
    ? (ev - benchmark) / downsideDeviation : null;
  const riskPremiumShare = riskPremium !== null && ev !== null && Math.abs(ev) > EPS
    ? riskPremium / Math.abs(ev) : null;
  const downside = usable.length
    ? usable.filter((u) => u.net < 0).reduce((a, u) => a + u.p, 0) : null;
  const worst = usable.length
    ? usable.reduce((m, u) => (u.net < m.net ? u : m)) : null;
  const riskNeutral = lambda === 0;
  if (riskNeutral) reasons.push('risk-neutral λ=0 确定性等值等于期望值,未做风险扣减明标');
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  if (c.overrideApprovalRef && !overrideUsed) reasons.push('自批/他人批准不采信');

  let verdict: AutoAcquireRiskAdjustedVerdict;
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) {
    verdict = 'compromised'; reasons.push('摘要变更 compromised 优先');
  } else if (c.legalHold) {
    verdict = 'held-legal'; reasons.push('法律保留恒挡');
  } else if (!c.membershipSwitchRef) {
    verdict = 'membership-switch-missing'; reasons.push('运行须会员开关引用');
  } else if (scenarios.length === 0) {
    verdict = 'unknown-no-evidence'; reasons.push('无情景证据,风险调整值恒 null 不垫');
  } else if (incomplete || paramsMissing) {
    verdict = 'incomplete';
    reasons.push(paramsMissing
      ? '风险厌恶系数 λ 或基准收益未注入,不拿默认偏好冒充已定'
      : '有证据情景缺概率或净收益,缺一不垫判定');
  } else if (!probOk) {
    verdict = 'prob-sum-mismatch';
    reasons.push(`可用情景概率和 ${probSum} 不为一(容差 ${tolerance}),排除无证据情景后不许把剩余当全集`);
  } else if (c.declaredCertaintyEquivalentUnits != null
    && certaintyEquivalent !== null
    && Math.abs(c.declaredCertaintyEquivalentUnits - certaintyEquivalent) > EPS) {
    verdict = 'certainty-equivalent-mismatch';
    reasons.push('声明确定性等值与重算 EV−λ·σ 不符');
  } else if (c.declaredRiskAdjustedRatio != null
    && (riskAdjustedRatio === null
      || Math.abs(c.declaredRiskAdjustedRatio - riskAdjustedRatio) > EPS)) {
    verdict = 'ratio-mismatch';
    reasons.push('声明风险调整比与重算 (EV−基准)/σ 不符,σ=0 时比值恒 null 不冒充无穷');
  } else if (certaintyEquivalent !== null && certaintyEquivalent <= 0 && !overrideUsed) {
    verdict = 'negative-certainty-equivalent';
    reasons.push(`期望值 ${ev} 扣风险溢价 ${riskPremium} 后确定性等值 ${certaintyEquivalent} 非正`);
  } else if (config.minCertaintyEquivalentUnits !== undefined
    && certaintyEquivalent !== null
    && certaintyEquivalent < config.minCertaintyEquivalentUnits && !overrideUsed) {
    verdict = 'thin-certainty-equivalent'; reasons.push('确定性等值低于注入下限,露出警告');
  } else if (config.minRiskAdjustedRatio !== undefined
    && (riskAdjustedRatio === null
      || riskAdjustedRatio < config.minRiskAdjustedRatio) && !overrideUsed) {
    verdict = 'thin-risk-adjusted-ratio';
    reasons.push(`风险调整比 ${riskAdjustedRatio} 低于注入下限或 σ=0 无比值`);
  } else if (config.maxRiskPremiumShare !== undefined
    && riskPremiumShare !== null
    && riskPremiumShare > config.maxRiskPremiumShare && !overrideUsed) {
    verdict = 'risk-premium-heavy';
    reasons.push(`风险溢价占 |EV| 比 ${riskPremiumShare} 超注入上限,期望大半被风险吃掉`);
  } else if (config.maxDownsideProbability !== undefined && downside !== null
    && downside > config.maxDownsideProbability && !overrideUsed) {
    verdict = 'downside-heavy';
    reasons.push(`亏损概率 ${downside} 超注入上限,最坏情景 ${worst?.ref} 净 ${worst?.net}`);
  } else {
    verdict = 'risk-adjusted-positive';
    reasons.push(overrideUsed && certaintyEquivalent !== null && certaintyEquivalent <= 0
      ? `确定性等值 ${certaintyEquivalent} 非正经指挥官破例放行,不冒充风险调整为正`
      : `期望值 ${ev} 扣风险溢价 ${riskPremium} 后确定性等值 ${certaintyEquivalent} 为正,风险调整比 ${riskAdjustedRatio}`);
    if (overrideUsed) reasons.push('override-used 指挥官破例露出');
  }
  const passed = enabled && verdict === 'risk-adjusted-positive';
  return {
    jobId: c.jobId, verdict,
    expectedValueUnits: ev,
    stdDevUnits: stdDev,
    downsideDeviationUnits: downsideDeviation,
    riskPremiumUnits: riskPremium,
    certaintyEquivalentUnits: certaintyEquivalent,
    riskAdjustedRatio,
    downsideRatio,
    riskPremiumShare,
    downsideProbability: downside,
    worstScenarioRef: worst?.ref ?? null,
    worstNetUnits: worst?.net ?? null,
    riskNeutral,
    excludedScenarios: excluded,
    overrideUsed, runAllowed: passed, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
    reasons,
  };
}

export function summarizeAutoAcquireRiskAdjusted(
  cases: AutoAcquireRiskAdjustedCase[],
  config: AutoAcquireRiskAdjustedConfig = {},
  enabled = false,
): AutoAcquireRiskAdjustedSummary {
  if (cases.length === 0) bad('空批不通过');
  const results = cases.map((c) => evaluateAutoAcquireRiskAdjusted(c, config, enabled));
  const assets = new Map<string, number>();
  for (const c of cases) assets.set(c.assetRef, (assets.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...assets.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map(
    (r) => `${r.jobId}:${r.verdict}:${r.certaintyEquivalentUnits}`).join('|'));
  const declared = cases[0].declaredFingerprint;
  return {
    jobs: cases.length,
    riskAdjustedPositive: results.filter(
      (r) => r.verdict === 'risk-adjusted-positive').length,
    negativeCertaintyEquivalent: results.filter(
      (r) => r.verdict === 'negative-certainty-equivalent').length,
    totalCertaintyEquivalentUnits: results.reduce(
      (s, r) => s + (r.certaintyEquivalentUnits ?? 0), 0),
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint,
    fingerprintMatches: declared === undefined ? null : declared === fingerprint,
    duplicateAssets,
    passed: enabled && duplicateAssets.length === 0 && results.every((r) => r.passed),
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireRiskAdjustedRunnable(
  c: AutoAcquireRiskAdjustedCase,
  config: AutoAcquireRiskAdjustedConfig = {},
  enabled = false,
): AutoAcquireRiskAdjustedResult {
  const r = evaluateAutoAcquireRiskAdjusted(c, config, enabled);
  if (!r.runAllowed) bad(`风险调整判定 ${r.verdict} 不许跑`);
  return r;
}
