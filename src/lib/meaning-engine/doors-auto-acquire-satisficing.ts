// 意义引擎自动化满意化口径 · 真接线新功能片 (liudi-new-s5w228-1225, 2026-12-25)
//
// 管"够好就停":与极小极大/后悔/期望值分工——极小极大管
// 最坏保底,后悔管差最好备选多少,期望值管概率加权平均;
// 本片管 Simon 满意化(satisficing)本身:抱负水平(aspiration
// level)先定,按搜索序逐个看备选,第一个达标者即停,不许
// 跳过达标者继续找最优还自称满意化,也不许抱负水平低到
// trivial 拿够好冒充真够好。
// - 抱负水平必须注入:判据表(criteria:指标+方向+抱负值)
//   为空判 aspiration-not-injected 不垫判定,不拿默认门槛
//   冒充已定抱负;抱负下限注入时 gte 抱负低于下限判
//   aspiration-too-low,满意化不是低标准的借口。
// - 逐件重算达标:可用备选逐判据拿指标对抱负重算(gte 不
//   低于/lte 不高于),缺指标判 incomplete 不算达标不垫;
//   声明达标与重算不符判 satisfaction-mismatch。
// - 搜索序即备选表序:第一个达标者单列 firstSatisfactory;
//   所选之前已有达标者被跳过判 skipped-satisfactory 逐件
//   点名(那是优化不是满意化);所选未达标判 aspiration-
//   unmet;全表无一达标判 no-satisfactory-alternative,
//   抱负太高须下调重搜,不许硬选未达标者冒充够好。
// - 搜索成本有账:examinedCount=所选序号(看到第几个停),
//   搜索步数上限注入才判 search-budget-exceeded,未注入
//   不判定不垫;看到达标即停的步数如实登记。
// - 备选逐件过门:不可行/无证据备选逐件点名排除,不算
//   达标也不算被跳过;所选本身不可行/无证据判 incomplete;
//   所选不在表判 chosen-missing;无备选判 unknown-no-
//   evidence;重复备选/重复判据/凭证字段直接抛。
// - 破例唯指挥官:跳过达标/未达标/超搜索预算仍要选须指挥
//   官批准并露出 override-used,自批不采信。运行须会员
//   开关;法律保留恒 held-legal。摘要变更 compromised
//   优先一切;覆盖分母未注入恒 null。一律抽象单位,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   choiceAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireSatisficingAlternative {
  ref: string;
  metrics?: Record<string, number | null | undefined>;
  feasible?: boolean;
  evidenceRef?: string;
}

export interface AutoAcquireSatisficingCriterion {
  ref: string;
  direction: 'gte' | 'lte';
  aspirationUnits: number;
}

export interface AutoAcquireSatisficingCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  chosenRef?: string;
  alternatives?: AutoAcquireSatisficingAlternative[];
  criteria?: AutoAcquireSatisficingCriterion[];
  declaredSatisfactory?: boolean;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireSatisficingConfig {
  maxSearchSteps?: number;
  minAspirationUnits?: number;
  expectedJobs?: number;
}

export type AutoAcquireSatisficingVerdict =
  | 'satisficing'
  | 'skipped-satisfactory'
  | 'aspiration-unmet'
  | 'no-satisfactory-alternative'
  | 'search-budget-exceeded'
  | 'aspiration-not-injected'
  | 'aspiration-too-low'
  | 'satisfaction-mismatch'
  | 'incomplete'
  | 'chosen-missing'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised'
  | 'unknown-no-evidence';

