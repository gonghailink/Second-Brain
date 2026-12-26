// 意义引擎自动化成本口径 · 真接线新功能片 (liudi-new-s5w214-1225, 2026-12-25)
//
// 管"自动化获取一次任务到底花了多少、每件成功产出摊多少、
// 估算与实际差多少、边际再跑一件要多少":
// 与预算片分工——预算管多信封分配账还剩多少,配额管周期总量,
// 速率管滚动窗跑多快;本片管成本本身的归集与摊算:
// 固定成本与变动成本分开,失败重试成本不许藏,沉没成本
// 不进边际判定,无成功产出时单位成本恒 null 不编造。
// - 成本构成必须注入:fixedCostUnits(每任务固定)与
//   variableCostPerAttemptUnits(每次尝试变动)缺一判
//   incomplete 不垫判定,不拿默认值冒充定版费率;
//   金额一律抽象成本单位,price=null,不写死价格。
// - 逐次尝试入账:attempts 逐件带 outcome 与 evidenceRef,
//   总成本重算 = fixed + attempts×variable + 附加项合计;
//   声称总成本不符点名 cost-mismatch。
// - 失败成本露出:failedAttempts 与其变动成本单列
//   failureCostUnits,失败占比超 maxFailureCostRatio
//   (注入才判定)判 failure-cost-excess;未注入恒 null。
// - 单位成本:成功产出 itemsProduced 为零恒 null 不除零
//   编造;超 maxUnitCostUnits(注入才判定)判 unit-cost-excess。
// - 估算偏差:estimatedCostUnits 注入才算偏差率,
//   超 maxEstimateVarianceRatio 判 estimate-variance;
//   未注入偏差恒 null,不拿实际冒充估算准。
// - 边际成本:再跑一件的边际 = variable×预计尝试倍数
//   (expectedAttemptsPerItem 注入才算,未注入恒 null);
//   沉没成本 sunkCostUnits 单列露出,恒不进边际与
//   单位成本分子,防沉没成本绑架继续跑的判定。
// - 成本上限:jobCostCapUnits 注入时总成本超限恒挡
//   cost-cap-exceeded,唯指挥官批准破例并露出
//   overage-used,自批不采信;未注入上限恒 null 不判定。
// - 附加成本项 extraCosts 逐项带类别与证据,无证据
//   附加项恒挡;类别冒充权限/凭证恒挡。
// - 运行须会员开关:成本再低也须 membershipSwitchRef,
//   开关只管资格不降成本。法律保留恒 held-legal。
// - 摘要变更 compromised 优先一切;无尝试恒
//   unknown-no-evidence;覆盖分母未注入恒 null;
//   重复尝试/凭证字段/坏配置直接抛。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   runAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。220/221/222 为指挥官
//   报数,明标未独立核验,不进成本账冒充实测。

export type AutoAcquireCostExtraCategory =
  | 'fetch'
  | 'compute'
  | 'storage'
  | 'send-judge'
  | 'retry'
  | 'other';

export interface AutoAcquireCostAttempt {
  attemptId: string;
  outcome: 'success' | 'failure';
  evidenceRef: string;
  at: string;
}

export interface AutoAcquireCostExtra {
  category: AutoAcquireCostExtraCategory;
  units: number;
  evidenceRef: string;
}

export interface AutoAcquireCostCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  attempts: AutoAcquireCostAttempt[];
  extraCosts?: AutoAcquireCostExtra[];
  /** 成功产出件数;零时单位成本恒 null。 */
  itemsProduced: number;
  /** 沉没成本;单列露出,恒不进边际/单位成本。 */
  sunkCostUnits?: number;
  estimatedCostUnits?: number | null;
  declaredTotalCostUnits?: number | null;
  now: string;
  overageApprovalRef?: string;
  overageApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireCostConfig {
  fixedCostUnits?: number;
  variableCostPerAttemptUnits?: number;
  maxFailureCostRatio?: number;
  maxUnitCostUnits?: number;
  maxEstimateVarianceRatio?: number;
  expectedAttemptsPerItem?: number;
  jobCostCapUnits?: number;
  expectedJobs?: number;
  declaredFingerprint?: string;
}

