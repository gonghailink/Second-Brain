// 意义引擎自动化后悔口径 · 真接线新功能片 (liudi-new-s5w226-1225, 2026-12-25)
//
// 管"事后看选错了多少":与机会成本片分工——机会成本管单点
// 净值下放弃的最好备选;期望值管概率加权平均;效用管凹函数
// 痛感;本片管多情景后悔本身:逐情景后悔 = 该情景最好可行
// 备选收益 − 所选收益,最大后悔与最小最大后悔(minimax)
// 备选逐件重算,不采信声明。
// - 备选逐件过门:feasible=false 不可行备选逐件点名排除,
//   收益再高不计入情景最好;无证据引用备选排除点名,不拿
//   幻想备选制造后悔;所选本身不可行/无证据判 incomplete。
// - 数必须齐:情景表空判 unknown-no-evidence,最大后悔恒
//   null;任一可用备选缺某情景收益判 incomplete 不垫(缺格
//   不许按零算);所选不在备选表判 chosen-missing;重复
//   备选/重复情景/概率越界/凭证字段直接抛。
// - 概率可选:全情景概率齐且和为一才算期望后悔;部分给或
//   和不为一判 prob-sum-mismatch,期望后悔恒 null 不冒充
//   全集;全不给期望后悔恒 null 明标未计,只判最大后悔。
// - 判定:所选即 minimax(最大后悔最小,含并列)判
//   minimax-regret;非 minimax 但最大后悔不超注入容忍
//   上限判 within-tolerance 露出 minimax 备选;超上限或
//   未注入上限判 excess-regret 点名;容忍未注入不冒充可
//   容忍。期望后悔上限注入才判 expected-regret-heavy,
//   未注入不判定。声明最大后悔不符判 regret-mismatch。
// - 破例唯指挥官:后悔超限仍要选须指挥官批准并露出
//   override-used,自批不采信。运行须会员开关;法律保留
//   恒 held-legal。摘要变更 compromised 优先一切;覆盖
//   分母未注入恒 null。一律抽象单位,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   choiceAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireRegretAlternative {
  ref: string;
  payoffs?: Record<string, number | null | undefined>;
  feasible?: boolean;
  evidenceRef?: string;
}

export interface AutoAcquireRegretScenario {
  ref: string;
  probability?: number | null;
}

export interface AutoAcquireRegretCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  chosenRef?: string;
  alternatives?: AutoAcquireRegretAlternative[];
  scenarios?: AutoAcquireRegretScenario[];
  declaredMaxRegretUnits?: number | null;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireRegretConfig {
  maxRegretToleranceUnits?: number;
  maxExpectedRegretUnits?: number;
  expectedJobs?: number;
}

export type AutoAcquireRegretVerdict =
  | 'minimax-regret'
  | 'within-tolerance'
  | 'excess-regret'
  | 'expected-regret-heavy'
  | 'incomplete'
  | 'chosen-missing'
  | 'regret-mismatch'
  | 'prob-sum-mismatch'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised'
  | 'unknown-no-evidence';

