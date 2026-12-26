// 意义引擎自动化效用口径 · 真接线新功能片 (liudi-new-s5w225-1225, 2026-12-25)
//
// 管"按效用函数算,这条路值多少":与风险调整分工——风险调整
// 用 CE = EV − λ·σ 线性扣风险溢价;期望值管概率加权平均;
// 本片管效用本身:先把每个情景的净收益过效用函数再加权
// EU = Σ p·u(财富+净收益),凹效用下亏损的痛大于等额盈利
// 的乐,Jensen 间隙 u(财富+EV) − EU ≥ 0 逐件重算露出。
// - 效用形态与参数必须注入:kind(log/power/linear)、相对
//   风险厌恶 γ、财富基数 wealthUnits,缺一判 incomplete,
//   不拿默认效用冒充已定偏好。γ<0 是凸效用(爱风险)直接
//   抛,不冒充风险厌恶;γ=0 或 linear 明标 risk-neutral
//   (EU=u(财富+EV)、间隙为零,未做凹性扣减)。
// - 定义域恒挡:log/power 下任一情景财富+净收益 ≤ 0 判
//   domain-violation,效用恒 null,不拿 -∞ 或截断冒充可算;
//   power 须 γ≠1(γ=1 即 log 形态,混用点名抛)。
// - 确定性等值由效用反函数重算:CE = u⁻¹(EU) − 财富,
//   风险溢价 = EV − CE;声明 EU/CE 与重算不符判 mismatch
//   不采信。CE 非正判 negative-certainty-equivalent,破例
//   唯指挥官并露出 override-used,自批不采信。
// - 情景逐件过门:无证据排除点名,排除后概率和不足一判
//   prob-sum-mismatch;概率须 [0,1],缺概率/缺净收益判
//   incomplete 不垫。门槛注入才判:CE 下限、Jensen 间隙
//   占 |EV| 比上限、亏损概率上限,未注入不判定不垫。
// - 运行须会员开关;法律保留恒 held-legal;摘要变更
//   compromised 优先;覆盖分母未注入恒 null;重复情景/
//   凭证字段/坏配置直接抛。抽象单位 price=null,不写死
//   价格;概率与 γ 是注入估计不冒充真频率/真偏好。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   runAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireUtilityScenario {
  ref: string;
  probability?: number | null;
  netUnits?: number | null;
  evidenceRef?: string;
}

export interface AutoAcquireUtilityCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  scenarios?: AutoAcquireUtilityScenario[];
  declaredExpectedUtility?: number | null;
  declaredCertaintyEquivalentUnits?: number | null;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export type AutoAcquireUtilityKind = 'log' | 'power' | 'linear';

export interface AutoAcquireUtilityConfig {
  utilityKind?: AutoAcquireUtilityKind;
  riskAversionGamma?: number;
  wealthUnits?: number;
  minCertaintyEquivalentUnits?: number;
  maxJensenGapShare?: number;
  maxDownsideProbability?: number;
  probabilityTolerance?: number;
  expectedJobs?: number;
}

export type AutoAcquireUtilityVerdict =
  | 'utility-positive'
  | 'negative-certainty-equivalent'
  | 'thin-certainty-equivalent'
  | 'jensen-gap-heavy'
  | 'downside-heavy'
  | 'expected-utility-mismatch'
  | 'certainty-equivalent-mismatch'
  | 'domain-violation'
  | 'prob-sum-mismatch'
  | 'incomplete'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised'
  | 'unknown-no-evidence';

