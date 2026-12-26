// 意义引擎自动化边际口径 · 真接线新功能片 (liudi-new-s5w220-1225, 2026-12-25)
//
// 管"再跑一轮/再加一件还值不值":与成本片分工——成本管
// 一次任务总共花多少、每件摊多少;效率管尝试产出比;
// 本片管边际判定本身:增量收益对增量成本、边际递减、
// 盈亏平衡点、停跑线。沉没成本恒不进边际判定。
// - 增量必须注入:marginalBenefitUnits 与 marginalCostUnits
//   缺一判 incomplete 不垫判定;收益成本一律抽象单位,
//   price=null,不写死价格,不拿总收益冒充边际收益。
// - 边际净值 = 增量收益 − 增量成本;边际比 = 收益/成本,
//   成本为零恒 null 不除零编造;净值负判 negative-margin,
//   比值低于 minMarginRatio(注入才判定)判 thin-margin。
// - 边际递减:逐轮边际净值序列重算,连续递减轮数达
//   diminishingStreakLimit(注入才判定)判 diminishing-returns;
//   序列未注入递减恒 null,不拿单轮冒充趋势。
// - 盈亏平衡:固定成本与单位边际贡献注入才算平衡件数,
//   单位贡献非正恒 null(永远回不了本明标 never-break-even);
//   已产出未达平衡且边际已负判 below-break-even-negative。
// - 停跑线:边际净值连续为负达 stopAfterNegativeStreak
//   (注入才判定)判 stop-recommended;未注入不下停跑结论。
// - 机会成本注入才进判定:净值须再减 opportunityCostUnits,
//   未注入机会成本恒 null 明标未计,不假装为零。
// - 破例唯指挥官:负边际仍要跑须指挥官批准并露出
//   override-used,自批不采信。运行须会员开关;法律保留
//   恒 held-legal。摘要变更 compromised 优先一切;无增量
//   证据 unknown-no-evidence;覆盖分母未注入恒 null;
//   凭证字段/坏配置直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   runAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireMarginRound {
  roundId: string;
  marginalBenefitUnits: number;
  marginalCostUnits: number;
  evidenceRef: string;
  at: string;
}

export interface AutoAcquireMarginCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  rounds: AutoAcquireMarginRound[];
  fixedCostUnits?: number | null;
  unitContributionUnits?: number | null;
  itemsProduced?: number;
  opportunityCostUnits?: number | null;
  declaredMarginalNetUnits?: number | null;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireMarginConfig {
  minMarginRatio?: number;
  diminishingStreakLimit?: number;
  stopAfterNegativeStreak?: number;
  expectedJobs?: number;
}

export type AutoAcquireMarginVerdict =
  | 'positive-margin'
  | 'incomplete'
  | 'negative-margin'
  | 'thin-margin'
  | 'diminishing-returns'
  | 'stop-recommended'
  | 'never-break-even'
  | 'below-break-even-negative'
  | 'margin-mismatch'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised'
  | 'unknown-no-evidence';

