// 意义引擎自动化幸存者偏差口径 · 真接线新功能片 (liudi-new-s5w235-1225, 2026-12-25)
//
// 管"只看活下来的,不许冒充全体":与回归均值/基率/可得性分工——
// 回归均值管极端后自然往回走,基率管先验多常见,可得性管凭回忆
// 估频率;本片管幸存者偏差(survivorship bias)本身:初始队列中途
// 退出/失败/失访者若被剔除,只用幸存者均值或成功率冒充全体,
// 结论系统性偏乐观。飞机弹孔只补中弹返航处,就是漏了没返航的。
// - 分母必须齐:初始件数与幸存件数缺一判 denominator-missing,
//   不拿幸存者数冒充初始分母;件数非负整数、幸存不超初始、
//   初始为零直接抛。流失率=(初始-幸存)/初始逐件重算。
// - 全体均值逐件重算:幸存均值与退出者均值齐时,全体均值 =
//   (幸存数×幸存均值+退出数×退出均值)/初始数;幸存者溢价 =
//   幸存均值-全体均值。声明全体均值差超容忍带判
//   survivorship-bias——声明恰等于幸存均值而全体更低,即拿
//   幸存者冒充全体,逐件点名。容忍带必须注入,未注入判
//   tolerance-not-injected;无声明只报重算不冒充已核对。
// - 退出者结果缺失不许垫:有流失而退出均值未报,全体均值恒
//   null,判 dropout-outcome-missing——不知道退出者怎样,就不许
//   用幸存者均值下全体结论;指标上下界注入时只报全体均值可能
//   区间 [下界,上界],不拿区间中点冒充全体均值。无流失时全体
//   均值即幸存均值,如实登记。
// - 流失门槛注入才判定:maxAttritionRate 注入时流失率超限判
//   high-attrition;未注入只登记流失率不判定,不垫门槛。
// - 差异流失:对照组初始/幸存齐时重算两组流失率差,差超注入
//   上限判 differential-attrition——一组退出得多,组间比较先
//   被流失污染;对照只报一半判 incomplete,不拿单组冒充对照。
// - 破例唯指挥官:偏差/高流失仍要采用声明须指挥官批准并露出
//   override-used,自批不采信。运行须会员开关;法律保留恒
//   held-legal。摘要变更 compromised 优先一切;覆盖分母未注入
//   恒 null。一律抽象量,price=null。
// - 默认关 fail-closed:enabled 默认 false,关着判读照常但
//   estimateAllowed/passed 恒 false、断言恒抛。
// - 本片只判读不真跑、不碰 D1;delivered=false accepted=false
//   price=null chainClosed=false,真数未翻。

export interface AutoAcquireSurvivorshipCase {
  jobId: string;
  assetRef: string;
  payloadDigest: string;
  currentDigest: string;
  membershipSwitchRef?: string;
  legalHold?: boolean;
  initialCount?: number;
  survivorCount?: number;
  survivorMean?: number;
  dropoutMean?: number;
  claimedOverallMean?: number;
  controlInitialCount?: number;
  controlSurvivorCount?: number;
  declaredFingerprint?: string;
  now: string;
  overrideApprovalRef?: string;
  overrideApproverRole?: 'commander' | 'self' | 'other';
}

export interface AutoAcquireSurvivorshipConfig {
  toleranceAbs?: number;
  maxAttritionRate?: number;
  maxDifferentialAttrition?: number;
  metricMin?: number;
  metricMax?: number;
  expectedJobs?: number;
}

export type AutoAcquireSurvivorshipVerdict =
  | 'survivorship-valid'
  | 'survivorship-bias'
  | 'dropout-outcome-missing'
  | 'high-attrition'
  | 'differential-attrition'
  | 'denominator-missing'
  | 'tolerance-not-injected'
  | 'incomplete'
  | 'held-legal'
  | 'membership-switch-missing'
  | 'compromised';

