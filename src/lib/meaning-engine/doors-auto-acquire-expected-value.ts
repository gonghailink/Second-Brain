// 意义引擎自动化期望值口径 · 真接线新功能片 (liudi-new-s5w223-1225, 2026-12-25)
//
// 管"不确定结果下这条路平均值多少":与机会成本分工——机会
// 成本管放弃的最好备选值多少;边际管再跑一轮增量值不值;
// 本片管概率加权本身:期望值 EV = Σ 概率×净收益,逐件重算
// 不采信声明,概率和必须为一,缺概率/缺收益恒不垫判定。
// - 情景逐件过门:无证据引用的情景判 unproven 排除点名,
//   不拿幻想情景抬期望;但排除后概率和不足一判
//   prob-sum-mismatch,不许悄悄把剩余概率当全集。概率须在
//   [0,1],负收益允许(亏损情景),收益缺失判 incomplete。
// - 风险分账:方差/标准差逐件重算,亏损概率=负收益情景概率
//   和,最坏情景单列;EV 正但亏损概率超注入上限判
//   downside-heavy,标准差超注入上限判 volatile,未注入
//   上限不判定不垫。EV 低于注入下限判 thin-ev。
// - 判定:EV>0 且各门过判 positive-ev;EV≤0 判 negative-ev,
//   破例唯指挥官并露出 override-used,自批不采信;声明 EV
//   与重算不符判 ev-mismatch。运行须会员开关;法律保留恒
//   held-legal。摘要变更 compromised 优先;覆盖分母未注入
//   恒 null;重复情景/凭证字段/坏配置直接抛。抽象单位,
//   price=null,不写死价格。概率是注入估计不冒充真频率。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   runAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireExpectedValueScenario {
  ref: string;
  probability?: number | null;
  netUnits?: number | null;
  evidenceRef?: string;
}

export interface AutoAcquireExpectedValueCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  scenarios?: AutoAcquireExpectedValueScenario[];
  declaredExpectedValueUnits?: number | null;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireExpectedValueConfig {
  minExpectedValueUnits?: number;
  maxDownsideProbability?: number;
  maxStdDevUnits?: number;
  probabilityTolerance?: number;
  expectedJobs?: number;
}

export type AutoAcquireExpectedValueVerdict =
  | 'positive-ev'
  | 'negative-ev'
  | 'thin-ev'
  | 'downside-heavy'
  | 'volatile'
  | 'prob-sum-mismatch'
  | 'ev-mismatch'
  | 'incomplete'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised'
  | 'unknown-no-evidence';

export interface AutoAcquireExpectedValueResult {
  jobId: string;
  verdict: AutoAcquireExpectedValueVerdict;
  expectedValueUnits: number | null;
  probabilitySum: number | null;
  varianceUnits2: number | null;
  stdDevUnits: number | null;
  downsideProbability: number | null;
  worstScenarioRef: string | null;
  worstNetUnits: number | null;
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

export interface AutoAcquireExpectedValueSummary {
  jobs: number;
  positiveEv: number;
  negativeEv: number;
  totalExpectedValueUnits: number;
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

export function evaluateAutoAcquireExpectedValue(
  c: AutoAcquireExpectedValueCase,
  config: AutoAcquireExpectedValueConfig = {},
  enabled = false,
): AutoAcquireExpectedValueResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  for (const [k, v] of Object.entries(config)) if (v !== undefined) num(v, k);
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
  const probSum = usable.length ? usable.reduce((a, u) => a + u.p, 0) : null;
  const tolerance = config.probabilityTolerance ?? 1e-6;
  const probOk = probSum !== null && Math.abs(probSum - 1) <= tolerance;
  const ev = usable.length && probOk
    ? usable.reduce((a, u) => a + u.p * u.net, 0) : null;
  const variance = ev !== null
    ? usable.reduce((a, u) => a + u.p * (u.net - ev) ** 2, 0) : null;
  const stdDev = variance !== null ? Math.sqrt(variance) : null;
  const downside = usable.length
    ? usable.filter((u) => u.net < 0).reduce((a, u) => a + u.p, 0) : null;
  const worst = usable.length
    ? usable.reduce((m, u) => (u.net < m.net ? u : m)) : null;
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  if (c.overrideApprovalRef && !overrideUsed) reasons.push('自批/他人批准不采信');