export interface AutoAcquireUtilityResult {
  jobId: string;
  verdict: AutoAcquireUtilityVerdict;
  expectedValueUnits: number | null;
  expectedUtility: number | null;
  utilityOfExpectedValue: number | null;
  jensenGap: number | null;
  jensenGapShare: number | null;
  certaintyEquivalentUnits: number | null;
  riskPremiumUnits: number | null;
  downsideProbability: number | null;
  worstScenarioRef: string | null;
  worstNetUnits: number | null;
  domainViolations: string[];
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

export interface AutoAcquireUtilitySummary {
  jobs: number;
  utilityPositive: number;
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

// u(w):log=ln w;power=w^(1-γ)/(1-γ);linear=w(γ 恒不参与)
function utility(kind: AutoAcquireUtilityKind, gamma: number, w: number): number {
  if (kind === 'linear') return w;
  if (kind === 'log') return Math.log(w);
  return w ** (1 - gamma) / (1 - gamma);
}
// u⁻¹(y):log=e^y;power=((1-γ)y)^(1/(1-γ));linear=y
function inverseUtility(kind: AutoAcquireUtilityKind, gamma: number, y: number): number {
  if (kind === 'linear') return y;
  if (kind === 'log') return Math.exp(y);
  return ((1 - gamma) * y) ** (1 / (1 - gamma));
}

export function evaluateAutoAcquireUtility(
  c: AutoAcquireUtilityCase,
  config: AutoAcquireUtilityConfig = {},
  enabled = false,
): AutoAcquireUtilityResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  for (const [k, v] of Object.entries(config)) {
    if (v !== undefined && k !== 'utilityKind') num(v, k);
  }
  if (config.utilityKind !== undefined
    && !['log', 'power', 'linear'].includes(config.utilityKind)) {
    bad('utilityKind 须 log/power/linear');
  }
  const gamma = config.riskAversionGamma;
  if (gamma !== undefined && gamma < 0) bad('riskAversionGamma 负数是凸效用,不冒充风险厌恶');
  if (config.utilityKind === 'power' && gamma === 1) {
    bad('power γ=1 即 log 形态,定义混用恒挡');
  }
  if (config.wealthUnits !== undefined && config.wealthUnits <= 0) {
    bad('wealthUnits 须为正');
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
      reasons.push(`unproven-excluded ${s.ref} 无证据情景不计入,不拿幻想情景抬效用`);
      continue;
    }
    if (s.probability == null || s.netUnits == null) { incomplete = true; continue; }
    usable.push({ ref: s.ref, p: s.probability, net: s.netUnits });
  }
  const kind = config.utilityKind;
  const wealth = config.wealthUnits;
  const paramsMissing = kind === undefined || wealth === undefined
    || (kind !== 'linear' && gamma === undefined);
  const probSum = usable.length ? usable.reduce((a, u) => a + u.p, 0) : null;
  const tolerance = config.probabilityTolerance ?? 1e-6;
  const probOk = probSum !== null && Math.abs(probSum - 1) <= tolerance;
  const ev = usable.length && probOk
    ? usable.reduce((a, u) => a + u.p * u.net, 0) : null;
  const domainViolations = kind !== undefined && kind !== 'linear' && wealth !== undefined
    ? usable.filter((u) => wealth + u.net <= 0).map((u) => u.ref) : [];
  const computable = ev !== null && !paramsMissing && domainViolations.length === 0;
  const g = gamma ?? 0;
  const expectedUtility = computable && kind !== undefined && wealth !== undefined
    ? usable.reduce((a, u) => a + u.p * utility(kind, g, wealth + u.net), 0) : null;
  const utilityOfEv = computable && kind !== undefined && wealth !== undefined && ev !== null
    ? utility(kind, g, wealth + ev) : null;
  const jensenGap = expectedUtility !== null && utilityOfEv !== null
    ? utilityOfEv - expectedUtility : null;
  const certaintyEquivalent = expectedUtility !== null && kind !== undefined
    && wealth !== undefined
    ? inverseUtility(kind, g, expectedUtility) - wealth : null;
  const riskPremium = ev !== null && certaintyEquivalent !== null
    ? ev - certaintyEquivalent : null;
  const jensenGapShare = riskPremium !== null && ev !== null && Math.abs(ev) > EPS
    ? riskPremium / Math.abs(ev) : null;
  const downside = usable.length
    ? usable.filter((u) => u.net < 0).reduce((a, u) => a + u.p, 0) : null;
  const worst = usable.length
    ? usable.reduce((m, u) => (u.net < m.net ? u : m)) : null;
  const riskNeutral = kind === 'linear' || gamma === 0;
  if (riskNeutral && kind !== undefined) {
    reasons.push('risk-neutral 线性效用或 γ=0,期望效用等于期望值效用,未做凹性扣减明标');
  }
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  if (c.overrideApprovalRef && !overrideUsed) reasons.push('自批/他人批准不采信');

