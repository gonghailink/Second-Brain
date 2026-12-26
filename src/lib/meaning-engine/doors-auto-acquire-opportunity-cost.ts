// 意义引擎自动化机会成本口径 · 真接线新功能片 (liudi-new-s5w222-1225, 2026-12-25)
//
// 管"选了这一条路,放弃的最好那条值多少":与沉没片分工——
// 沉没管已花掉的该不该影响下一步;边际管再跑一轮增量值
// 不值;本片管选择本身:机会成本 = 被放弃的可行备选里净值
// 最高者(不低于什么都不做的零基线),后悔值 = 全场最高净值
// − 所选净值,逐件重算不采信声明。
// - 备选逐件过门:feasible=false 的不可行备选逐件点名排除,
//   净值再高不计入机会成本,不拿做不到的方案吓人;无证据
//   引用的备选判 unproven 排除点名,不拿幻想备选抬价;所选
//   本身无证据引用判 incomplete 不垫。
// - 数必须齐:可行且有证据的备选缺收益/成本任一判
//   incomplete 不垫判定;所选不在备选表里判 chosen-missing;
//   备选表空/未注入判 unknown-no-evidence,机会成本恒 null。
// - 判定:后悔值零判 chosen-best(所选即全场最高,含并列);
//   后悔值正且不超注入容忍上限判 within-tolerance 露出;
//   超上限或未注入上限判 opportunity-loss 点名最好备选;
//   容忍上限未注入不冒充可容忍。机会成本占比 = 机会成本/
//   所选收益,所选收益零恒 null;占比上限注入才判
//   opportunity-heavy,未注入不判定。
// - 声明机会成本与重算不符判 opportunity-mismatch。破例唯
//   指挥官:机会损失仍要选须指挥官批准并露出 override-used,
//   自批不采信。运行须会员开关;法律保留恒 held-legal。
//   摘要变更 compromised 优先一切;覆盖分母未注入恒 null;
//   重复备选引用/凭证字段/坏配置直接抛。一律抽象单位,
//   price=null,不写死价格。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   choiceAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireOpportunityAlternative {
  ref: string;
  benefitUnits?: number | null;
  costUnits?: number | null;
  feasible?: boolean;
  evidenceRef?: string;
}

export interface AutoAcquireOpportunityCostCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  chosenRef?: string;
  alternatives?: AutoAcquireOpportunityAlternative[];
  declaredOpportunityCostUnits?: number | null;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireOpportunityCostConfig {
  maxRegretUnits?: number;
  maxOpportunityRatio?: number;
  expectedJobs?: number;
}

export type AutoAcquireOpportunityCostVerdict =
  | 'chosen-best'
  | 'within-tolerance'
  | 'opportunity-loss'
  | 'opportunity-heavy'
  | 'incomplete'
  | 'chosen-missing'
  | 'opportunity-mismatch'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised'
  | 'unknown-no-evidence';

export interface AutoAcquireOpportunityCostResult {
  jobId: string;
  verdict: AutoAcquireOpportunityCostVerdict;
  chosenRef: string | null;
  chosenNetUnits: number | null;
  bestAlternativeRef: string | null;
  opportunityCostUnits: number | null;
  regretUnits: number | null;
  opportunityRatio: number | null;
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

export interface AutoAcquireOpportunityCostSummary {
  jobs: number;
  chosenBest: number;
  opportunityLoss: number;
  totalOpportunityCostUnits: number;
  totalRegretUnits: number;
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
function nonNeg(v: number | null | undefined, name: string): number | null {
  if (v == null) return null;
  num(v, name);
  if (v < 0) bad(`${name} 不得为负`);
  return v;
}
function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

export function evaluateAutoAcquireOpportunityCost(
  c: AutoAcquireOpportunityCostCase,
  config: AutoAcquireOpportunityCostConfig = {},
  enabled = false,
): AutoAcquireOpportunityCostResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  for (const [k, v] of Object.entries(config)) if (v !== undefined) num(v, k);
  const alts = c.alternatives ?? [];
  const seen = new Set<string>();
  for (const a of alts) {
    if (!a.ref) bad('备选 ref 必填');
    if (seen.has(a.ref)) bad(`重复备选引用 ${a.ref}`);
    seen.add(a.ref);
    if (a.evidenceRef && FORBIDDEN.test(a.evidenceRef)) bad('凭证字段恒挡');
    nonNeg(a.benefitUnits, 'benefitUnits');
    nonNeg(a.costUnits, 'costUnits');
  }
  const reasons: string[] = [];
  const excluded: string[] = [];
  const usable: { ref: string; benefit: number; net: number }[] = [];
  let incompleteUsable = false;
  for (const a of alts) {
    if (a.feasible === false) {
      excluded.push(a.ref);
      reasons.push(`infeasible-excluded ${a.ref} 不可行备选不计入机会成本`);
      continue;
    }
    if (!a.evidenceRef) {
      excluded.push(a.ref);
      reasons.push(`unproven-excluded ${a.ref} 无证据备选不计入,不拿幻想备选抬价`);
      continue;
    }
    if (a.benefitUnits == null || a.costUnits == null) { incompleteUsable = true; continue; }
    usable.push({ ref: a.ref, benefit: a.benefitUnits, net: a.benefitUnits - a.costUnits });
  }
  const chosen = c.chosenRef ? usable.find((u) => u.ref === c.chosenRef) : undefined;
  const chosenRaw = c.chosenRef ? alts.find((a) => a.ref === c.chosenRef) : undefined;
  const foregone = usable.filter((u) => u.ref !== c.chosenRef);
  const bestForegone = foregone.length
    ? foregone.reduce((m, u) => (u.net > m.net ? u : m)) : null;
  const opportunityCost = chosen
    ? Math.max(0, bestForegone?.net ?? 0) : null;
  const bestOverallNet = usable.length ? Math.max(...usable.map((u) => u.net), 0) : null;
  const regret = chosen && bestOverallNet !== null ? bestOverallNet - chosen.net : null;
  const ratio = opportunityCost !== null && chosen && chosen.benefit > 0
    ? opportunityCost / chosen.benefit : null;
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  if (c.overrideApprovalRef && !overrideUsed) reasons.push('自批/他人批准不采信');