  let verdict: AutoAcquireExpectedValueVerdict;
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) {
    verdict = 'compromised'; reasons.push('摘要变更 compromised 优先');
  } else if (c.legalHold) {
    verdict = 'held-legal'; reasons.push('法律保留恒挡');
  } else if (!c.membershipSwitchRef) {
    verdict = 'membership-switch-missing'; reasons.push('运行须会员开关引用');
  } else if (scenarios.length === 0) {
    verdict = 'unknown-no-evidence'; reasons.push('无情景证据,期望值恒 null 不垫');
  } else if (incomplete) {
    verdict = 'incomplete'; reasons.push('有证据情景缺概率或净收益,缺一不垫判定');
  } else if (!probOk) {
    verdict = 'prob-sum-mismatch';
    reasons.push(`可用情景概率和 ${probSum} 不为一(容差 ${tolerance}),排除无证据情景后不许把剩余当全集`);
  } else if (c.declaredExpectedValueUnits != null && ev !== null
    && Math.abs(c.declaredExpectedValueUnits - ev) > EPS) {
    verdict = 'ev-mismatch'; reasons.push('声明期望值与重算 Σ概率×净收益 不符');
  } else if (ev !== null && ev <= 0 && !overrideUsed) {
    verdict = 'negative-ev'; reasons.push(`期望值 ${ev} 非正,平均下来不值`);
  } else if (config.minExpectedValueUnits !== undefined && ev !== null
    && ev < config.minExpectedValueUnits && !overrideUsed) {
    verdict = 'thin-ev'; reasons.push('期望值低于注入下限,露出警告');
  } else if (config.maxDownsideProbability !== undefined && downside !== null
    && downside > config.maxDownsideProbability && !overrideUsed) {
    verdict = 'downside-heavy';
    reasons.push(`亏损概率 ${downside} 超注入上限,最坏情景 ${worst?.ref} 净 ${worst?.net}`);
  } else if (config.maxStdDevUnits !== undefined && stdDev !== null
    && stdDev > config.maxStdDevUnits && !overrideUsed) {
    verdict = 'volatile'; reasons.push(`标准差 ${stdDev} 超注入上限,结果太散`);
  } else {
    verdict = 'positive-ev';
    reasons.push(overrideUsed && ev !== null && ev <= 0
      ? `期望值 ${ev} 非正经指挥官破例放行,不冒充正期望`
      : `期望值 ${ev} 为正,概率和为一,亏损概率 ${downside}`);
    if (overrideUsed) reasons.push('override-used 指挥官破例露出');
  }
  const passed = enabled && verdict === 'positive-ev';
  return {
    jobId: c.jobId, verdict,
    expectedValueUnits: ev,
    probabilitySum: probSum,
    varianceUnits2: variance,
    stdDevUnits: stdDev,
    downsideProbability: downside,
    worstScenarioRef: worst?.ref ?? null,
    worstNetUnits: worst?.net ?? null,
    excludedScenarios: excluded,
    overrideUsed, runAllowed: passed, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
    reasons,
  };
}

export function summarizeAutoAcquireExpectedValue(
  cases: AutoAcquireExpectedValueCase[],
  config: AutoAcquireExpectedValueConfig = {},
  enabled = false,
): AutoAcquireExpectedValueSummary {
  if (cases.length === 0) bad('空批不通过');
  const results = cases.map((c) => evaluateAutoAcquireExpectedValue(c, config, enabled));
  const assets = new Map<string, number>();
  for (const c of cases) assets.set(c.assetRef, (assets.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...assets.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}:${r.expectedValueUnits}`).join('|'));
  const declared = cases[0].declaredFingerprint;
  return {
    jobs: cases.length,
    positiveEv: results.filter((r) => r.verdict === 'positive-ev').length,
    negativeEv: results.filter((r) => r.verdict === 'negative-ev').length,
    totalExpectedValueUnits: results.reduce((s, r) => s + (r.expectedValueUnits ?? 0), 0),
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint,
    fingerprintMatches: declared === undefined ? null : declared === fingerprint,
    duplicateAssets,
    passed: enabled && duplicateAssets.length === 0 && results.every((r) => r.passed),
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireExpectedValueRunnable(
  c: AutoAcquireExpectedValueCase,
  config: AutoAcquireExpectedValueConfig = {},
  enabled = false,
): AutoAcquireExpectedValueResult {
  const r = evaluateAutoAcquireExpectedValue(c, config, enabled);
  if (!r.runAllowed) bad(`期望值判定 ${r.verdict} 不许跑`);
  return r;
}