export interface AutoAcquireMarginResult {
  jobId: string;
  verdict: AutoAcquireMarginVerdict;
  rounds: number;
  lastMarginalNetUnits: number | null;
  lastMarginRatio: number | null;
  netAfterOpportunityUnits: number | null;
  opportunityCostUnits: number | null;
  diminishingStreak: number | null;
  negativeStreak: number;
  breakEvenItems: number | null;
  overrideUsed: boolean;
  runAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireMarginSummary {
  jobs: number;
  positive: number;
  negative: number;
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

export function evaluateAutoAcquireMargin(
  c: AutoAcquireMarginCase,
  config: AutoAcquireMarginConfig = {},
  enabled = false,
): AutoAcquireMarginResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  const now = Date.parse(c.now);
  if (!Number.isFinite(now)) bad('now 非法');
  const seen = new Set<string>();
  let prev = -Infinity;
  for (const r of c.rounds) {
    if (seen.has(r.roundId)) bad(`重复 roundId ${r.roundId}`);
    seen.add(r.roundId);
    if (!r.evidenceRef) bad('轮次须 evidenceRef');
    if (FORBIDDEN.test(r.roundId) || FORBIDDEN.test(r.evidenceRef)) bad('凭证字段恒挡');
    num(r.marginalBenefitUnits, 'marginalBenefitUnits');
    num(r.marginalCostUnits, 'marginalCostUnits');
    if (r.marginalBenefitUnits < 0 || r.marginalCostUnits < 0) bad('增量不得为负');
    const at = Date.parse(r.at);
    if (!Number.isFinite(at) || at > now) bad('轮次时刻非法/未来');
    if (at < prev) bad('轮次时刻倒序');
    prev = at;
  }
  for (const [k, v] of Object.entries(config)) {
    if (v !== undefined) num(v, k);
  }
  const reasons: string[] = [];
  const nets = c.rounds.map((r) => r.marginalBenefitUnits - r.marginalCostUnits);
  const last = c.rounds[c.rounds.length - 1];
  const lastNet = last ? nets[nets.length - 1] : null;
  const lastRatio = last && last.marginalCostUnits > 0
    ? last.marginalBenefitUnits / last.marginalCostUnits : null;
  let negStreak = 0;
  for (let i = nets.length - 1; i >= 0 && nets[i] < 0; i--) negStreak++;
  let dimStreak: number | null = null;
  if (nets.length >= 2) {
    dimStreak = 0;
    for (let i = nets.length - 1; i >= 1 && nets[i] < nets[i - 1]; i--) dimStreak++;
  }
  const opp = c.opportunityCostUnits ?? null;
  if (opp !== null) num(opp, 'opportunityCostUnits');
  const netAfterOpp = lastNet !== null && opp !== null ? lastNet - opp : null;
  let breakEven: number | null = null;
  let neverBreakEven = false;
  if (c.fixedCostUnits != null && c.unitContributionUnits != null) {
    num(c.fixedCostUnits, 'fixedCostUnits');
    num(c.unitContributionUnits, 'unitContributionUnits');
    if (c.unitContributionUnits <= 0) neverBreakEven = true;
    else breakEven = Math.ceil(c.fixedCostUnits / c.unitContributionUnits);
  }
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  if (c.overrideApprovalRef && !overrideUsed) reasons.push('自批/他人批准不采信');

  let verdict: AutoAcquireMarginVerdict;
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) {
    verdict = 'compromised'; reasons.push('摘要变更 compromised 优先');
  } else if (c.legalHold) {
    verdict = 'held-legal'; reasons.push('法律保留恒挡');
  } else if (!c.membershipSwitchRef) {
    verdict = 'membership-switch-missing'; reasons.push('运行须会员开关引用');
  } else if (c.rounds.length === 0) {
    verdict = 'unknown-no-evidence'; reasons.push('无增量轮次证据');
  } else if (c.declaredMarginalNetUnits != null && c.declaredMarginalNetUnits !== lastNet) {
    verdict = 'margin-mismatch'; reasons.push('声明边际净值与重算不符');
  } else if (neverBreakEven) {
    verdict = 'never-break-even'; reasons.push('单位边际贡献非正,永远回不了本');
  } else if (config.stopAfterNegativeStreak !== undefined && negStreak >= config.stopAfterNegativeStreak && !overrideUsed) {
    verdict = 'stop-recommended'; reasons.push(`边际连续为负 ${negStreak} 轮达停跑线`);
  } else if (lastNet !== null && lastNet < 0 && !overrideUsed) {
    verdict = breakEven !== null && (c.itemsProduced ?? 0) < breakEven
      ? 'below-break-even-negative' : 'negative-margin';
    reasons.push('末轮边际净值为负');
  } else if (config.diminishingStreakLimit !== undefined && dimStreak !== null && dimStreak >= config.diminishingStreakLimit) {
    verdict = 'diminishing-returns'; reasons.push(`边际连续递减 ${dimStreak} 轮`);
  } else if (config.minMarginRatio !== undefined && lastRatio !== null && lastRatio < config.minMarginRatio) {
    verdict = 'thin-margin'; reasons.push('边际比低于注入下限');
  } else {
    verdict = 'positive-margin';
    if (overrideUsed) reasons.push('override-used 指挥官破例露出');
    if (opp === null) reasons.push('机会成本未注入未计,不假装为零');
  }
  const passed = enabled && verdict === 'positive-margin';
  return {
    jobId: c.jobId, verdict, rounds: c.rounds.length,
    lastMarginalNetUnits: lastNet, lastMarginRatio: lastRatio,
    netAfterOpportunityUnits: netAfterOpp, opportunityCostUnits: opp,
    diminishingStreak: dimStreak, negativeStreak: negStreak,
    breakEvenItems: breakEven, overrideUsed,
    runAllowed: passed, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
    reasons,
  };
}

export function summarizeAutoAcquireMargin(
  cases: AutoAcquireMarginCase[],
  config: AutoAcquireMarginConfig = {},
  enabled = false,
): AutoAcquireMarginSummary {
  if (cases.length === 0) bad('空批不通过');
  const results = cases.map((c) => evaluateAutoAcquireMargin(c, config, enabled));
  const assets = new Map<string, number>();
  for (const c of cases) assets.set(c.assetRef, (assets.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...assets.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}:${r.lastMarginalNetUnits}`).join('|'));
  const declared = cases[0].declaredFingerprint;
  return {
    jobs: cases.length,
    positive: results.filter((r) => r.verdict === 'positive-margin').length,
    negative: results.filter((r) => r.negativeStreak > 0).length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint,
    fingerprintMatches: declared === undefined ? null : declared === fingerprint,
    duplicateAssets,
    passed: enabled && duplicateAssets.length === 0 && results.every((r) => r.passed),
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireMarginRunnable(
  c: AutoAcquireMarginCase,
  config: AutoAcquireMarginConfig = {},
  enabled = false,
): AutoAcquireMarginResult {
  const r = evaluateAutoAcquireMargin(c, config, enabled);
  if (!r.runAllowed) bad(`边际判定 ${r.verdict} 不许跑`);
  return r;
}