  let verdict: AutoAcquireUtilityVerdict;
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) {
    verdict = 'compromised'; reasons.push('摘要变更 compromised 优先');
  } else if (c.legalHold) {
    verdict = 'held-legal'; reasons.push('法律保留恒挡');
  } else if (!c.membershipSwitchRef) {
    verdict = 'membership-switch-missing'; reasons.push('运行须会员开关引用');
  } else if (scenarios.length === 0) {
    verdict = 'unknown-no-evidence'; reasons.push('无情景证据,期望效用恒 null 不垫');
  } else if (incomplete || paramsMissing) {
    verdict = 'incomplete';
    reasons.push(paramsMissing
      ? '效用形态/γ/财富基数未注入,不拿默认效用冒充已定偏好'
      : '有证据情景缺概率或净收益,缺一不垫判定');
  } else if (!probOk) {
    verdict = 'prob-sum-mismatch';
    reasons.push(`可用情景概率和 ${probSum} 不为一(容差 ${tolerance}),排除无证据情景后不许把剩余当全集`);
  } else if (domainViolations.length > 0) {
    verdict = 'domain-violation';
    reasons.push(`情景 ${domainViolations.join(',')} 财富+净收益非正,log/power 效用无定义恒 null,不拿截断冒充可算`);
  } else if (c.declaredExpectedUtility != null
    && expectedUtility !== null
    && Math.abs(c.declaredExpectedUtility - expectedUtility) > EPS) {
    verdict = 'expected-utility-mismatch';
    reasons.push('声明期望效用与重算 Σ p·u(财富+净收益) 不符');
  } else if (c.declaredCertaintyEquivalentUnits != null
    && certaintyEquivalent !== null
    && Math.abs(c.declaredCertaintyEquivalentUnits - certaintyEquivalent) > EPS) {
    verdict = 'certainty-equivalent-mismatch';
    reasons.push('声明确定性等值与效用反函数重算 u⁻¹(EU)−财富 不符');
  } else if (certaintyEquivalent !== null && certaintyEquivalent <= 0 && !overrideUsed) {
    verdict = 'negative-certainty-equivalent';
    reasons.push(`期望值 ${ev} 过效用后确定性等值 ${certaintyEquivalent} 非正,Jensen 间隙 ${jensenGap}`);
  } else if (config.minCertaintyEquivalentUnits !== undefined
    && certaintyEquivalent !== null
    && certaintyEquivalent < config.minCertaintyEquivalentUnits && !overrideUsed) {
    verdict = 'thin-certainty-equivalent'; reasons.push('确定性等值低于注入下限,露出警告');
  } else if (config.maxJensenGapShare !== undefined
    && jensenGapShare !== null
    && jensenGapShare > config.maxJensenGapShare && !overrideUsed) {
    verdict = 'jensen-gap-heavy';
    reasons.push(`风险溢价占 |EV| 比 ${jensenGapShare} 超注入上限,期望大半被凹性吃掉`);
  } else if (config.maxDownsideProbability !== undefined && downside !== null
    && downside > config.maxDownsideProbability && !overrideUsed) {
    verdict = 'downside-heavy';
    reasons.push(`亏损概率 ${downside} 超注入上限,最坏情景 ${worst?.ref} 净 ${worst?.net}`);
  } else {
    verdict = 'utility-positive';
    reasons.push(overrideUsed && certaintyEquivalent !== null && certaintyEquivalent <= 0
      ? `确定性等值 ${certaintyEquivalent} 非正经指挥官破例放行,不冒充效用为正`
      : `期望效用 ${expectedUtility},确定性等值 ${certaintyEquivalent} 为正,风险溢价 ${riskPremium}`);
    if (overrideUsed) reasons.push('override-used 指挥官破例露出');
  }
  const passed = enabled && verdict === 'utility-positive';
  return {
    jobId: c.jobId, verdict,
    expectedValueUnits: ev,
    expectedUtility,
    utilityOfExpectedValue: utilityOfEv,
    jensenGap,
    jensenGapShare,
    certaintyEquivalentUnits: certaintyEquivalent,
    riskPremiumUnits: riskPremium,
    downsideProbability: downside,
    worstScenarioRef: worst?.ref ?? null,
    worstNetUnits: worst?.net ?? null,
    domainViolations,
    riskNeutral,
    excludedScenarios: excluded,
    overrideUsed, runAllowed: passed, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
    reasons,
  };
}

export function summarizeAutoAcquireUtility(
  cases: AutoAcquireUtilityCase[],
  config: AutoAcquireUtilityConfig = {},
  enabled = false,
): AutoAcquireUtilitySummary {
  if (cases.length === 0) bad('空批不通过');
  const results = cases.map((c) => evaluateAutoAcquireUtility(c, config, enabled));
  const assets = new Map<string, number>();
  for (const c of cases) assets.set(c.assetRef, (assets.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...assets.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map(
    (r) => `${r.jobId}:${r.verdict}:${r.certaintyEquivalentUnits}`).join('|'));
  const declared = cases[0].declaredFingerprint;
  return {
    jobs: cases.length,
    utilityPositive: results.filter((r) => r.verdict === 'utility-positive').length,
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

export function assertAutoAcquireUtilityRunnable(
  c: AutoAcquireUtilityCase,
  config: AutoAcquireUtilityConfig = {},
  enabled = false,
): AutoAcquireUtilityResult {
  const r = evaluateAutoAcquireUtility(c, config, enabled);
  if (!r.runAllowed) bad(`效用判定 ${r.verdict} 不许跑`);
  return r;
}