export type AutoAcquireCostVerdict =
  | 'costed'
  | 'incomplete'
  | 'cost-mismatch'
  | 'failure-cost-excess'
  | 'unit-cost-excess'
  | 'estimate-variance'
  | 'cost-cap-exceeded'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised'
  | 'unknown-no-evidence';

export interface AutoAcquireCostResult {
  jobId: string;
  verdict: AutoAcquireCostVerdict;
  totalCostUnits: number | null;
  fixedCostUnits: number | null;
  variableCostUnits: number | null;
  extraCostUnits: number;
  failureCostUnits: number | null;
  failureCostRatio: number | null;
  unitCostUnits: number | null;
  estimateVarianceRatio: number | null;
  marginalCostUnits: number | null;
  sunkCostUnits: number;
  overageUsed: boolean;
  problems: string[];
  runAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
}

const CREDENTIAL_KEYS = ['credential', 'token', 'secret', 'password', 'apiKey', 'rawSecret'];
const DIGEST_RE = /^[0-9a-f]{64}$/;

function assertNoCredentialKeys(obj: unknown, path: string): void {
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (CREDENTIAL_KEYS.includes(k)) throw new Error(`credential field forbidden: ${path}.${k}`);
      assertNoCredentialKeys(v, `${path}.${k}`);
    }
  }
}