export interface AutoAcquireSurvivorshipResult {
  jobId: string;
  verdict: AutoAcquireSurvivorshipVerdict;
  dropoutCount: number | null;
  survivalRate: number | null;
  attritionRate: number | null;
  overallMean: number | null;
  survivorPremium: number | null;
  overallMeanLowerBound: number | null;
  overallMeanUpperBound: number | null;
  claimedOverallMean: number | null;
  claimedDeviation: number | null;
  controlAttritionRate: number | null;
  differentialAttrition: number | null;
  overrideUsed: boolean;
  estimateAllowed: boolean;
  passed: boolean;
  delivered: false;
  accepted: false;
  price: null;
  chainClosed: false;
  reasons: string[];
}

export interface AutoAcquireSurvivorshipSummary {
  jobs: number;
  valid: number;
  biased: number;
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
function count(v: number | undefined, name: string): void {
  if (v === undefined) return;
  num(v, name);
  if (!Number.isInteger(v) || v < 0) bad(`${name} 须非负整数`);
}
function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
}

export function evaluateAutoAcquireSurvivorship(
  c: AutoAcquireSurvivorshipCase,
  config: AutoAcquireSurvivorshipConfig = {},
  enabled = false,
): AutoAcquireSurvivorshipResult {
  if (!c.jobId || !c.assetRef) bad('jobId/assetRef 必填');
  if (!DIGEST.test(c.payloadDigest) || !DIGEST.test(c.currentDigest)) bad('摘要须64位');
  if (!Number.isFinite(Date.parse(c.now))) bad('now 非法');
  if (c.overrideApprovalRef && FORBIDDEN.test(c.overrideApprovalRef)) bad('凭证字段恒挡');
  for (const [k, v] of Object.entries(config)) if (v !== undefined) num(v, k);
  if (config.toleranceAbs !== undefined && config.toleranceAbs < 0) bad('toleranceAbs 不得为负');
  for (const k of ['maxAttritionRate', 'maxDifferentialAttrition'] as const) {
    if (config[k] !== undefined && (config[k]! < 0 || config[k]! > 1)) bad(`${k} 越界[0,1]`);
  }
  if (config.metricMin !== undefined && config.metricMax !== undefined
    && config.metricMin > config.metricMax) bad('metricMin 不得大于 metricMax');
  count(c.initialCount, 'initialCount');
  count(c.survivorCount, 'survivorCount');
  count(c.controlInitialCount, 'controlInitialCount');
  count(c.controlSurvivorCount, 'controlSurvivorCount');
  for (const [name, v] of Object.entries({
    survivorMean: c.survivorMean, dropoutMean: c.dropoutMean,
    claimedOverallMean: c.claimedOverallMean,
  })) if (v !== undefined) num(v, name);
  if (c.initialCount === 0) bad('initialCount 为零无分母');
  if (c.initialCount !== undefined && c.survivorCount !== undefined
    && c.survivorCount > c.initialCount) bad('幸存数不得超初始数');
  if (c.controlInitialCount === 0) bad('controlInitialCount 为零无分母');
  if (c.controlInitialCount !== undefined && c.controlSurvivorCount !== undefined
    && c.controlSurvivorCount > c.controlInitialCount) bad('对照幸存数不得超对照初始数');

  const reasons: string[] = [];
  const hasDenom = c.initialCount !== undefined && c.survivorCount !== undefined;
  const dropoutCount = hasDenom ? c.initialCount! - c.survivorCount! : null;
  const survivalRate = hasDenom ? c.survivorCount! / c.initialCount! : null;
  const attritionRate = hasDenom ? dropoutCount! / c.initialCount! : null;
  const overallMean = hasDenom && c.survivorMean !== undefined
    && (dropoutCount === 0 || c.dropoutMean !== undefined)
    ? (c.survivorCount! * c.survivorMean + dropoutCount! * (c.dropoutMean ?? 0)) / c.initialCount!
    : null;
  const survivorPremium = overallMean !== null && c.survivorMean !== undefined
    ? c.survivorMean - overallMean : null;
  const hasBounds = hasDenom && c.survivorMean !== undefined && dropoutCount! > 0
    && c.dropoutMean === undefined
    && config.metricMin !== undefined && config.metricMax !== undefined;
  const overallMeanLowerBound = hasBounds
    ? (c.survivorCount! * c.survivorMean! + dropoutCount! * config.metricMin!) / c.initialCount!
    : null;
  const overallMeanUpperBound = hasBounds
    ? (c.survivorCount! * c.survivorMean! + dropoutCount! * config.metricMax!) / c.initialCount!
    : null;
  const claimedDeviation = c.claimedOverallMean !== undefined && overallMean !== null
    ? c.claimedOverallMean - overallMean : null;
  const controlHalf = (c.controlInitialCount === undefined) !== (c.controlSurvivorCount === undefined);
  const controlAttritionRate = !controlHalf && c.controlInitialCount !== undefined
    ? (c.controlInitialCount - c.controlSurvivorCount!) / c.controlInitialCount : null;
  const differentialAttrition = attritionRate !== null && controlAttritionRate !== null
    ? Math.abs(attritionRate - controlAttritionRate) : null;
  const overrideUsed = Boolean(c.overrideApprovalRef && c.overrideApproverRole === 'commander');
  if (c.overrideApprovalRef && !overrideUsed) reasons.push('自批/他人批准不采信');
  const tol = config.toleranceAbs;
  const bias = claimedDeviation !== null && tol !== undefined && Math.abs(claimedDeviation) > tol;
  const dropoutMissing = hasDenom && dropoutCount! > 0 && c.survivorMean !== undefined
    && c.dropoutMean === undefined;
  const highAttrition = attritionRate !== null && config.maxAttritionRate !== undefined
    && attritionRate > config.maxAttritionRate;
  const diffAttrition = differentialAttrition !== null
    && config.maxDifferentialAttrition !== undefined
    && differentialAttrition > config.maxDifferentialAttrition;

  let verdict: AutoAcquireSurvivorshipVerdict;
  if (c.payloadDigest.toLowerCase() !== c.currentDigest.toLowerCase()) {
    verdict = 'compromised'; reasons.push('摘要变更 compromised 优先');
  } else if (c.legalHold) {
    verdict = 'held-legal'; reasons.push('法律保留恒挡');
  } else if (!c.membershipSwitchRef) {
    verdict = 'membership-switch-missing'; reasons.push('运行须会员开关引用');
  } else if (!hasDenom) {
    verdict = 'denominator-missing';
    reasons.push('初始/幸存件数未齐,不拿幸存者数冒充初始分母');
  } else if (c.survivorMean === undefined || controlHalf) {
    verdict = 'incomplete';
    reasons.push(c.survivorMean === undefined
      ? '幸存均值未报,全体均值无从重算'
      : '对照组只报一半,不拿单组冒充对照');
  } else if (c.claimedOverallMean !== undefined && tol === undefined) {
    verdict = 'tolerance-not-injected';
    reasons.push('容忍带未注入,不拿默认容忍冒充已定');
  } else if (dropoutMissing && !overrideUsed) {
    verdict = 'dropout-outcome-missing';
    reasons.push(`流失 ${dropoutCount}/${c.initialCount}(流失率 ${attritionRate})而退出者均值未报,全体均值恒 null,不许用幸存均值 ${c.survivorMean} 下全体结论${hasBounds ? `;指标界注入只报可能区间 [${overallMeanLowerBound}, ${overallMeanUpperBound}],不拿中点冒充` : ''}`);
  } else if (bias && !overrideUsed) {
    verdict = 'survivorship-bias';
    const impersonates = c.claimedOverallMean === c.survivorMean && dropoutCount! > 0;
    reasons.push(`声明全体均值 ${c.claimedOverallMean} 与重算 ${overallMean} 差 ${claimedDeviation} 超容忍带 ${tol}${impersonates ? ',声明恰等于幸存均值,拿幸存者冒充全体' : ''};幸存者溢价 ${survivorPremium},流失率 ${attritionRate}`);
  } else if (diffAttrition && !overrideUsed) {
    verdict = 'differential-attrition';
    reasons.push(`两组流失率差 ${differentialAttrition}(本组 ${attritionRate}/对照 ${controlAttritionRate})超上限 ${config.maxDifferentialAttrition},组间比较先被流失污染`);
  } else if (highAttrition && !overrideUsed) {
    verdict = 'high-attrition';
    reasons.push(`流失率 ${attritionRate} 超上限 ${config.maxAttritionRate},幸存者已不代表初始队列`);
  } else {
    verdict = 'survivorship-valid';
    reasons.push(overrideUsed && (dropoutMissing || bias || diffAttrition || highAttrition)
      ? '经指挥官破例采用声明,不冒充幸存者判定已合规'
      : `初始 ${c.initialCount} 幸存 ${c.survivorCount} 流失率 ${attritionRate},全体均值 ${overallMean},幸存者溢价 ${survivorPremium}${c.claimedOverallMean === undefined ? ',无声明只报重算' : ',声明与重算在容忍带内'}`);
    if (dropoutCount === 0) reasons.push('无流失,全体均值即幸存均值,如实登记');
    if (differentialAttrition !== null) reasons.push(`两组流失率差 ${differentialAttrition} 如实登记`);
    if (overrideUsed) reasons.push('override-used 指挥官破例露出');
  }
  const passed = enabled && verdict === 'survivorship-valid';
  return {
    jobId: c.jobId, verdict, dropoutCount, survivalRate, attritionRate,
    overallMean, survivorPremium, overallMeanLowerBound, overallMeanUpperBound,
    claimedOverallMean: c.claimedOverallMean ?? null, claimedDeviation,
    controlAttritionRate, differentialAttrition,
    overrideUsed, estimateAllowed: passed, passed,
    delivered: false, accepted: false, price: null, chainClosed: false,
    reasons,
  };
}