export interface AutoAcquireRegretResult {
  jobId: string;
  verdict: AutoAcquireRegretVerdict;
  chosenRef: string | null;
  minimaxAlternativeRef: string | null;
  chosenMaxRegretUnits: number | null;
  minimaxMaxRegretUnits: number | null;
  excessRegretUnits: number | null;
  expectedRegretUnits: number | null;
  worstScenarioRef: string | null;
  excludedAlternatives: string[];
  overrideUsed: boolean;
  choiceAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireRegretSummary {
  jobs: number;
  minimax: number;
  excessRegret: number;
  totalChosenMaxRegretUnits: number;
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

export function evaluateAutoAcquireRegret(
  c: AutoAcquireRegretCase,
  config: AutoAcquireRegretConfig = {},
  enabled = false,
): AutoAcquireRegretResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  for (const [k, v] of Object.entries(config)) if (v !== undefined) num(v, k);
  const alts = c.alternatives ?? [];
  const scenarios = c.scenarios ?? [];
  const seenAlt = new Set<string>();
  for (const a of alts) {
    if (!a.ref) bad('备选 ref 必填');
    if (seenAlt.has(a.ref)) bad(`重复备选引用 ${a.ref}`);
    seenAlt.add(a.ref);
    if (a.evidenceRef && FORBIDDEN.test(a.evidenceRef)) bad('凭证字段恒挡');
    for (const [k, v] of Object.entries(a.payoffs ?? {})) if (v != null) num(v, `payoff ${k}`);
  }
  const seenSc = new Set<string>();
  for (const s of scenarios) {
    if (!s.ref) bad('情景 ref 必填');
    if (seenSc.has(s.ref)) bad(`重复情景引用 ${s.ref}`);
    seenSc.add(s.ref);
    if (s.probability != null) {
      num(s.probability, 'probability');
      if (s.probability < 0 || s.probability > 1) bad('概率越界 [0,1]');
    }
  }
  const reasons: string[] = [];
  const excluded: string[] = [];
  const usable: AutoAcquireRegretAlternative[] = [];
  for (const a of alts) {
    if (a.feasible === false) {
      excluded.push(a.ref);
      reasons.push(`infeasible-excluded ${a.ref} 不可行备选不计入情景最好`);
      continue;
    }
    if (!a.evidenceRef) {
      excluded.push(a.ref);
      reasons.push(`unproven-excluded ${a.ref} 无证据备选不制造后悔`);
      continue;
    }
    usable.push(a);
  }
  const chosenRaw = c.chosenRef ? alts.find((a) => a.ref === c.chosenRef) : undefined;
  const chosen = c.chosenRef ? usable.find((a) => a.ref === c.chosenRef) : undefined;
  const missingCell = usable.some((a) => scenarios.some((s) => a.payoffs?.[s.ref] == null));
  const probsGiven = scenarios.filter((s) => s.probability != null).length;
  const probSum = scenarios.reduce((sum, s) => sum + (s.probability ?? 0), 0);
  const probOk = scenarios.length > 0 && probsGiven === scenarios.length
    && Math.abs(probSum - 1) < 1e-9;
  const probBad = probsGiven > 0 && !probOk;

  let chosenMaxRegret: number | null = null;
  let minimaxRef: string | null = null;
  let minimaxMaxRegret: number | null = null;
  let expectedRegret: number | null = null;
  let worstScenario: string | null = null;
  if (chosen && scenarios.length > 0 && !missingCell) {
    const bestByScenario = scenarios.map((s) => Math.max(...usable.map((a) => a.payoffs![s.ref] as number)));
    const maxRegretOf = (a: AutoAcquireRegretAlternative) =>
      Math.max(...scenarios.map((s, i) => bestByScenario[i] - (a.payoffs![s.ref] as number)));
    chosenMaxRegret = maxRegretOf(chosen);
    const worstIdx = scenarios.findIndex(
      (s, i) => bestByScenario[i] - (chosen.payoffs![s.ref] as number) === chosenMaxRegret);
    worstScenario = scenarios[worstIdx]?.ref ?? null;
    for (const a of usable) {
      const mr = maxRegretOf(a);
      if (minimaxMaxRegret === null || mr < minimaxMaxRegret) {
        minimaxMaxRegret = mr; minimaxRef = a.ref;
      }
    }
    if (probOk) {
      expectedRegret = scenarios.reduce((sum, s, i) =>
        sum + (s.probability as number) * (bestByScenario[i] - (chosen.payoffs![s.ref] as number)), 0);
    }
  }
  const excess = chosenMaxRegret !== null && minimaxMaxRegret !== null
    ? chosenMaxRegret - minimaxMaxRegret : null;
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  if (c.overrideApprovalRef && !overrideUsed) reasons.push('自批/他人批准不采信');

  let verdict: AutoAcquireRegretVerdict;
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) {
    verdict = 'compromised'; reasons.push('摘要变更 compromised 优先');
  } else if (c.legalHold) {
    verdict = 'held-legal'; reasons.push('法律保留恒挡');
  } else if (!c.membershipSwitchRef) {
    verdict = 'membership-switch-missing'; reasons.push('运行须会员开关引用');
  } else if (alts.length === 0 || scenarios.length === 0) {
    verdict = 'unknown-no-evidence'; reasons.push('无备选/无情景证据,最大后悔恒 null 不垫');
  } else if (!c.chosenRef || !chosenRaw) {
    verdict = 'chosen-missing'; reasons.push('所选不在备选表里,不垫判定');
  } else if (!chosen || missingCell) {
    verdict = 'incomplete';
    reasons.push('所选不可行/无证据或可用备选缺情景收益格,缺一不垫判定不按零算');
  } else if (probBad) {
    verdict = 'prob-sum-mismatch';
    reasons.push('概率部分给或和不为一,期望后悔恒 null 不冒充全集');
  } else if (c.declaredMaxRegretUnits != null && c.declaredMaxRegretUnits !== chosenMaxRegret) {
    verdict = 'regret-mismatch'; reasons.push('声明最大后悔与逐情景重算不符');
  } else if (excess !== null && excess > 0 && !overrideUsed) {
    if (config.maxRegretToleranceUnits !== undefined
      && chosenMaxRegret !== null && chosenMaxRegret <= config.maxRegretToleranceUnits) {
      verdict = 'within-tolerance';
      reasons.push(`最大后悔 ${chosenMaxRegret} 不超注入容忍上限,minimax 备选 ${minimaxRef} 露出`);
    } else {
      verdict = 'excess-regret';
      reasons.push(`所选最大后悔 ${chosenMaxRegret} 高于 minimax 备选 ${minimaxRef} 的 ${minimaxMaxRegret},最坏情景 ${worstScenario}`);
    }
  } else if (config.maxExpectedRegretUnits !== undefined && expectedRegret !== null
    && expectedRegret > config.maxExpectedRegretUnits) {
    verdict = 'expected-regret-heavy'; reasons.push('期望后悔超注入上限,露出警告');
  } else {
    verdict = 'minimax-regret';
    reasons.push(overrideUsed && excess !== null && excess > 0
      ? `后悔超 minimax ${excess} 经指挥官破例放行,不冒充 minimax`
      : '所选即 minimax 最大后悔最小(含并列)');
    if (overrideUsed) reasons.push('override-used 指挥官破例露出');
    if (probsGiven === 0) reasons.push('概率未注入,期望后悔未计恒 null');
  }
  const passed = enabled && (verdict === 'minimax-regret' || verdict === 'within-tolerance');
  return {
    jobId: c.jobId, verdict,
    chosenRef: c.chosenRef ?? null,
    minimaxAlternativeRef: minimaxRef,
    chosenMaxRegretUnits: chosenMaxRegret,
    minimaxMaxRegretUnits: minimaxMaxRegret,
    excessRegretUnits: excess,
    expectedRegretUnits: expectedRegret,
    worstScenarioRef: worstScenario,
    excludedAlternatives: excluded,
    overrideUsed, choiceAllowed: passed, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
    reasons,
  };
}