  let verdict: AutoAcquireOpportunityCostVerdict;
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) {
    verdict = 'compromised'; reasons.push('摘要变更 compromised 优先');
  } else if (c.legalHold) {
    verdict = 'held-legal'; reasons.push('法律保留恒挡');
  } else if (!c.membershipSwitchRef) {
    verdict = 'membership-switch-missing'; reasons.push('运行须会员开关引用');
  } else if (alts.length === 0) {
    verdict = 'unknown-no-evidence'; reasons.push('无备选证据,机会成本恒 null 不垫');
  } else if (!c.chosenRef || !chosenRaw) {
    verdict = 'chosen-missing'; reasons.push('所选不在备选表里,不垫判定');
  } else if (!chosen || incompleteUsable) {
    verdict = 'incomplete';
    reasons.push('所选无证据/数不齐或可行备选缺收益成本,缺一不垫判定');
  } else if (c.declaredOpportunityCostUnits != null
    && c.declaredOpportunityCostUnits !== opportunityCost) {
    verdict = 'opportunity-mismatch'; reasons.push('声明机会成本与重算(最好被放弃备选净值,零基线)不符');
  } else if (regret !== null && regret > 0 && !overrideUsed) {
    if (config.maxRegretUnits !== undefined && regret <= config.maxRegretUnits) {
      verdict = 'within-tolerance';
      reasons.push(`后悔值 ${regret} 不超注入容忍上限,最好备选 ${bestForegone?.ref ?? '什么都不做'} 露出`);
    } else {
      verdict = 'opportunity-loss';
      reasons.push(`所选净值低于最好被放弃备选 ${bestForegone?.ref ?? '什么都不做'},后悔值 ${regret}`);
    }
  } else if (config.maxOpportunityRatio !== undefined && ratio !== null
    && ratio > config.maxOpportunityRatio) {
    verdict = 'opportunity-heavy'; reasons.push('机会成本占所选收益比超注入上限,露出警告');
  } else {
    verdict = 'chosen-best';
    reasons.push(overrideUsed && regret !== null && regret > 0
      ? `机会损失后悔值 ${regret} 经指挥官破例放行,不冒充所选最优`
      : '所选净值即全场最高(含并列/零基线),后悔值零');
    if (overrideUsed) reasons.push('override-used 指挥官破例露出');
  }
  const passed = enabled && (verdict === 'chosen-best' || verdict === 'within-tolerance');
  return {
    jobId: c.jobId, verdict,
    chosenRef: c.chosenRef ?? null,
    chosenNetUnits: chosen?.net ?? null,
    bestAlternativeRef: bestForegone && bestForegone.net > 0 ? bestForegone.ref : null,
    opportunityCostUnits: opportunityCost,
    regretUnits: regret,
    opportunityRatio: ratio,
    excludedAlternatives: excluded,
    overrideUsed, choiceAllowed: passed, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
    reasons,
  };
}

export function summarizeAutoAcquireOpportunityCost(
  cases: AutoAcquireOpportunityCostCase[],
  config: AutoAcquireOpportunityCostConfig = {},
  enabled = false,
): AutoAcquireOpportunityCostSummary {
  if (cases.length === 0) bad('空批不通过');
  const results = cases.map((c) => evaluateAutoAcquireOpportunityCost(c, config, enabled));
  const assets = new Map<string, number>();
  for (const c of cases) assets.set(c.assetRef, (assets.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...assets.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}:${r.opportunityCostUnits}`).join('|'));
  const declared = cases[0].declaredFingerprint;
  return {
    jobs: cases.length,
    chosenBest: results.filter((r) => r.verdict === 'chosen-best').length,
    opportunityLoss: results.filter((r) => r.verdict === 'opportunity-loss').length,
    totalOpportunityCostUnits: results.reduce((s, r) => s + (r.opportunityCostUnits ?? 0), 0),
    totalRegretUnits: results.reduce((s, r) => s + (r.regretUnits ?? 0), 0),
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint,
    fingerprintMatches: declared === undefined ? null : declared === fingerprint,
    duplicateAssets,
    passed: enabled && duplicateAssets.length === 0 && results.every((r) => r.passed),
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireOpportunityCostChoosable(
  c: AutoAcquireOpportunityCostCase,
  config: AutoAcquireOpportunityCostConfig = {},
  enabled = false,
): AutoAcquireOpportunityCostResult {
  const r = evaluateAutoAcquireOpportunityCost(c, config, enabled);
  if (!r.choiceAllowed) bad(`机会成本判定 ${r.verdict} 不许选`);
  return r;
}