export interface AutoAcquireSatisficingResult {
  jobId: string;
  verdict: AutoAcquireSatisficingVerdict;
  chosenRef: string | null;
  chosenSatisfactory: boolean | null;
  firstSatisfactoryRef: string | null;
  satisfactoryAlternatives: string[];
  skippedSatisfactory: string[];
  unmetCriteria: string[];
  examinedCount: number | null;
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

export interface AutoAcquireSatisficingSummary {
  jobs: number;
  satisficing: number;
  unmet: number;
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

export function evaluateAutoAcquireSatisficing(
  c: AutoAcquireSatisficingCase,
  config: AutoAcquireSatisficingConfig = {},
  enabled = false,
): AutoAcquireSatisficingResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  for (const [k, v] of Object.entries(config)) if (v !== undefined) num(v, k);
  const alts = c.alternatives ?? [];
  const criteria = c.criteria ?? [];
  const seenAlt = new Set<string>();
  for (const a of alts) {
    if (!a.ref) bad('备选 ref 必填');
    if (seenAlt.has(a.ref)) bad(`重复备选引用 ${a.ref}`);
    seenAlt.add(a.ref);
    if (a.evidenceRef && FORBIDDEN.test(a.evidenceRef)) bad('凭证字段恒挡');
    for (const [k, v] of Object.entries(a.metrics ?? {})) if (v != null) num(v, `metric ${k}`);
  }
  const seenCrit = new Set<string>();
  for (const k of criteria) {
    if (!k.ref) bad('判据 ref 必填');
    if (seenCrit.has(k.ref)) bad(`重复判据引用 ${k.ref}`);
    seenCrit.add(k.ref);
    if (k.direction !== 'gte' && k.direction !== 'lte') bad(`判据方向非法 ${k.ref}`);
    num(k.aspirationUnits, `aspiration ${k.ref}`);
  }
  const reasons: string[] = [];
  const excluded: string[] = [];
  const usable: AutoAcquireSatisficingAlternative[] = [];
  for (const a of alts) {
    if (a.feasible === false) {
      excluded.push(a.ref);
      reasons.push(`infeasible-excluded ${a.ref} 不可行备选不算达标`);
      continue;
    }
    if (!a.evidenceRef) {
      excluded.push(a.ref);
      reasons.push(`unproven-excluded ${a.ref} 无证据备选不算达标`);
      continue;
    }
    usable.push(a);
  }
  const chosenRaw = c.chosenRef ? alts.find((a) => a.ref === c.chosenRef) : undefined;
  const chosenIdx = c.chosenRef ? usable.findIndex((a) => a.ref === c.chosenRef) : -1;
  const chosen = chosenIdx >= 0 ? usable[chosenIdx] : undefined;

  const unmetOf = (a: AutoAcquireSatisficingAlternative): string[] | null => {
    const unmet: string[] = [];
    for (const k of criteria) {
      const v = a.metrics?.[k.ref];
      if (v == null) return null;
      if (k.direction === 'gte' ? v < k.aspirationUnits : v > k.aspirationUnits) unmet.push(k.ref);
    }
    return unmet;
  };
  const missingMetric = criteria.length > 0
    && usable.some((a) => unmetOf(a) === null);
  const satisfactory: string[] = [];
  if (criteria.length > 0 && !missingMetric) {
    for (const a of usable) if (unmetOf(a)!.length === 0) satisfactory.push(a.ref);
  }
  const firstSatisfactory = satisfactory[0] ?? null;
  const chosenUnmet = chosen && criteria.length > 0 && !missingMetric ? unmetOf(chosen) : null;
  const chosenSatisfactory = chosenUnmet === null ? null : chosenUnmet.length === 0;
  const skipped = chosenIdx > 0
    ? usable.slice(0, chosenIdx).filter((a) => satisfactory.includes(a.ref)).map((a) => a.ref)
    : [];
  const examined = chosenIdx >= 0 ? chosenIdx + 1 : null;
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  if (c.overrideApprovalRef && !overrideUsed) reasons.push('自批/他人批准不采信');
  const aspirationTooLow = config.minAspirationUnits !== undefined
    && criteria.some((k) => k.direction === 'gte' && k.aspirationUnits < config.minAspirationUnits!);
  const overBudget = config.maxSearchSteps !== undefined
    && examined !== null && examined > config.maxSearchSteps;