export function summarizeAutoAcquireRegret(
  cases: AutoAcquireRegretCase[],
  config: AutoAcquireRegretConfig = {},
  enabled = false,
): AutoAcquireRegretSummary {
  if (cases.length === 0) bad('空批不通过');
  const results = cases.map((c) => evaluateAutoAcquireRegret(c, config, enabled));
  const assets = new Map<string, number>();
  for (const c of cases) assets.set(c.assetRef, (assets.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...assets.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}:${r.chosenMaxRegretUnits}`).join('|'));
  const declared = cases[0].declaredFingerprint;
  return {
    jobs: cases.length,
    minimax: results.filter((r) => r.verdict === 'minimax-regret').length,
    excessRegret: results.filter((r) => r.verdict === 'excess-regret').length,
    totalChosenMaxRegretUnits: results.reduce((s, r) => s + (r.chosenMaxRegretUnits ?? 0), 0),
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint,
    fingerprintMatches: declared === undefined ? null : declared === fingerprint,
    duplicateAssets,
    passed: enabled && duplicateAssets.length === 0 && results.every((r) => r.passed),
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireRegretChoosable(
  c: AutoAcquireRegretCase,
  config: AutoAcquireRegretConfig = {},
  enabled = false,
): AutoAcquireRegretResult {
  const r = evaluateAutoAcquireRegret(c, config, enabled);
  if (!r.choiceAllowed) bad(`后悔判定 ${r.verdict} 不许选`);
  return r;
}
