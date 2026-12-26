// 意义引擎自动化极小极大口径 · 真接线新功能片 (liudi-new-s5w227-1225, 2026-12-25)
//
// 管"最坏情形下保底多少":与后悔片分工——后悔管逐情景
// 差最好备选多少(minimax regret);期望值管概率加权平均;
// 效用管凹函数痛感;本片管 Wald 极小极大(maximin)本身:
// 每备选先取最坏情景收益,再选最坏收益最高者,概率恒不
// 参与保底判定,不拿平均好看冒充最坏能活。
// - 逐件重算:所选最坏收益/最坏情景、maximin 备选及其
//   保底值、保底差额(shortfall=maximin保底−所选保底)、
//   所选最好收益与上行牺牲逐件重算,不采信声明;声明保底
//   不符判 worst-case-mismatch。纯策略上下值一并登记:
//   下值=maximin保底,上值=各情景最好收益的最小者,上下
//   差为零明标 saddle-point(鞍点),不冒充混合策略已求解。
// - 备选逐件过门:feasible=false 不可行备选逐件点名排除,
//   保底再高不计入;无证据引用备选排除点名,不拿幻想备选
//   抬保底;所选本身不可行/无证据判 incomplete。
// - 数必须齐:情景表空判 unknown-no-evidence,保底恒 null;
//   任一可用备选缺某情景收益判 incomplete 不垫(缺格不许
//   按零算,最坏格缺失更不许跳过);所选不在备选表判
//   chosen-missing;重复备选/重复情景/凭证字段直接抛。
// - 判定:所选即 maximin(含并列)判 maximin;非 maximin
//   但保底差额不超注入容忍上限判 within-tolerance 露出
//   maximin 备选;超上限或未注入上限判 worst-case-shortfall
//   点名,容忍未注入不冒充可容忍。保底下限注入才判
//   below-floor:所选保底低于下限恒挡,哪怕已是 maximin
//   也不冒充能活;未注入不判定不垫默认下限。
// - 破例唯指挥官:保底差额超限/below-floor 仍要选须指挥官
//   批准并露出 override-used,自批不采信。运行须会员开关;
//   法律保留恒 held-legal。摘要变更 compromised 优先一切;
//   覆盖分母未注入恒 null。一律抽象单位,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   choiceAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireMinimaxAlternative {
  ref: string;
  payoffs?: Record<string, number | null | undefined>;
  feasible?: boolean;
  evidenceRef?: string;
}

export interface AutoAcquireMinimaxScenario {
  ref: string;
}

export interface AutoAcquireMinimaxCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  chosenRef?: string;
  alternatives?: AutoAcquireMinimaxAlternative[];
  scenarios?: AutoAcquireMinimaxScenario[];
  declaredWorstPayoffUnits?: number | null;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireMinimaxConfig {
  maxShortfallToleranceUnits?: number;
  minWorstPayoffUnits?: number;
  expectedJobs?: number;
}

export type AutoAcquireMinimaxVerdict =
  | 'maximin'
  | 'within-tolerance'
  | 'worst-case-shortfall'
  | 'below-floor'
  | 'incomplete'
  | 'chosen-missing'
  | 'worst-case-mismatch'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised'
  | 'unknown-no-evidence';

export interface AutoAcquireMinimaxResult {
  jobId: string;
  verdict: AutoAcquireMinimaxVerdict;
  chosenRef: string | null;
  maximinAlternativeRef: string | null;
  chosenWorstPayoffUnits: number | null;
  maximinWorstPayoffUnits: number | null;
  shortfallUnits: number | null;
  chosenBestPayoffUnits: number | null;
  worstScenarioRef: string | null;
  upperValueUnits: number | null;
  minimaxGapUnits: number | null;
  saddlePoint: boolean;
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

export interface AutoAcquireMinimaxSummary {
  jobs: number;
  maximin: number;
  shortfall: number;
  totalShortfallUnits: number;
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

export function evaluateAutoAcquireMinimax(
  c: AutoAcquireMinimaxCase,
  config: AutoAcquireMinimaxConfig = {},
  enabled = false,
): AutoAcquireMinimaxResult {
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
  }
  const reasons: string[] = [];
  const excluded: string[] = [];
  const usable: AutoAcquireMinimaxAlternative[] = [];
  for (const a of alts) {
    if (a.feasible === false) {
      excluded.push(a.ref);
      reasons.push(`infeasible-excluded ${a.ref} 不可行备选不计入保底`);
      continue;
    }
    if (!a.evidenceRef) {
      excluded.push(a.ref);
      reasons.push(`unproven-excluded ${a.ref} 无证据备选不抬保底`);
      continue;
    }
    usable.push(a);
  }
  const chosenRaw = c.chosenRef ? alts.find((a) => a.ref === c.chosenRef) : undefined;
  const chosen = c.chosenRef ? usable.find((a) => a.ref === c.chosenRef) : undefined;
  const missingCell = usable.some((a) => scenarios.some((s) => a.payoffs?.[s.ref] == null));