function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function evaluateAutoAcquireCost(
  c: AutoAcquireCostCase,
  config: AutoAcquireCostConfig = {},
  enabled = false,
): AutoAcquireCostResult {
  assertNoCredentialKeys(c, 'case');
  if (!DIGEST_RE.test(c.payloadDigest) || !DIGEST_RE.test(c.currentDigest)) {
    throw new Error('digest must be 64 hex chars');
  }
  if (!Number.isInteger(c.itemsProduced) || c.itemsProduced < 0) {
    throw new Error('itemsProduced must be non-negative integer');
  }
  const sunk = c.sunkCostUnits ?? 0;
  if (!(sunk >= 0)) throw new Error('sunkCostUnits must be >= 0');
  const seen = new Set<string>();
  let failures = 0;
  for (const a of c.attempts) {
    if (seen.has(a.attemptId)) throw new Error(`duplicate attemptId: ${a.attemptId}`);
    seen.add(a.attemptId);
    if (!a.evidenceRef) throw new Error(`attempt missing evidenceRef: ${a.attemptId}`);
    if (a.outcome === 'failure') failures++;
    else if (a.outcome !== 'success') throw new Error(`unknown outcome: ${a.outcome}`);
    if (Date.parse(a.at) > Date.parse(c.now)) throw new Error(`future attempt: ${a.attemptId}`);
  }
  let extra = 0;
  for (const e of c.extraCosts ?? []) {
    if (!e.evidenceRef) throw new Error('extra cost missing evidenceRef');
    if (!(e.units > 0)) throw new Error('extra cost units must be > 0');
    extra += e.units;
  }
  for (const [k, v] of Object.entries(config)) {
    if (typeof v === 'number' && !(v >= 0)) throw new Error(`config ${k} must be >= 0`);
  }

  const problems: string[] = [];
  const fixed = config.fixedCostUnits ?? null;
  const variablePer = config.variableCostPerAttemptUnits ?? null;
  const variable = variablePer === null ? null : variablePer * c.attempts.length;
  const total = fixed === null || variable === null ? null : fixed + variable + extra;
  const failureCost = variablePer === null ? null : variablePer * failures;
  const failureRatio =
    failureCost === null || total === null || total === 0 ? null : failureCost / total;
  const unitCost =
    total === null || c.itemsProduced === 0 ? null : total / c.itemsProduced;
  const variance =
    c.estimatedCostUnits == null || total === null || c.estimatedCostUnits === 0
      ? null
      : Math.abs(total - c.estimatedCostUnits) / c.estimatedCostUnits;
  const marginal =
    variablePer === null || config.expectedAttemptsPerItem === undefined
      ? null
      : variablePer * config.expectedAttemptsPerItem;

  let verdict: AutoAcquireCostVerdict = 'costed';
  let overageUsed = false;

  if (c.payloadDigest !== c.currentDigest) {
    verdict = 'compromised';
    problems.push('digest-changed');
  } else if (c.legalHold) {
    verdict = 'held-legal';
    problems.push('legal-hold');
  } else if (c.attempts.length === 0) {
    verdict = 'unknown-no-evidence';
    problems.push('no-attempts');
  } else if (fixed === null || variablePer === null) {
    verdict = 'incomplete';
    problems.push('cost-rates-not-injected');
  } else if (c.declaredTotalCostUnits != null && total !== null && c.declaredTotalCostUnits !== total) {
    verdict = 'cost-mismatch';
    problems.push(`declared ${c.declaredTotalCostUnits} != recomputed ${total}`);
  } else if (
    config.jobCostCapUnits !== undefined && total !== null && total > config.jobCostCapUnits
  ) {
    if (c.overageApprovalRef && c.overageApproverRole === 'commander') {
      overageUsed = true;
      problems.push('overage-used');
    } else {
      verdict = 'cost-cap-exceeded';
      problems.push(`total ${total} > cap ${config.jobCostCapUnits}`);
    }
  }
  if (verdict === 'costed' && failureRatio !== null && config.maxFailureCostRatio !== undefined
      && failureRatio > config.maxFailureCostRatio) {
    verdict = 'failure-cost-excess';
    problems.push(`failure ratio ${failureRatio} > ${config.maxFailureCostRatio}`);
  }
  if (verdict === 'costed' && unitCost !== null && config.maxUnitCostUnits !== undefined
      && unitCost > config.maxUnitCostUnits) {
    verdict = 'unit-cost-excess';
    problems.push(`unit cost ${unitCost} > ${config.maxUnitCostUnits}`);
  }
  if (verdict === 'costed' && variance !== null && config.maxEstimateVarianceRatio !== undefined
      && variance > config.maxEstimateVarianceRatio) {
    verdict = 'estimate-variance';
    problems.push(`variance ${variance} > ${config.maxEstimateVarianceRatio}`);
  }
  if (verdict === 'costed' && !c.membershipSwitchRef) {
    verdict = 'membership-switch-missing';
    problems.push('membership-switch-missing');
  }

  return {
    jobId: c.jobId,
    verdict,
    totalCostUnits: total,
    fixedCostUnits: fixed,
    variableCostUnits: variable,
    extraCostUnits: extra,
    failureCostUnits: failureCost,
    failureCostRatio: failureRatio,
    unitCostUnits: unitCost,
    estimateVarianceRatio: variance,
    marginalCostUnits: marginal,
    sunkCostUnits: sunk,
    overageUsed,
    problems,
    runAllowed: false,
    passed: false,
    delivered: false,
    accepted: false,
    price: null,
    chainClosed: false,
  };
}

export interface AutoAcquireCostSummary {
  jobs: number;
  coverageRatio: number | null;
  fingerprint: string;
  fingerprintMatches: boolean | null;
  duplicateAssets: string[];
  results: AutoAcquireCostResult[];
  passed: false;
}

export function summarizeAutoAcquireCost(
  cases: AutoAcquireCostCase[],
  config: AutoAcquireCostConfig = {},
  enabled = false,
): AutoAcquireCostSummary {
  const results = cases.map((c) => evaluateAutoAcquireCost(c, config, enabled));
  const seen = new Map<string, number>();
  for (const c of cases) seen.set(c.assetRef, (seen.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...seen.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv1a(results.map((r) => `${r.jobId}:${r.verdict}:${r.totalCostUnits}`).join('|'));
  return {
    jobs: cases.length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint,
    fingerprintMatches:
      config.declaredFingerprint === undefined ? null : config.declaredFingerprint === fingerprint,
    duplicateAssets,
    results,
    passed: false,
  };
}

export function assertAutoAcquireCostClear(result: AutoAcquireCostResult, enabled = false): void {
  if (!enabled) throw new Error('auto-acquire cost gate is disabled (default off)');
  if (result.verdict !== 'costed') throw new Error(`cost not clear: ${result.verdict}`);
}