  let verdict: AutoAcquireSatisficingVerdict;
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) {
    verdict = 'compromised'; reasons.push('摘要变更 compromised 优先');
  } else if (c.legalHold) {
    verdict = 'held-legal'; reasons.push('法律保留恒挡');
  } else if (!c.membershipSwitchRef) {
    verdict = 'membership-switch-missing'; reasons.push('运行须会员开关引用');
  } else if (alts.length === 0) {
    verdict = 'unknown-no-evidence'; reasons.push('无备选证据,不垫判定');
  } else if (criteria.length === 0) {
    verdict = 'aspiration-not-injected';
    reasons.push('抱负水平判据未注入,不拿默认门槛冒充已定抱负');
  } else if (!c.chosenRef || !chosenRaw) {
    verdict = 'chosen-missing'; reasons.push('所选不在备选表里,不垫判定');
  } else if (!chosen || missingMetric) {
    verdict = 'incomplete';
    reasons.push('所选不可行/无证据或可用备选缺判据指标,缺一不算达标不垫');
  } else if (c.declaredSatisfactory !== undefined
    && c.declaredSatisfactory !== chosenSatisfactory) {
    verdict = 'satisfaction-mismatch'; reasons.push('声明达标与逐判据重算不符');
  } else if (aspirationTooLow && !overrideUsed) {
    verdict = 'aspiration-too-low';
    reasons.push(`抱负水平低于注入下限 ${config.minAspirationUnits},满意化不是低标准借口`);
  } else if (satisfactory.length === 0 && !overrideUsed) {
    verdict = 'no-satisfactory-alternative';
    reasons.push('全表无一达标,抱负太高须下调重搜,不硬选未达标者冒充够好');
  } else if (chosenSatisfactory === false && !overrideUsed) {
    verdict = 'aspiration-unmet';
    reasons.push(`所选未达抱负水平,未达判据 ${chosenUnmet!.join(',')},首个达标者 ${firstSatisfactory}`);
  } else if (skipped.length > 0 && !overrideUsed) {
    verdict = 'skipped-satisfactory';
    reasons.push(`跳过已达标者 ${skipped.join(',')} 继续找,那是优化不是满意化`);
  } else if (overBudget && !overrideUsed) {
    verdict = 'search-budget-exceeded';
    reasons.push(`搜索步数 ${examined} 超注入上限 ${config.maxSearchSteps}`);
  } else {
    verdict = 'satisficing';
    reasons.push(overrideUsed && (skipped.length > 0 || chosenSatisfactory === false || overBudget || aspirationTooLow)
      ? '经指挥官破例放行,不冒充满意化达标'
      : `所选即搜索序第一个达标者,看到第 ${examined} 个停,够好即停不求最优`);
    if (overrideUsed) reasons.push('override-used 指挥官破例露出');
  }
  const passed = enabled && verdict === 'satisficing';
  return {
    jobId: c.jobId, verdict,
    chosenRef: c.chosenRef ?? null,
    chosenSatisfactory,
    firstSatisfactoryRef: firstSatisfactory,
    satisfactoryAlternatives: satisfactory,
    skippedSatisfactory: skipped,
    unmetCriteria: chosenUnmet ?? [],
    examinedCount: examined,
    excludedAlternatives: excluded,
    overrideUsed, choiceAllowed: passed, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
    reasons,
  };
}

export function summarizeAutoAcquireSatisficing(
  cases: AutoAcquireSatisficingCase[],
  config: AutoAcquireSatisficingConfig = {},
  enabled = false,
): AutoAcquireSatisficingSummary {
  if (cases.length === 0) bad('空批不通过');
  const results = cases.map((c) => evaluateAutoAcquireSatisficing(c, config, enabled));
  const assets = new Map<string, number>();
  for (const c of cases) assets.set(c.assetRef, (assets.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...assets.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}:${r.chosenSatisfactory}`).join('|'));
  const declared = cases[0].declaredFingerprint;
  return {
    jobs: cases.length,
    satisficing: results.filter((r) => r.verdict === 'satisficing').length,
    unmet: results.filter((r) => r.verdict === 'aspiration-unmet'
      || r.verdict === 'no-satisfactory-alternative').length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint,
    fingerprintMatches: declared === undefined ? null : declared === fingerprint,
    duplicateAssets,
    passed: enabled && duplicateAssets.length === 0 && results.every((r) => r.passed),
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireSatisficingChoosable(
  c: AutoAcquireSatisficingCase,
  config: AutoAcquireSatisficingConfig = {},
  enabled = false,
): AutoAcquireSatisficingResult {
  const r = evaluateAutoAcquireSatisficing(c, config, enabled);
  if (!r.choiceAllowed) bad(`满意化判定 ${r.verdict} 不许选`);
  return r;
}