  let chosenWorst: number | null = null;
  let chosenBest: number | null = null;
  let maximinRef: string | null = null;
  let maximinWorst: number | null = null;
  let worstScenario: string | null = null;
  let upperValue: number | null = null;
  if (chosen && scenarios.length > 0 && !missingCell) {
    const worstOf = (a: AutoAcquireMinimaxAlternative) =>
      Math.min(...scenarios.map((s) => a.payoffs![s.ref] as number));
    chosenWorst = worstOf(chosen);
    chosenBest = Math.max(...scenarios.map((s) => chosen.payoffs![s.ref] as number));
    worstScenario = scenarios.find((s) => chosen.payoffs![s.ref] === chosenWorst)?.ref ?? null;
    for (const a of usable) {
      const w = worstOf(a);
      if (maximinWorst === null || w > maximinWorst) { maximinWorst = w; maximinRef = a.ref; }
    }
    upperValue = Math.min(...scenarios.map((s) =>
      Math.max(...usable.map((a) => a.payoffs![s.ref] as number))));
  }
  const shortfall = chosenWorst !== null && maximinWorst !== null
    ? maximinWorst - chosenWorst : null;
  const gap = upperValue !== null && maximinWorst !== null ? upperValue - maximinWorst : null;
  const saddle = gap === 0;
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  if (c.overrideApprovalRef && !overrideUsed) reasons.push('自批/他人批准不采信');
  const belowFloor = config.minWorstPayoffUnits !== undefined
    && chosenWorst !== null && chosenWorst < config.minWorstPayoffUnits;

  let verdict: AutoAcquireMinimaxVerdict;
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) {
    verdict = 'compromised'; reasons.push('摘要变更 compromised 优先');
  } else if (c.legalHold) {
    verdict = 'held-legal'; reasons.push('法律保留恒挡');
  } else if (!c.membershipSwitchRef) {
    verdict = 'membership-switch-missing'; reasons.push('运行须会员开关引用');
  } else if (alts.length === 0 || scenarios.length === 0) {
    verdict = 'unknown-no-evidence'; reasons.push('无备选/无情景证据,保底恒 null 不垫');
  } else if (!c.chosenRef || !chosenRaw) {
    verdict = 'chosen-missing'; reasons.push('所选不在备选表里,不垫判定');
  } else if (!chosen || missingCell) {
    verdict = 'incomplete';
    reasons.push('所选不可行/无证据或可用备选缺情景收益格,缺一不垫判定不按零算');
  } else if (c.declaredWorstPayoffUnits != null && c.declaredWorstPayoffUnits !== chosenWorst) {
    verdict = 'worst-case-mismatch'; reasons.push('声明保底与逐情景重算不符');
  } else if (belowFloor && !overrideUsed) {
    verdict = 'below-floor';
    reasons.push(`所选保底 ${chosenWorst} 低于注入下限 ${config.minWorstPayoffUnits},最坏情景 ${worstScenario},已是 maximin 也不冒充能活`);
  } else if (shortfall !== null && shortfall > 0 && !overrideUsed) {
    if (config.maxShortfallToleranceUnits !== undefined
      && shortfall <= config.maxShortfallToleranceUnits) {
      verdict = 'within-tolerance';
      reasons.push(`保底差额 ${shortfall} 不超注入容忍上限,maximin 备选 ${maximinRef} 露出`);
    } else {
      verdict = 'worst-case-shortfall';
      reasons.push(`所选保底 ${chosenWorst} 低于 maximin 备选 ${maximinRef} 的 ${maximinWorst},最坏情景 ${worstScenario}`);
    }
  } else {
    verdict = 'maximin';
    reasons.push(overrideUsed && (belowFloor || (shortfall !== null && shortfall > 0))
      ? '保底差额/低于下限经指挥官破例放行,不冒充 maximin 保底达标'
      : '所选即 maximin 最坏收益最高(含并列),概率不参与保底判定');
    if (overrideUsed) reasons.push('override-used 指挥官破例露出');
    if (saddle) reasons.push('saddle-point 纯策略上下值相等,不冒充混合策略已求解');
  }
  const passed = enabled && (verdict === 'maximin' || verdict === 'within-tolerance');
  return {
    jobId: c.jobId, verdict,
    chosenRef: c.chosenRef ?? null,
    maximinAlternativeRef: maximinRef,
    chosenWorstPayoffUnits: chosenWorst,
    maximinWorstPayoffUnits: maximinWorst,
    shortfallUnits: shortfall,
    chosenBestPayoffUnits: chosenBest,
    worstScenarioRef: worstScenario,
    upperValueUnits: upperValue,
    minimaxGapUnits: gap,
    saddlePoint: saddle,
    excludedAlternatives: excluded,
    overrideUsed, choiceAllowed: passed, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
    reasons,
  };
}

export function summarizeAutoAcquireMinimax(
  cases: AutoAcquireMinimaxCase[],
  config: AutoAcquireMinimaxConfig = {},
  enabled = false,
): AutoAcquireMinimaxSummary {
  if (cases.length === 0) bad('空批不通过');
  const results = cases.map((c) => evaluateAutoAcquireMinimax(c, config, enabled));
  const assets = new Map<string, number>();
  for (const c of cases) assets.set(c.assetRef, (assets.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...assets.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}:${r.chosenWorstPayoffUnits}`).join('|'));
  const declared = cases[0].declaredFingerprint;
  return {
    jobs: cases.length,
    maximin: results.filter((r) => r.verdict === 'maximin').length,
    shortfall: results.filter((r) => r.verdict === 'worst-case-shortfall').length,
    totalShortfallUnits: results.reduce((s, r) => s + (r.shortfallUnits ?? 0), 0),
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint,
    fingerprintMatches: declared === undefined ? null : declared === fingerprint,
    duplicateAssets,
    passed: enabled && duplicateAssets.length === 0 && results.every((r) => r.passed),
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireMinimaxChoosable(
  c: AutoAcquireMinimaxCase,
  config: AutoAcquireMinimaxConfig = {},
  enabled = false,
): AutoAcquireMinimaxResult {
  const r = evaluateAutoAcquireMinimax(c, config, enabled);
  if (!r.choiceAllowed) bad(`极小极大判定 ${r.verdict} 不许选`);
  return r;
}