export function summarizeAutoAcquireSurvivorship(
  cases: AutoAcquireSurvivorshipCase[],
  config: AutoAcquireSurvivorshipConfig = {},
  enabled = false,
): AutoAcquireSurvivorshipSummary {
  if (cases.length === 0) bad('空批不通过');
  const results = cases.map((c) => evaluateAutoAcquireSurvivorship(c, config, enabled));
  const assets = new Map<string, number>();
  for (const c of cases) assets.set(c.assetRef, (assets.get(c.assetRef) ?? 0) + 1);
  const duplicateAssets = [...assets.entries()].filter(([, n]) => n > 1).map(([a]) => a);
  const fingerprint = fnv(results.map((r) => `${r.jobId}:${r.verdict}:${r.overallMean}`).join('|'));
  const declared = cases[0].declaredFingerprint;
  return {
    jobs: cases.length,
    valid: results.filter((r) => r.verdict === 'survivorship-valid').length,
    biased: results.filter((r) => r.verdict === 'survivorship-bias').length,
    coverageRatio: config.expectedJobs ? cases.length / config.expectedJobs : null,
    fingerprint,
    fingerprintMatches: declared === undefined ? null : declared === fingerprint,
    duplicateAssets,
    passed: enabled && duplicateAssets.length === 0 && results.every((r) => r.passed),
    delivered: false, accepted: false, price: null, chainClosed: false,
  };
}

export function assertAutoAcquireSurvivorshipEstimateAllowed(
  c: AutoAcquireSurvivorshipCase,
  config: AutoAcquireSurvivorshipConfig = {},
  enabled = false,
): AutoAcquireSurvivorshipResult {
  const r = evaluateAutoAcquireSurvivorship(c, config, enabled);
  if (!r.estimateAllowed) bad(`幸存者偏差判定 ${r.verdict} 不许采用声明`);
  return r;
}
